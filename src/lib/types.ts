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
