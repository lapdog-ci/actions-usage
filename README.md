# actions-usage

See how long a repository's GitHub Actions jobs wait for a runner, and roughly how many minutes they use.

This repository is also an example of two ways to check code written with a coding agent:

- [Lapdog](https://github.com/lapdog-ci/lapdog-ci) runs each pull request's checks on the author's machine and [posts the results to GitHub](#pull-requests-checked-by-lapdog).
- [A Claude Code hook](#the-hook) runs the tests when Claude tries to push, and blocks the push if they fail.

## Try it

You need [Node.js](https://nodejs.org) 22.18 or later, [pnpm](https://pnpm.io) 10, and the [GitHub CLI](https://cli.github.com), signed in.

```sh
git clone https://github.com/lapdog-ci/actions-usage
cd actions-usage
pnpm install --frozen-lockfile
pnpm actions-usage vitejs/vite
```

Output on 2026-12-31:

```text
vitejs/vite: last 100 completed runs, 2026-12-30 to 2026-12-31

Jobs that ran      218
Median queue time  5s
Longest queue time 18s  Lint: node-26, ubuntu-latest
                   https://github.com/vitejs/vite/actions/runs/52751937184/job/163270814040
Estimated minutes  443
```

It only reads. It makes at least one API request per run, so about 100 each time.

## How it counts

- **Runs:** the last 100 completed runs, and only the latest attempt of each.
- **Jobs that ran:** jobs that got a runner. Skipped jobs, and jobs canceled while they were queued, don't count.
- **Queue time:** from the job's `created_at` to its `started_at`. GitHub creates a job once the jobs it `needs` have finished, so waiting for those isn't included. When you re-run part of a run, GitHub copies the other jobs with a new `created_at` and their old `started_at`. Those jobs have no usable queue time and are left out of it.
- **Estimated minutes:** each job's running time, rounded up to a whole minute. This is not your bill. Standard GitHub-hosted runners are free in public repositories, self-hosted runners aren't charged for minutes, and prices differ by runner type.

## Pull requests checked by Lapdog

Pull requests here don't wait for a cloud runner. The author's machine runs the checks, and reviewers see the results on the pull request. Lapdog is a dev dependency, and [lapdog.yml](lapdog.yml) lists the checks:

```yaml
checks:
  - name: typecheck
    command: pnpm typecheck
  - name: test
    command: pnpm test
cloud_ci_branches: [main]
```

Lapdog pushes the branch, runs both commands on the pushed commit, and posts a commit status for each one. This is its output from [pull request #1](https://github.com/lapdog-ci/actions-usage/pull/1), run on 2027-01-01 with Lapdog 3.3.0:

```console
$ pnpm exec lapdog-ci checks --no-upload
pushed show-lapdog to origin (f04039a)
typecheck  passed   3s
test       passed   11s

posted 2 Commit Statuses to lapdog-ci/actions-usage f04039a; all 2 Checks passed
```

We left out the progress lines, and a note that no pull request was open yet. GitHub shows the same results on [that commit](https://github.com/lapdog-ci/actions-usage/commit/f04039a).

- **Reviewers trust the author's machine.** Anyone who can push to the repository could post a passing status. So [GitHub Actions](.github/workflows/ci.yml) runs the same commands again on `main` after each merge.
- **The first nine commits have no Lapdog results.** They were made before this repository was on GitHub.
- **The tests run twice when Claude pushes:** once in the hook, before the push, and once in Lapdog, after it. The hook keeps failing code off GitHub. Lapdog shows reviewers what ran.

To add Lapdog to your own project, follow its [install steps](https://github.com/lapdog-ci/lapdog-ci#install).

## The hook

| File | What it does |
| --- | --- |
| [.claude/settings.json](.claude/settings.json) | Runs the hook before each Bash command. If the hook crashes or takes over 5 minutes, the command is blocked. |
| [.claude/hooks/test-before-push.mjs](.claude/hooks/test-before-push.mjs) | Looks for `git push` or `lapdog-ci checks`, which also pushes. Runs `pnpm test`, and exits with code 2 to block the command if a test fails. Also blocks a push combined with `cd`, `git -C` or a command that switches, merges or pulls, and asks Claude to push separately. |
| [test/hook.test.ts](test/hook.test.ts) | Checks which commands are blocked and what reaches a local bare repository. |
| [docs/captured-session.md](docs/captured-session.md) | A real session: the hook blocks a push, then Claude fixes the code and pushes. **We planted the bug for this demonstration.** |

To use it in your own project, copy the first two files, change `TEST_COMMAND`, and remove the `lapdog-ci` line if you don't use Lapdog. `onFailure` needs Claude Code 2.1.295 or later.

### Limits

The hook is a guard rail, not a security boundary.

- It tests the current folder's files as they are before the command starts. `git push origin other-branch` pushes a branch it didn't test, and a fix that Claude forgot to commit still passes. The safest push is `git push` by itself, from the branch's folder.
- It reads the text of the command, so it misses a push inside quotes (`bash -c "git push"` or `echo "$(git push)"`), a script, a Git alias or `git subtree push`.
- It only sees shell commands Claude runs. It doesn't see a push from your own terminal, or a commit made through the GitHub API or an MCP server. A Git `pre-push` hook can cover your terminal and scripts.
- It blocks `cd ../other && git push`. A subagent, or Claude working outside the folder it was started in, can't change folder first and push second, so it can't push from there. Start Claude in that folder instead.

To stop untested code from merging, also require a check on the pull request.

## Working on it

`pnpm run ci` runs the type check and the tests. It needs no network, secrets or GitHub login.

If you will push, run `pnpm exec lapdog-ci init` once in your clone. After that, `git push` also runs the Lapdog checks.

## License

[MIT](LICENSE)
