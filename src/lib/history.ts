import type { HistoryEntry } from './types';

export const HISTORY_STORAGE_KEY = 'prd-tech-spec-history';
export const REOPEN_STORAGE_KEY = 'prd-reopen-id';
const MAX_ENTRIES = 50;

function isBrowser(): boolean {
	return typeof window !== 'undefined';
}

function readAll(): HistoryEntry[] {
	if (!isBrowser()) return [];
	try {
		const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw) as HistoryEntry[];
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

function writeAll(entries: HistoryEntry[]): void {
	if (!isBrowser()) return;
	localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
}

export function buildHistoryTitle(
	prdText: string,
	jira?: { key: string; summary: string }
): string {
	if (jira?.key && jira.summary) {
		return `${jira.key} — ${jira.summary}`;
	}

	const firstLine = prdText
		.split('\n')
		.map((line) => line.trim())
		.find((line) => line.length > 0);

	if (!firstLine) return 'Untitled conversion';
	return firstLine.length > 80 ? `${firstLine.slice(0, 77)}...` : firstLine;
}

export function listHistory(): HistoryEntry[] {
	return readAll().sort(
		(a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
	);
}

export function getHistoryEntry(id: string): HistoryEntry | null {
	return readAll().find((entry) => entry.id === id) ?? null;
}

export function saveHistoryEntry(
	entry: Omit<HistoryEntry, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
): HistoryEntry {
	const saved: HistoryEntry = {
		id: entry.id ?? crypto.randomUUID(),
		createdAt: entry.createdAt ?? new Date().toISOString(),
		title: entry.title,
		prdText: entry.prdText,
		stackContext: entry.stackContext,
		rawOutput: entry.rawOutput,
		jiraKey: entry.jiraKey,
		jiraSummary: entry.jiraSummary,
		source: entry.source
	};

	const entries = readAll().filter((item) => item.id !== saved.id);
	writeAll([saved, ...entries]);
	return saved;
}

export function deleteHistoryEntry(id: string): void {
	writeAll(readAll().filter((entry) => entry.id !== id));
}

export function clearHistory(): void {
	if (!isBrowser()) return;
	localStorage.removeItem(HISTORY_STORAGE_KEY);
}

export function setReopenEntryId(id: string): void {
	if (!isBrowser()) return;
	sessionStorage.setItem(REOPEN_STORAGE_KEY, id);
}

export function consumeReopenEntryId(): string | null {
	if (!isBrowser()) return null;
	const id = sessionStorage.getItem(REOPEN_STORAGE_KEY);
	if (id) sessionStorage.removeItem(REOPEN_STORAGE_KEY);
	return id;
}
