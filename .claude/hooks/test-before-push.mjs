// Claude Code runs this before each Bash command. If the command pushes, run the
// tests first. Exit code 2 blocks the command and shows stderr to Claude.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const TEST_COMMAND = "pnpm test";
const GIT = String.raw`\bgit(\s+(-[Cc]|--git-dir|--work-tree)\s+(\$\([^)]*\)|\S+)|\s+-\S+)*\s+`;
const PUSH = [
	new RegExp(`${GIT}push\\b`),
	/\blapdog-ci(#\S+)?\s+checks\b/, // also pushes the branch
];
// The tests see the current folder as it is before the command starts, so these
// would push code that wasn't tested.
const PUSHES_OTHER_CODE = [
	/(?<![-\w./])(cd|pushd)\s/,
	/\bgit\s([^;&|\n]*\s)?(-C|--git-dir|--work-tree)\b/,
	new RegExp(`${GIT}(checkout|switch|restore|merge|pull|rebase|reset|revert|cherry-pick|stash)\\b`),
];

const input = JSON.parse(readFileSync(0, "utf8"));

// Blank out heredocs, quoted text and comments, so that `echo "git push"` or a
// commit message that mentions a push doesn't count as one.
const command = input.tool_input.command
	.replace(/\\\n/g, " ")
	.replace(/<<-?\s*(['"]?)(\w+)\1(.*)\n(?:[\s\S]*?\n)?\s*\2\b/g, "$3")
	.replace(/'[^']*'|"(?:\\[\s\S]|[^"\\])*"|(?<=^|\s)#.*/gm, "_");

const has = (patterns) => patterns.some((pattern) => pattern.test(command));

if (has(PUSH) && has(PUSHES_OTHER_CODE)) {
	console.error("Push blocked: this command also changes folder or branch, so the tests would check the wrong code.");
	console.error("None of it ran. Make those changes first, then push in a separate command from the branch's folder.");
	process.exitCode = 2;
} else if (has(PUSH)) {
	const git = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: input.cwd, encoding: "utf8" });
	const tests = spawnSync(`${TEST_COMMAND} 2>&1`, {
		cwd: git.stdout.trim() || input.cwd,
		encoding: "utf8",
		maxBuffer: Number.POSITIVE_INFINITY,
		shell: true,
	});
	if (tests.status !== 0) {
		console.error(`Push blocked: \`${TEST_COMMAND}\` failed, so none of this command ran.`);
		console.error("Fix the code, commit the fix, then push again.\n");
		console.error(tests.stdout.slice(-4000));
		process.exitCode = 2;
	}
}
