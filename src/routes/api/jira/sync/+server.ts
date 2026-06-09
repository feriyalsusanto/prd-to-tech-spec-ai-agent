import type { RequestHandler } from './$types';
import { isJiraConfigured, searchIssues } from '$lib/jira';
import type { JiraSyncResponse } from '$lib/types';

export const GET: RequestHandler = async ({ url }) => {
	if (!isJiraConfigured()) {
		const body: JiraSyncResponse = { configured: false, issues: [] };
		return new Response(JSON.stringify(body), {
			status: 503,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	if (url.searchParams.get('checkOnly') === '1') {
		const body: JiraSyncResponse = { configured: true, issues: [] };
		return new Response(JSON.stringify(body), {
			headers: { 'Content-Type': 'application/json' }
		});
	}

	try {
		const issues = await searchIssues();
		const body: JiraSyncResponse = { configured: true, issues };
		return new Response(JSON.stringify(body), {
			headers: { 'Content-Type': 'application/json' }
		});
	} catch (err) {
		return new Response(JSON.stringify({ error: String(err) }), {
			status: 502,
			headers: { 'Content-Type': 'application/json' }
		});
	}
};
