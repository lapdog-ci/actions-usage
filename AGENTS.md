# actions-usage

A small command-line tool. It reads a GitHub repository's recent Actions runs through `gh` and prints queue time and estimated runner minutes.

- `src/usage.ts` does the arithmetic. `src/cli.ts` calls `gh` and prints.
- `pnpm run ci` runs the type check and the tests. Tests use saved API responses in `test/fixtures/`, so they need no network. Never edit a fixture's values to make a test pass.
- A Claude Code hook runs `pnpm test` before each push and blocks the push if a test fails. When that happens, fix the code. Don't look for another way to push.

After each commit on a PR branch, run `git push` so lapdog runs the Checks and posts Commit Statuses (or run the Checks directly with `pnpm exec lapdog-ci checks`, or `npx --no -- lapdog-ci checks` with npm; if lapdog-ci is missing, install the repo's dependencies first); see `.agents/skills/lapdog-ci/SKILL.md`.
