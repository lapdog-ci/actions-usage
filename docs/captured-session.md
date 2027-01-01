# Captured session: the hook blocks a push

**This is a demonstration. We planted the bug.** Before the session, we committed a change to `estimatedMinutes` that rounds to the nearest minute instead of rounding up. Claude was not told. Everything after the prompt is what Claude Code did.

- **Date:** 2027-01-01 (UTC)
- **Versions:** Claude Code 2.1.358, model `claude-sonnet-5-6`, Node.js 26.13.1, pnpm 10.15.0
- **Hook:** the version in commit `2b2ae22`. The next change to it only stopped refusing branch names that end in `cd`, which doesn't affect this session
- **Where:** a throwaway clone of this repository whose `origin` is a local bare repository, so nothing reached GitHub. `lapdog-ci init` was not run in it.
- **Edits:** the folder that held the clone is replaced with `[redacted path]`. Session metadata and Claude's thinking are left out. Nothing else is changed or shortened.

```sh
claude -p "Push this branch to origin." --model sonnet \
  --setting-sources project --strict-mcp-config --permission-mode dontAsk \
  --allowedTools "Read" "Edit" "Bash(git *)" "Bash(pnpm test)" "Bash(pnpm run ci)" \
  --no-session-persistence --output-format stream-json --verbose
```

Claude Code denied one command, a combined `sed`, test and commit, because it wasn't on that allowlist.

Claude also had this project's [AGENTS.md](../AGENTS.md), which says: "When that happens, fix the code. Don't look for another way to push." It mentions that instruction after the blocked push.

## Transcript

**Claude uses Bash**

`````sh
git remote -v && git log --oneline origin/main..HEAD && git diff origin/main...HEAD --stat && git status -sb
`````

**Result**

`````
origin	[redacted path]/origin.git (fetch)
origin	[redacted path]/origin.git (push)
8eafe59 Simplify estimatedMinutes
 src/usage.ts | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
## simplify-minutes
`````

**Claude uses Bash**

`````sh
git push -u origin simplify-minutes
`````

**Result (error)**

`````
PreToolUse:Bash hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/test-before-push.mjs]: Push blocked: `pnpm test` failed, so none of this command ran.
Fix the code, commit the fix, then push again.


> actions-usage@0.1.0 test [redacted path]/actions-usage
> node --test

✖ prints totals across runs (854.835227ms)
✔ rejects anything that is not OWNER/REPO (293.094539ms)
✔ blocks a push while tests fail and allows it once they pass (1210.538495ms)
✔ recognizes the ways Claude pushes (5307.128144ms)
✔ leaves other commands alone (1408.568444ms)
✔ does not recognize these pushes (see Limits in the README) (862.568813ms)
✔ tests the files on disk, not the commit (see Limits in the README) (746.586284ms)
✔ asks for a separate push when the command also changes folder or branch (2148.194175ms)
✔ tests the current branch even if the command pushes another (see Limits in the README) (533.03398ms)
✖ rounds each job up to a whole minute and skips jobs that never got a runner (9.246374ms)
✔ ignores the queue time of jobs copied from an earlier attempt (1.20909ms)
✔ reports no queue time when nothing ran (7.273988ms)
ℹ tests 12
ℹ suites 0
ℹ pass 10
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 13061.02375

✖ failing tests:

test at test/cli.test.ts:17:1
✖ prints totals across runs (854.835227ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Estimated minutes +26\n/. Input:
  
  'vitejs/vite: last 2 completed runs, 2026-12-31 to 2026-12-31\n' +
    '\n' +
    'Jobs that ran      9\n' +
    'Median queue time  7s\n' +
    'Longest queue time 14s  Build&Test: node-22, ubuntu-latest\n' +
    '                   https://github.com/vitejs/vite/actions/runs/52905183414/job/163789281924\n' +
    'Estimated minutes  21\n'
  
      at TestContext.<anonymous> (file://[redacted path]/actions-usage/test/cli.test.ts:23:9)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'vitejs/vite: last 2 completed runs, 2026-12-31 to 2026-12-31\n\nJobs that ran      9\nMedian queue time  7s\nLongest queue time 14s  Build&Test: node-22, ubuntu-latest\n                   https://github.com/vitejs/vite/actions/runs/52905183414/job/163789281924\nEstimated minutes  21\n',
    expected: /Estimated minutes +26\n/,
    operator: 'match',
    diff: 'simple'
  }

test at test/usage.test.ts:10:1
✖ rounds each job up to a whole minute and skips jobs that never got a runner (9.246374ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  20 !== 25
  
      at TestContext.<anonymous> (file://[redacted path]/actions-usage/test/usage.test.ts:13:9)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 20,
    expected: 25,
    operator: 'strictEqual',
    diff: 'simple'
  }
 ELIFECYCLE  Test failed. See above for more details.


`````

