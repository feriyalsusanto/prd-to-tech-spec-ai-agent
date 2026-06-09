import { env } from '$env/dynamic/private';
import type { JiraIssueSummary } from './types';

interface JiraAttachment {
	id: string;
	filename: string;
	mimeType: string;
	content: string;
	created: string;
}

interface JiraIssueFields {
	summary?: string;
	description?: unknown;
	status?: { name?: string };
	issuetype?: { name?: string };
	updated?: string;
	attachment?: JiraAttachment[];
}

interface JiraIssue {
	key: string;
	fields: JiraIssueFields;
}

interface JiraSearchResponse {
	issues?: JiraIssue[];
	errorMessages?: string[];
}

function jiraConfig() {
	return {
		baseUrl: env.JIRA_BASE_URL?.trim() ?? '',
		email: env.JIRA_EMAIL?.trim() ?? '',
		apiToken: env.JIRA_API_TOKEN?.trim() ?? '',
		jql: env.JIRA_JQL?.trim() ?? '',
		maxResults: env.JIRA_MAX_RESULTS?.trim() ?? '50'
	};
}

function normalizeBaseUrl(url: string): string {
	return url.replace(/\/+$/, '');
}

function authHeader(): string {
	const { email, apiToken } = jiraConfig();
	const credentials = Buffer.from(`${email}:${apiToken}`).toString('base64');
	return `Basic ${credentials}`;
}

export function isJiraConfigured(): boolean {
	const { baseUrl, email, apiToken, jql } = jiraConfig();
	return Boolean(baseUrl && email && apiToken && jql);
}

export function getJiraMaxResults(): number {
	const parsed = Number.parseInt(jiraConfig().maxResults, 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : 50;
}

export async function jiraFetch(path: string, options: RequestInit = {}): Promise<Response> {
	const { baseUrl } = jiraConfig();
	const url = `${normalizeBaseUrl(baseUrl)}${path.startsWith('/') ? path : `/${path}`}`;
	const headers = new Headers(options.headers);
	headers.set('Authorization', authHeader());
	headers.set('Accept', 'application/json');

	if (options.body && !headers.has('Content-Type')) {
		headers.set('Content-Type', 'application/json');
	}

	return fetch(url, { ...options, headers });
}

function mapIssueSummary(issue: JiraIssue): JiraIssueSummary {
	const attachments = issue.fields.attachment ?? [];
	return {
		key: issue.key,
		summary: issue.fields.summary ?? '',
		status: issue.fields.status?.name ?? 'Unknown',
		issueType: issue.fields.issuetype?.name ?? 'Issue',
		updated: issue.fields.updated ?? '',
		hasAttachment: attachments.length > 0
	};
}

export async function searchIssues(
	jql?: string,
	maxResults?: number
): Promise<JiraIssueSummary[]> {
	const config = jiraConfig();
	const res = await jiraFetch('/rest/api/3/search/jql', {
		method: 'POST',
		body: JSON.stringify({
			jql: jql ?? config.jql,
			maxResults: maxResults ?? getJiraMaxResults(),
			fields: ['summary', 'status', 'issuetype', 'updated', 'attachment']
		})
	});

	const data = (await res.json()) as JiraSearchResponse;

	if (!res.ok) {
		const message =
			data.errorMessages?.join(', ') ?? `JIRA search failed with status ${res.status}`;
		throw new Error(message);
	}

	return (data.issues ?? []).map(mapIssueSummary);
}

export async function getIssue(key: string): Promise<JiraIssue> {
	const encodedKey = encodeURIComponent(key);
	const res = await jiraFetch(
		`/rest/api/3/issue/${encodedKey}?fields=${encodeURIComponent('summary,description,attachment')}`
	);

	const data = (await res.json()) as JiraIssue & { errorMessages?: string[] };

	if (!res.ok) {
		const message =
			data.errorMessages?.join(', ') ?? `JIRA issue fetch failed with status ${res.status}`;
		throw new Error(message);
	}

	return data;
}

export async function downloadAttachment(contentUrl: string): Promise<ArrayBuffer> {
	const { baseUrl } = jiraConfig();
	const base = normalizeBaseUrl(baseUrl);
	const path = contentUrl.startsWith(base)
		? contentUrl.slice(base.length)
		: contentUrl.startsWith('http')
			? new URL(contentUrl).pathname + new URL(contentUrl).search
			: contentUrl;

	const res = await jiraFetch(path, {
		headers: { Accept: '*/*' }
	});

	if (!res.ok) {
		throw new Error(`Failed to download attachment (${res.status})`);
	}

	return res.arrayBuffer();
}

export type { JiraAttachment, JiraIssue, JiraIssueFields };
