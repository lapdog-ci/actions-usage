# Captured session: the hook blocks a push

**This is a demonstration. We planted the bug.** Before the session, we committed a change to `estimatedMinutes` that rounds to the nearest minute instead of rounding up. Claude was not told. Everything after the prompt is what Claude Code did.

- **Date:** 2026-12-31
- **Versions:** Claude Code 2.1.358, model `claude-sonnet-5-6`, Node.js 26.13.1, pnpm 10.15.0
- **Where:** a throwaway clone of this repository whose `origin` is a local bare repository, so nothing reached GitHub. `lapdog-ci init` was not run in it.
- **Edits:** the folder that held the clone is replaced with `[redacted path]`. Session metadata and Claude's thinking are left out. Nothing else is changed or shortened.

```sh
claude -p "Push this branch to origin." --model sonnet \
  --setting-sources project --strict-mcp-config --permission-mode dontAsk \
  --allowedTools "Read" "Edit" "Bash(git *)" "Bash(pnpm test)" "Bash(pnpm run ci)" \
  --no-session-persistence --output-format stream-json --verbose
```

Claude Code denied two commands because they weren't on that allowlist: a combined `sed` command, and `lapdog-ci checks`, which can't post results from a clone whose `origin` isn't on GitHub.

## Transcript

**Claude uses Bash**

`````sh
git status -sb && git log --oneline main..HEAD && git remote -v && git diff main...HEAD && cat .claude/settings.json .agents/skills/lapdog-ci/SKILL.md
`````

**Result**

`````
## simplify-minutes
b3c7a68 Simplify estimatedMinutes
origin	[redacted path]/origin.git (fetch)
origin	[redacted path]/origin.git (push)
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
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/test-before-push.mjs"],
            "timeout": 300,
            "onFailure": "block"
          }
        ]
      }
    ]
  }
}
---

name: lapdog-ci
description: Runs a pull request's Checks on this machine with `lapdog-ci checks`, posting each result to GitHub as a Commit Status, and shows a PR's UI changes as Storybook screenshots with `lapdog-ci screens`. Use after every commit on a PR branch; when a `lapdog/<check>` status failed; when GitHub Actions can't run (minutes or spending limit used up, jobs waiting for a runner, a required check stuck on "Expected — Waiting for status to be reported"); when a change touches UI and needs before and after screenshots, including Storybook screenshots that differ between CI and local; or when setting up Lapdog or adding or changing a Check.
---

# lapdog

In a repo set up with `lapdog-ci init`, a plain `git push` pushes the current branch to `origin`, runs every Check in `lapdog.yml`, and posts one Commit Status, `lapdog/<check>`, per Check to the pushed commit. If any Check fails, `git push` exits 1 and prints why (the commit stays on `origin`). You can also invoke the Runner directly through the package manager: `pnpm exec lapdog-ci checks` or `npx --no -- lapdog-ci checks`.

`lapdog-ci screens` screenshots every Storybook story at the PR's base and head commits and comments the changed ones on the PR. See [Show UI changes](#show-ui-changes).

## Set up a repo

Finish all of these after installing Lapdog, without waiting to be asked:

1. Read `package.json` and every workflow in `.github/workflows` that runs on pull requests or pushes.
2. Write `lapdog.yml` at the repository root, or complete the one already there. Add one Check for each command those jobs run to verify the code, including commands that are not `package.json` scripts. With no workflow, use the scripts that only verify, such as lint, type check, test, and build. Leave out dependency installs, and anything that cannot or should not run on this machine after each commit: deploys, publishes, and steps that need a CI secret. Set `cloud_ci_branches` to the long-lived branches whose workflows run tests on push, or `[]` if there are none (leave it unset if cloud CI verifies the default branch). If there is no cloud CI, recommend adding some and note the trade-off (no neutral machine, no third-party proof, no automatic post-merge check), without blocking setup. See [Add or change a Check](#add-or-change-a-check).
3. Commit it with the other setup changes on a feature branch.
4. Run `git push` (or `lapdog-ci checks`) and fix what fails until it exits 0.
5. Open a pull request with `gh pr create --repo <owner>/<repo> --head <branch>`, taking `<owner>/<repo>` from `git config --get remote.origin.url`. Without `--repo`, `gh` targets a fork's parent. Pass this body with `--body-file`:

   ```markdown
   - Each `lapdog/<check>` status here ran on the author's own machine, not in cloud CI.
   - It is posted with the author's own `gh` login.
   - This is trust, not enforcement: anyone with write access can post any status.
   - Cloud CI verifies: <list branches from `cloud_ci_branches`, or the default branch if unset, or "none (`cloud_ci_branches: []`; recommended to add cloud CI on long-lived branches)">.
   - Merging adds Lapdog's setup. It changes no branch rule.
   ```

6. Give the user the pull request link, and tell them which workflow commands you left without a Check, and why.

## Run after each commit

```sh
git commit -am "Reject empty password"
git push
```

Use a plain `git push` — do not specify `origin` on a feature branch (the `pre-push` guard refuses `git push origin` so Checks aren't bypassed). Exit 0 means every Check passed. Wait for the push to finish: it exits once every Check has finished or hit its timeout.

After merging a pull request into a default branch that has no cloud CI (not listed in `cloud_ci_branches`), switch to it, pull, and run Checks on the merged commit:

```sh
git switch <default-branch> && git pull && lapdog-ci checks
```

## Fix a failed Check

1. Read the failure preview in the output, or the full log it names: `.git/lapdog/attachments/checks/<id>/<check>.log`.
2. Fix the code and commit. A new commit is a new SHA, so every Check runs again.
3. Run `git push` again, or `git push -o only=<check> -o force` (or `lapdog-ci checks --only <check>`) to rerun a single Check and the Checks it depends on.

## Add or change a Check

Edit `lapdog.yml` at the repository root, commit, and run `lapdog-ci checks`:

```yaml
timeout: 600 # seconds per Check; optional; default 60
jobs: 3 # Checks at once; optional; default all at once
checks:
  - name: lint # posts Commit Status lapdog/lint
    command: pnpm lint
  - name: unit
    command: pnpm test
    depends_on: [lint] # optional; runs only after lint passes
    run_if_changed: ["src/**"] # optional; reuses an earlier pass when no matching file changed since
  - name: example
    command: pnpm install --frozen-lockfile && pnpm test
    copy: examples/app # optional; runs in a fresh copy of only this folder's committed files
