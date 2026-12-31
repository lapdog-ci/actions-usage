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
