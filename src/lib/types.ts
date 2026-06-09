export interface ChatMessage {
	role: 'system' | 'user' | 'assistant';
	content: string;
}

export interface GeneratedFile {
	name: string;
	content: string;
}

export interface GenerateRequest {
	prdText: string;
	stackContext?: string;
}

export interface StreamChunkEvent {
	type: 'chunk';
	content: string;
}

export interface StreamDoneEvent {
	type: 'done';
}

export interface StreamErrorEvent {
	type: 'error';
	message: string;
}

export type StreamEvent = StreamChunkEvent | StreamDoneEvent | StreamErrorEvent;

export interface JiraIssueSummary {
	key: string;
	summary: string;
	status: string;
	issueType: string;
	updated: string;
	hasAttachment: boolean;
}

export interface JiraIssueContent {
	key: string;
	summary: string;
	source: 'attachment' | 'description';
	sourceLabel: string;
	prdText: string;
	charCount: number;
}

export interface JiraSyncResponse {
	configured: boolean;
	issues: JiraIssueSummary[];
}

export interface HistoryEntry {
	id: string;
	createdAt: string;
	title: string;
	prdText: string;
	stackContext?: string;
	rawOutput: string;
	jiraKey?: string;
	jiraSummary?: string;
	source?: 'attachment' | 'description' | 'manual';
}