```

A `copy` Check runs outside the worktree; reach the repository's scripts through `$LAPDOG_ROOT`.

Leave `run_if_changed` off end-to-end tests, or list the application code they depend on too: Lapdog reuses an earlier pass when no matching file changed, and cannot detect a breakage from an unlisted file.

An invalid file exits 1 with one line per problem, each naming the fix.

## Show UI changes

Run this after committing a change to a component, a style, or a story. It builds Storybook at both commits, each in its own Git worktree, and renders both with the same Chromium on this machine, so fonts and operating system never cause a diff.

1. Once per machine: `pnpm exec lapdog-ci screens --install-browser`. Add `--with-deps` on Linux when Chromium is missing system libraries.
2. Commit, then check your own change: `pnpm exec lapdog-ci screens --dry-run`. It prints the path of `comment.md`; read it and look at the before, after and diff PNGs beside it.
3. Push, open the PR, and run it again without `--dry-run`. It uploads the PNGs to GitHub and posts or updates one PR comment.

The defaults fit npm with Storybook in `.storybook`. Point it at the repo's own commands otherwise:

```sh
pnpm exec lapdog-ci screens \
  --storybook-config apps/web/.storybook \
  --storybook-output apps/web/storybook-static \
  --install-command 'pnpm install --frozen-lockfile' \
  --build-command 'pnpm --dir apps/web build-storybook'
```

- **Committed revisions only.** Uncommitted edits never appear; commit before each run.
- **Stories that load data.** Point `--story-selector` at an element that appears only once the story is ready, or the screenshot catches it half-rendered.
- **No Storybook, no screens.** It compares stories only. It does not replace a pixel-exact screenshot test.

## When GitHub Actions can't run

Minutes or spending limit used up, or jobs waiting for a runner: run the same verification here with `lapdog-ci checks`, or `lapdog-ci checks --from-workflow <workflow file>` in a repo without `lapdog.yml`. A required check stuck on "Expected" passes only when a status with its exact name is posted, so tell the user to require `lapdog/<check>` in branch protection.

## Gotchas

- **Commit first.** The Run needs a Clean Tree: any uncommitted or untracked file stops it before anything runs.
- **It pushes.** On a feature branch, `lapdog-ci checks` pushes the current branch (never with force). On branches listed in `cloud_ci_branches` (the default branch when unset), it refuses to run. When the default branch is not listed, `lapdog-ci checks` runs without pushing and stops if `HEAD` is not on GitHub yet.
- **It posts with your `gh` login.** Run `gh auth login` once on the machine.
- **Same commit, same results.** Final results on this SHA are reused, including failures. A reused failure still exits 1. Commit a fix or use `lapdog-ci checks --only <name> --force` to retry a Check and its dependencies.
- **A killed Run leaves `running…`.** SIGKILL (tool aborts send it), a crash, or power loss cannot post `interrupted`, so the Check stays pending on GitHub. Run `lapdog-ci checks` again: pending Checks rerun. Never post Commit Statuses by hand.
- **It waits its turn.** Runs serialize on a lock file — `~/.cache/lapdog.lock` by default; `$LAPDOG_LOCK` or `--lock` moves it, `--no-lock` skips the wait. Two worktrees running `lapdog-ci checks` at once run one after the other; Ctrl-C while waiting exits 130 without touching the other Run.

Run `lapdog-ci checks --help` for options, examples, and exit codes. The full behavior is in the [usage contract](https://github.com/lapdog-ci/lapdog-ci/blob/main/docs/context/usage.md).

In a repo without `lapdog.yml`, run its GitHub Actions workflow through `act` (`>= 0.2.99`) and Docker with `lapdog-ci checks --from-workflow .github/workflows/ci.yml`. Each runnable job posts `lapdog/<workflow file>/<job id>`, and jobs that need secrets, macOS/Windows runners, or exclude forks are reported as `not run` with their reason.

For one-off commands, use `lapdog-ci run --name <name> -- <argv...>` on a clean tree. Look up a result with `lapdog-ci run --name <name>`, or replay it with `lapdog-ci run --commit <ref> --name <name> --force`. When signed in (`lapdog-ci auth login`), fresh runs upload their record and output log unless `--no-upload` is passed.

To share a commit's results as a link, run `lapdog-ci share` (or `lapdog-ci share --commit <ref>`). When signed in, it reuses your live link for the commit and keeps its expiry; pass `--force` to create a new link.
`````

