import type { RequestHandler } from './$types';
import { extractIssueContent } from '$lib/jira-content';
import { getIssue, isJiraConfigured } from '$lib/jira';

export const GET: RequestHandler = async ({ url }) => {
	if (!isJiraConfigured()) {
		return new Response(JSON.stringify({ error: 'JIRA is not configured' }), {
			status: 503,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	const key = url.searchParams.get('key')?.trim();
	if (!key) {
		return new Response(JSON.stringify({ error: 'Missing issue key' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	try {
		const issue = await getIssue(key);
		const content = await extractIssueContent(issue);
		return new Response(JSON.stringify(content), {
			headers: { 'Content-Type': 'application/json' }
		});
	} catch (err) {
		return new Response(JSON.stringify({ error: String(err) }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}
};
