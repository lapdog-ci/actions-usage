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
	return Math.max(1, Math.ceil(secondsBetween(job.started_at, job.completed_at ?? job.started_at) / 60));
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