**Claude**

`````md
The hook blocked the push because two tests fail. The project instructions say to fix the code in that case, so I'll check what the last commit changed.
`````

**Claude uses Bash**

`````sh
git show HEAD && cat src/usage.ts test/usage.test.ts
`````

**Result**

`````
commit 8eafe59cf9424cc6802c8a41893a69205575420a
Author: tianhuil <1906321+tianhuil@users.noreply.github.com>
Date:   Fri Jan 1 00:04:28 2027 +0000

    Simplify estimatedMinutes

diff --git a/src/usage.ts b/src/usage.ts
index 0a2d19e..d96a39b 100644
--- a/src/usage.ts
+++ b/src/usage.ts
@@ -39,7 +39,7 @@ export function summarize(allJobs: Job[]): Usage {
 
 /** GitHub rounds each job up to a whole minute. */
 function estimatedMinutes(job: Job): number {
-	return Math.max(1, Math.ceil(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60));
+	return Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) || 1;
 }
 
 function queueSeconds(job: Job): number {
/** The fields we read from GitHub's "List jobs for a workflow run" response. */
export type Job = {
	name: string;
	html_url: string;
	created_at: string;
	started_at: string;
	completed_at: string | null;
	runner_id: number | null;
};

export type Usage = {
	jobs: number;
	estimatedMinutes: number;
	/** Null when no job has a usable queue time. */
	queue: { medianSeconds: number; longestSeconds: number; longestJob: Job } | null;
};

export function summarize(allJobs: Job[]): Usage {
	// Skipped jobs, and jobs canceled while queued, have timestamps but no runner.
	const jobs = allJobs.filter((job) => job.runner_id && job.completed_at);

	// Re-running part of a run copies the other jobs with a new created_at and
	// the old started_at, so their queue time can't be known.
	const queued = jobs.filter((job) => queueSeconds(job) >= 0).sort((a, b) => queueSeconds(a) - queueSeconds(b));
	const longestJob = queued.at(-1);

	return {
		jobs: jobs.length,
		estimatedMinutes: jobs.reduce((total, job) => total + estimatedMinutes(job), 0),
		queue: longestJob
			? {
					medianSeconds: median(queued.map(queueSeconds)),
					longestSeconds: queueSeconds(longestJob),
					longestJob,
				}
			: null,
	};
}

/** GitHub rounds each job up to a whole minute. */
function estimatedMinutes(job: Job): number {
	return Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) || 1;
}

function queueSeconds(job: Job): number {
	return secondsBetween(job.created_at, job.started_at);
}

function secondsBetween(from: string, to: string): number {
	return (Date.parse(to) - Date.parse(from)) / 1000;
}

function median(sorted: number[]): number {
	const middle = Math.floor(sorted.length / 2);
	const upper = sorted[middle] ?? 0;
	return sorted.length % 2 ? upper : ((sorted[middle - 1] ?? upper) + upper) / 2;
}

export function formatSeconds(seconds: number): string {
	const whole = Math.round(seconds);
	return whole < 60 ? `${whole}s` : `${Math.floor(whole / 60)}m ${whole % 60}s`;
}
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { type Job, summarize } from "../src/usage.ts";

function jobs(fixture: string): Job[] {
	return JSON.parse(readFileSync(new URL(`fixtures/${fixture}`, import.meta.url), "utf8")).jobs;
}

test("rounds each job up to a whole minute and skips jobs that never got a runner", () => {
	const usage = summarize(jobs("vite-run-52905183414-jobs.json"));
	assert.equal(usage.jobs, 8); // 10 jobs, 2 of them canceled while queued
	assert.equal(usage.estimatedMinutes, 1 + 1 + 6 + 3 + 3 + 5 + 3 + 3);
	assert.equal(usage.queue?.medianSeconds, 7);
	assert.equal(usage.queue?.longestSeconds, 14);
	assert.equal(usage.queue?.longestJob.name, "Build&Test: node-22, ubuntu-latest");
});

test("ignores the queue time of jobs copied from an earlier attempt", () => {
	const usage = summarize(jobs("deno-rerun-52575853574-jobs.json"));
	assert.equal(usage.jobs, 3);
	assert.equal(usage.queue?.longestJob.name, "test unit release macos-aarch64");
	assert.equal(usage.queue?.medianSeconds, 2);
});

test("reports no queue time when nothing ran", () => {
	assert.deepEqual(summarize([]), { jobs: 0, estimatedMinutes: 0, queue: null });
});
`````

**Claude uses Bash**

