import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { delimiter } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const fakeGh = fileURLToPath(new URL("fake-gh", import.meta.url));

function actionsUsage(...args: string[]) {
	const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
	return spawnSync(process.execPath, [cli, ...args], {
		encoding: "utf8",
		env: { ...process.env, PATH: `${fakeGh}${delimiter}${process.env.PATH}` },
	});
}

test("prints totals across runs", () => {
	const { stdout, status } = actionsUsage("vitejs/vite");
	assert.equal(status, 0);
	assert.match(stdout, /last 2 completed runs/);
	assert.match(stdout, /Jobs that ran +9\n/);
	assert.match(stdout, /Longest queue time 14s +Build&Test: node-22, ubuntu-latest\n/);
	assert.match(stdout, /Estimated minutes +26\n/);
});

test("rejects anything that is not OWNER/REPO", () => {
	const { stderr, status } = actionsUsage("vite");
	assert.equal(status, 1);
	assert.match(stderr, /Usage: actions-usage OWNER\/REPO/);
});
