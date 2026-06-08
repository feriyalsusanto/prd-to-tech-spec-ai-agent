import { LLM_API_KEY, LLM_BASE_URL, LLM_MODEL } from '$env/static/private';
import type { ChatMessage } from './types';

export async function streamCompletion(
	messages: ChatMessage[],
	onChunk: (delta: string) => void,
	onDone: () => void,
	signal?: AbortSignal
): Promise<void> {
	const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${LLM_API_KEY}`
		},
		body: JSON.stringify({
			model: LLM_MODEL,
			stream: true,
			messages
		}),
		signal
	});

	if (!res.ok) {
		const err = await res.text();
		throw new Error(`LLM error ${res.status}: ${err}`);
	}

	const reader = res.body!.getReader();
	const decoder = new TextDecoder();
	let buffer = '';

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;

		buffer += decoder.decode(value, { stream: true });
		const lines = buffer.split('\n');
		buffer = lines.pop() ?? '';

		for (const line of lines) {
			if (!line.startsWith('data: ')) continue;
			const data = line.slice(6).trim();
			if (data === '[DONE]') {
				onDone();
				return;
			}

			try {
				const json = JSON.parse(data);
				const delta = json.choices?.[0]?.delta?.content;
				if (delta) onChunk(delta);
			} catch {
				// skip malformed chunks
			}
		}
	}

	onDone();
}