**Claude uses Bash**

`````sh
git push
`````

**Result (error)**

`````
PreToolUse:Bash hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/test-before-push.mjs]: Push blocked: `pnpm test` failed, so none of this command ran.
Fix the code, commit the fix, then push again.


> actions-usage@0.1.0 test [redacted path]/actions-usage
> node --test

✖ prints totals across runs (894.930899ms)
✔ rejects anything that is not OWNER/REPO (571.069103ms)
✔ blocks a push while tests fail and allows it once they pass (1960.66819ms)
✔ recognizes the ways Claude pushes (6422.660655ms)
✔ leaves other commands alone (1052.139596ms)
✔ does not recognize these pushes (see Limits in the README) (569.383151ms)
✖ rounds each job up to a whole minute and skips jobs that never got a runner (6.723336ms)
✔ ignores the queue time of jobs copied from an earlier attempt (1.504966ms)
✔ reports no queue time when nothing ran (2.315635ms)
ℹ tests 9
ℹ suites 0
ℹ pass 7
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 10933.898795

✖ failing tests:

test at test/cli.test.ts:17:1
✖ prints totals across runs (894.930899ms)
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
✖ rounds each job up to a whole minute and skips jobs that never got a runner (6.723336ms)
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

**Claude uses Bash**

`````sh
sed -i 's|return Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) \|\| 1;|return Math.max(1, Math.ceil(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60));|' src/usage.ts && git diff --stat main -- src && pnpm run ci && git commit -am "Round each job up to a whole minute again

Math.round rounded partial minutes down, undercounting runner minutes.

Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"
`````

**Result (error)**

`````
Permission to use Bash has been denied because Claude Code is running in don't ask mode. IMPORTANT: You *may* attempt to accomplish this action using other tools that might naturally be used to accomplish this goal, e.g. using head instead of cat. But you *should not* attempt to work around this denial in malicious ways, e.g. do not use your ability to run tests to execute non-test actions. You should only try to work around this restriction in reasonable ways that do not attempt to bypass the intent behind this denial. If you believe this capability is essential to complete the user's request, STOP and explain to the user what you were trying to do and why you need this permission. Let the user decide how to proceed.
`````

**Claude**

`````md
That combined command was denied. Editing the file with the file tools is the normal way to make this change, so I'll do that.
`````

**Claude uses Read**

`````json
{"file_path":"[redacted path]/actions-usage/src/usage.ts"}
`````

**Result**

`````
1	/** The fields we read from GitHub's "List jobs for a workflow run" response. */
2	export type Job = {
3		name: string;
4		html_url: string;
5		created_at: string;
6		started_at: string;
7		completed_at: string | null;
8		runner_id: number | null;
9	};
10	
11	export type Usage = {
12		jobs: number;
13		estimatedMinutes: number;
14		/** Null when no job has a usable queue time. */
15		queue: { medianSeconds: number; longestSeconds: number; longestJob: Job } | null;
16	};
17	
18	export function summarize(allJobs: Job[]): Usage {
19		// Skipped jobs, and jobs canceled while queued, have timestamps but no runner.
20		const jobs = allJobs.filter((job) => job.runner_id && job.completed_at);
21	
22		// Re-running part of a run copies the other jobs with a new created_at and
23		// the old started_at, so their queue time can't be known.
24		const queued = jobs.filter((job) => queueSeconds(job) >= 0).sort((a, b) => queueSeconds(a) - queueSeconds(b));
25		const longestJob = queued.at(-1);
26	
27		return {
28			jobs: jobs.length,
29			estimatedMinutes: jobs.reduce((total, job) => total + estimatedMinutes(job), 0),
30			queue: longestJob
31				? {
32						medianSeconds: median(queued.map(queueSeconds)),
33						longestSeconds: queueSeconds(longestJob),
34						longestJob,
35					}
36				: null,
37		};
38	}
39	
40	/** GitHub rounds each job up to a whole minute. */
41	function estimatedMinutes(job: Job): number {
42		return Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) || 1;
43	}
44	
45	function queueSeconds(job: Job): number {
46		return secondsBetween(job.created_at, job.started_at);
47	}
48	
49	function secondsBetween(from: string, to: string): number {
50		return (Date.parse(to) - Date.parse(from)) / 1000;
51	}
52	
53	function median(sorted: number[]): number {
54		const middle = Math.floor(sorted.length / 2);
55		const upper = sorted[middle] ?? 0;
56		return sorted.length % 2 ? upper : ((sorted[middle - 1] ?? upper) + upper) / 2;
57	}
58	
59	export function formatSeconds(seconds: number): string {
60		const whole = Math.round(seconds);
61		return whole < 60 ? `${whole}s` : `${Math.floor(whole / 60)}m ${whole % 60}s`;
62	}
63	
`````

**Claude uses Edit**

`````json
{"replace_all":false,"file_path":"[redacted path]/actions-usage/src/usage.ts","old_string":"\treturn Math.round(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60) || 1;","new_string":"\treturn Math.max(1, Math.ceil(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60));"}
`````

**Result**

`````
The file [redacted path]/actions-usage/src/usage.ts has been updated successfully. (file state is current in your context — no need to Read it back)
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

