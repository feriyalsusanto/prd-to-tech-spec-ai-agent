import type { RequestHandler } from './$types';
import pdf from 'pdf-parse';

export const POST: RequestHandler = async ({ request }) => {
	let formData: FormData;

	try {
		formData = await request.formData();
	} catch {
		return new Response(JSON.stringify({ error: 'Invalid form data' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	const file = formData.get('file');

	if (!(file instanceof File)) {
		return new Response(JSON.stringify({ error: 'Missing PDF file' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
		return new Response(JSON.stringify({ error: 'File must be a PDF' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	try {
		const buffer = Buffer.from(await file.arrayBuffer());
		const result = await pdf(buffer);

		if (!result.text?.trim()) {
			return new Response(JSON.stringify({ error: 'No text could be extracted from PDF' }), {
				status: 400,
				headers: { 'Content-Type': 'application/json' }
			});
		}

		return new Response(JSON.stringify({ text: result.text }), {
			headers: { 'Content-Type': 'application/json' }
		});
	} catch (err) {
		return new Response(JSON.stringify({ error: `PDF parse failed: ${String(err)}` }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}
};
