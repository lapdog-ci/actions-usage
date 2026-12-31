import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { formatSeconds, type Job, summarize } from "./usage.ts";

const RUNS = 100;
const REQUESTS_AT_ONCE = 10;

async function gh<T>(...args: string[]): Promise<T> {
	const { stdout } = await promisify(execFile)("gh", ["api", ...args], { maxBuffer: Number.POSITIVE_INFINITY });
	return JSON.parse(stdout) as T;
}

async function jobsOf(repo: string, runId: number): Promise<Job[]> {
	const path = `repos/${repo}/actions/runs/${runId}/jobs?filter=latest&per_page=30`;
	const pages = await gh<{ jobs: Job[] }[]>("--paginate", "--slurp", path);
	return pages.flatMap((page) => page.jobs);
}

async function main(repo: string): Promise<void> {
	const { workflow_runs: runs } = await gh<{ workflow_runs: { id: number; created_at: string }[] }>(
		`repos/${repo}/actions/runs?status=completed&per_page=${RUNS}`,
	);

	const jobs: Job[] = [];
	for (let i = 0; i < runs.length; i += REQUESTS_AT_ONCE) {
		const batch = runs.slice(i, i + REQUESTS_AT_ONCE);
		jobs.push(...(await Promise.all(batch.map((run) => jobsOf(repo, run.id)))).flat());
	}

	const usage = summarize(jobs);
	const days = runs.map((run) => run.created_at.slice(0, 10)).sort();
	console.log(`${repo}: last ${runs.length} completed runs${runs.length ? `, ${days[0]} to ${days.at(-1)}` : ""}\n`);
	console.log(`Jobs that ran      ${usage.jobs}`);
	if (usage.queue) {
		console.log(`Median queue time  ${formatSeconds(usage.queue.medianSeconds)}`);
		console.log(`Longest queue time ${formatSeconds(usage.queue.longestSeconds)}  ${usage.queue.longestJob.name}`);
		console.log(`                   ${usage.queue.longestJob.html_url}`);
	}
	console.log(`Estimated minutes  ${usage.estimatedMinutes}`);
}

const repo = process.argv[2] ?? "";
if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
	console.error("Usage: actions-usage OWNER/REPO");
	process.exitCode = 1;
} else {
	try {
		await main(repo);
	} catch (error) {
		console.error((error as { stderr?: string }).stderr || String(error));
		process.exitCode = 1;
	}
}
