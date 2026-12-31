import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const hook = fileURLToPath(new URL("../.claude/hooks/test-before-push.mjs", import.meta.url));

let folder: string;
let project: string;
let remote: string;

// Ignore the developer's own Git config and hooks. NODE_TEST_CONTEXT would
// change how the project's own test command behaves.
const env: NodeJS.ProcessEnv = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
delete env.NODE_TEST_CONTEXT;

function run(command: string, input?: string) {
	return spawnSync(command, { cwd: project, encoding: "utf8", env, input, shell: true });
}

/** Sends the hook the JSON Claude Code sends before a Bash command. */
function askHook(command: string) {
	const input = { cwd: project, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command } };
	return run(`"${process.execPath}" "${hook}"`, JSON.stringify(input));
}

/** What Claude Code does: run the command only if the hook doesn't exit 2. */
function claudeRuns(command: string) {
	const answer = askHook(command);
	if (answer.status === 0) assert.equal(run(command).status, 0);
	return answer;
}

function commitThatPasses(passes: boolean) {
	writeFileSync(join(project, "check.cjs"), `console.log("ran the tests"); process.exit(${passes ? 0 : 1});\n`);
	assert.equal(run("git add . && git commit --allow-empty -m change").status, 0);
}

const pushedCommit = () => run(`git -C "${remote}" rev-parse --verify --quiet refs/heads/feature`).stdout.trim();
const localCommit = () => run("git rev-parse HEAD").stdout.trim();

before(() => {
	folder = mkdtempSync(join(tmpdir(), "actions-usage-"));
	project = join(folder, "project");
	remote = join(folder, "remote.git");
	assert.equal(spawnSync("git", ["init", "--bare", remote], { env }).status, 0);
	assert.equal(spawnSync("git", ["init", "-b", "feature", project], { env }).status, 0);
	run("git config user.name Example && git config user.email example@users.noreply.github.com");
	run(`git remote add origin "${remote}"`);
	writeFileSync(join(project, "package.json"), '{ "scripts": { "test": "node check.cjs" } }');
});

after(() => rmSync(folder, { recursive: true, force: true }));

test("blocks a push while tests fail and allows it once they pass", () => {
	commitThatPasses(false);
	const blocked = claudeRuns("git push -u origin feature");
	assert.equal(blocked.status, 2);
	assert.match(blocked.stderr, /Push blocked: `pnpm test` failed/);
	assert.match(blocked.stderr, /ran the tests/);
	assert.equal(pushedCommit(), "");

	commitThatPasses(true);
	assert.equal(claudeRuns("git push -u origin feature").status, 0);
	assert.equal(pushedCommit(), localCommit());
});

test("recognizes the ways Claude pushes", () => {
	commitThatPasses(false);
	const pushes = [
		"git push",
		"git add . && git commit -m 'Fix #12' && git push",
		"git status; git push --force-with-lease",
		"git -C ../project push origin HEAD",
		'git -C "../project" -c push.default=current push',
		"# Now that it's fixed, push\ngit push 2>&1 | grep 'feature'",
		"git commit -F - <<'EOF' && git push\nDon't stop\nEOF",
		'git commit -m "$(cat <<\'EOF\'\nSay "hi"\nEOF\n)" && git push',
		"git \\\n  push",
		"if true; then git push; fi",
		"lapdog-ci checks",
		"pnpm exec lapdog-ci checks --only test",
		"npx github:lapdog-ci/lapdog-ci#v3.3.0 checks",
	];
	for (const command of pushes) assert.equal(askHook(command).status, 2, command);
});

test("leaves other commands alone", () => {
	commitThatPasses(false);
	const others = [
		'echo "git push"',
		"git commit -m 'Block git push when tests fail'",
		"git commit -F - <<'EOF'\ngit push now runs the tests\nEOF",
		"git status # then git push",
		"git stash push",
		"git log --grep push",
		"lapdog-ci --version",
	];
	for (const command of others) assert.equal(askHook(command).status, 0, command);
});

test("does not recognize these pushes (see Limits in the README)", () => {
	commitThatPasses(false);
	for (const command of ['bash -c "git push"', "./release.sh", "git subtree push --prefix docs origin docs"]) {
		assert.equal(askHook(command).status, 0, command);
	}
});

test("tests the files on disk, not the commit (see Limits in the README)", () => {
	commitThatPasses(false);
	writeFileSync(join(project, "check.cjs"), "process.exit(0);\n"); // fixed, but not committed
	assert.equal(askHook("git push").status, 0);
});

test("tests the current checkout when the command pushes another one (see Limits in the README)", () => {
	const other = join(folder, "other");
	assert.equal(run(`git init "${other}"`).status, 0);
	commitThatPasses(true);
	assert.equal(askHook(`git -C "${other}" push`).status, 0); // other has no tests to pass
	commitThatPasses(false);
	assert.equal(askHook(`git -C "${other}" push`).status, 2);
});