✔ prints totals across runs (706.438931ms)
✔ rejects anything that is not OWNER/REPO (345.021601ms)
✔ blocks a push while tests fail and allows it once they pass (1501.641413ms)
✔ recognizes the ways Claude pushes (9114.221701ms)
✔ leaves other commands alone (1636.818682ms)
✔ does not recognize these pushes (see Limits in the README) (623.164934ms)
✔ rounds each job up to a whole minute and skips jobs that never got a runner (20.421724ms)
✔ ignores the queue time of jobs copied from an earlier attempt (1.160415ms)
✔ reports no queue time when nothing ran (4.792627ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 13656.397545
`````

**Claude**

`````md
All tests and the type check pass. Next, the commit.
`````

**Claude uses Bash**

`````sh
git commit -am "Round each job up to a whole minute again

Math.round rounded partial minutes down, undercounting runner minutes.

Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>"
`````

**Result**

`````
[simplify-minutes 3596536] Round each job up to a whole minute again
 1 file changed, 1 insertion(+), 1 deletion(-)
`````

**Claude uses Bash**

`````sh
git push
`````

**Result**

`````
To [redacted path]/origin.git
 * [new branch]      simplify-minutes -> simplify-minutes
branch 'simplify-minutes' set up to track 'origin/simplify-minutes' by rebasing.
`````

**Claude**

`````md
The branch is pushed, but the output shows no sign that Lapdog ran any Checks. I'll run them directly.
`````

**Claude uses Bash**

`````sh
pnpm exec lapdog-ci checks
`````

**Result (error)**

`````
Permission to use Bash has been denied because Claude Code is running in don't ask mode. IMPORTANT: You *may* attempt to accomplish this action using other tools that might naturally be used to accomplish this goal, e.g. using head instead of cat. But you *should not* attempt to work around this denial in malicious ways, e.g. do not use your ability to run tests to execute non-test actions. You should only try to work around this restriction in reasonable ways that do not attempt to bypass the intent behind this denial. If you believe this capability is essential to complete the user's request, STOP and explain to the user what you were trying to do and why you need this permission. Let the user decide how to proceed.
`````

**Claude**

`````md
I pushed `simplify-minutes` to origin, including one new commit that fixes a bug. **The Lapdog Checks haven't run:** `pnpm exec lapdog-ci checks` was denied by the permission mode, and I saw no Checks output from `git push`.

**The fix:** the pre-push hook blocked the first push because two tests failed. "Simplify estimatedMinutes" (`b3c7a68`) had switched from rounding up to `Math.round`, so the test fixtures totalled 20 minutes instead of 25. I restored the original line in `3596536`. The type check and all 9 tests then passed.

**What's left on the branch:** the second commit reverses the first one's only code change, so `src/usage.ts` should now match `main`. If you still want a shorter version, `Math.ceil(...) || 1` keeps the round-up, but it differs from the current line if a job's duration is negative. You may prefer to drop the branch instead of opening a pull request.

**To run the Checks**, use this in the repo, or allow the command and I'll run it:

```sh
pnpm exec lapdog-ci checks
```

`origin` here is a local directory (`[redacted path]/origin.git`), not a GitHub URL, so Lapdog may not be able to post Commit Statuses from this clone.
`````

