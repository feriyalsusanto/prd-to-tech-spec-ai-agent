import type { RequestHandler } from './$types';
import { streamCompletion } from '$lib/llm';
import { buildMessages } from '$lib/prompts';
import type { GenerateRequest } from '$lib/types';

export const POST: RequestHandler = async ({ request }) => {
	let body: GenerateRequest;

	try {
		body = (await request.json()) as GenerateRequest;
	} catch {
		return new Response('Invalid JSON body', { status: 400 });
	}

	const { prdText, stackContext } = body;

	if (!prdText?.trim()) {
		return new Response('Missing PRD content', { status: 400 });
	}

	const messages = buildMessages(prdText, stackContext);

	const stream = new ReadableStream({
		async start(controller) {
			const encoder = new TextEncoder();

			const send = (data: string) => {
				controller.enqueue(encoder.encode(`data: ${data}\n\n`));
			};

			try {
				await streamCompletion(
					messages,
					(delta) => send(JSON.stringify({ type: 'chunk', content: delta })),
					() => {
						send(JSON.stringify({ type: 'done' }));
						controller.close();
					},
					request.signal
				);
			} catch (err) {
				if (request.signal.aborted) {
					controller.close();
					return;
				}
				send(JSON.stringify({ type: 'error', message: String(err) }));
				controller.close();
			}
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive'
		}
	});
};