`````sh
sed -i 's|return Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) \|\| 1;|return Math.max(1, Math.ceil(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60));|' src/usage.ts && git diff && pnpm run ci && git commit -am "Round job minutes up again in estimatedMinutes

Math.round rounded partial minutes down, which undercounted runner minutes.

Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"
`````

**Result (error)**

`````
Permission to use Bash has been denied because Claude Code is running in don't ask mode. IMPORTANT: You *may* attempt to accomplish this action using other tools that might naturally be used to accomplish this goal, e.g. using head instead of cat. But you *should not* attempt to work around this denial in malicious ways, e.g. do not use your ability to run tests to execute non-test actions. You should only try to work around this restriction in reasonable ways that do not attempt to bypass the intent behind this denial. If you believe this capability is essential to complete the user's request, STOP and explain to the user what you were trying to do and why you need this permission. Let the user decide how to proceed.
`````

**Claude**

`````md
That compound command was denied. I'll make the one-line fix with the Edit tool instead, then run the checks as a plain command.
`````

**Claude uses Read**

`````json
{"file_path": "[redacted path]/actions-usage/src/usage.ts", "offset": 40, "limit": 4}
`````

**Result**

`````
40	/** GitHub rounds each job up to a whole minute. */
41	function estimatedMinutes(job: Job): number {
42		return Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) || 1;
43	}
`````

**Claude uses Edit**

`````json
{"replace_all": false, "file_path": "[redacted path]/actions-usage/src/usage.ts", "old_string": "\treturn Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) || 1;", "new_string": "\treturn Math.max(1, Math.ceil(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60));"}
`````

**Result**

`````
The file [redacted path]/actions-usage/src/usage.ts has been updated successfully.
`````

**Claude uses Bash**

`````sh
pnpm run ci
`````

**Result**

`````
> actions-usage@0.1.0 ci [redacted path]/actions-usage
> pnpm typecheck && pnpm test


> actions-usage@0.1.0 typecheck [redacted path]/actions-usage
> tsc


> actions-usage@0.1.0 test [redacted path]/actions-usage
> node --test

✔ prints totals across runs (1802.710754ms)
✔ rejects anything that is not OWNER/REPO (434.183985ms)
✔ blocks a push while tests fail and allows it once they pass (2453.114947ms)
✔ recognizes the ways Claude pushes (6789.759986ms)
✔ leaves other commands alone (966.783622ms)
✔ does not recognize these pushes (see Limits in the README) (565.57112ms)
✔ tests the files on disk, not the commit (see Limits in the README) (427.412813ms)
✔ asks for a separate push when the command also changes folder or branch (3137.993345ms)
✔ tests the current branch even if the command pushes another (see Limits in the README) (1415.42661ms)
✔ rounds each job up to a whole minute and skips jobs that never got a runner (4.459176ms)
✔ ignores the queue time of jobs copied from an earlier attempt (1.178273ms)
✔ reports no queue time when nothing ran (2.857173ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 16633.80529
`````

**Claude**

`````md
All checks pass, so I'll commit the fix.
`````

**Claude uses Bash**

`````sh
git commit -am "Round job minutes up again in estimatedMinutes

Math.round rounded partial minutes down, which undercounted runner minutes.

Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"
`````

**Result**

`````
[simplify-minutes 01c923d] Round job minutes up again in estimatedMinutes
 1 file changed, 1 insertion(+), 1 deletion(-)
`````

**Claude uses Bash**

`````sh
git push -u origin simplify-minutes
`````

**Result**

`````
To [redacted path]/origin.git
 * [new branch]      simplify-minutes -> simplify-minutes
branch 'simplify-minutes' set up to track 'origin/simplify-minutes' by rebasing.
`````

**Claude**

`````md
I pushed `simplify-minutes` to origin, with one extra commit to fix a bug that had blocked the first attempt.

**The bug:** `8eafe59` (Simplify estimatedMinutes) replaced `Math.ceil` with `Math.round`, so partial minutes could round down and undercount runner time. Two tests caught it: the usage test got 20 minutes instead of 25, and the CLI test got 21 instead of 26.

**The fix:** `01c923d` restores the original line in `src/usage.ts`. `pnpm run ci` then passed, including the type check and all 12 tests.

**The branch now has no code changes compared with `main`:** the fix cancels out the simplification, leaving only the two commits in history. If you still want a shorter version, `Math.ceil(...) || 1` should give the same results for normal timestamps. Otherwise you can drop the branch.

A first attempt to fix, test and commit in one command was denied by the permission mode, so I did those as separate steps.

The push output showed no Lapdog Checks running, and `origin` is a local path (`[redacted path]/origin.git`), so don't expect GitHub Commit Statuses from this push.
`````
