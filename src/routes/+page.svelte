<script lang="ts">
	import { onMount } from 'svelte';
	import PrdInput from '$lib/components/PrdInput.svelte';
	import OutputPanel from '$lib/components/OutputPanel.svelte';
	import {
		buildHistoryTitle,
		consumeReopenEntryId,
		getHistoryEntry,
		saveHistoryEntry
	} from '$lib/history';
	import type { StreamEvent } from '$lib/types';

	let prdText = $state('');
	let stackContext = $state('');
	let rawText = $state('');
	let streaming = $state(false);
	let error = $state<string | null>(null);
	let cancelled = $state(false);
	let hasStarted = $state(false);
	let abortController: AbortController | null = null;

	onMount(() => {
		const reopenId = consumeReopenEntryId();
		if (!reopenId) return;

		const entry = getHistoryEntry(reopenId);
		if (!entry) return;

		prdText = entry.prdText;
		stackContext = entry.stackContext ?? '';
		rawText = entry.rawOutput;
		hasStarted = true;
		error = null;
		cancelled = false;
	});

	async function handleGenerate(
		event: CustomEvent<{
			prdText: string;
			stackContext?: string;
			jiraKey?: string;
			jiraSummary?: string;
			source?: 'attachment' | 'description' | 'manual';
		}>
	) {
		const { prdText: inputPrd, stackContext: inputStack, jiraKey, jiraSummary, source } =
			event.detail;

		abortController?.abort();
		abortController = new AbortController();

		rawText = '';
		error = null;
		cancelled = false;
		streaming = true;
		hasStarted = true;

		try {
			const res = await fetch('/api/generate', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ prdText: inputPrd, stackContext: inputStack }),
				signal: abortController.signal
			});

			if (!res.ok) {
				const message = await res.text();
				throw new Error(message || `Request failed with status ${res.status}`);
			}

			if (!res.body) {
				throw new Error('No response body received');
			}

			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let buffer = '';

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;

				buffer += decoder.decode(value, { stream: true });
				const parts = buffer.split('\n\n');
				buffer = parts.pop() ?? '';

				for (const part of parts) {
					const line = part.trim();
					if (!line.startsWith('data: ')) continue;

					let eventData: StreamEvent;
					try {
						eventData = JSON.parse(line.slice(6)) as StreamEvent;
					} catch {
						continue;
					}

					if (eventData.type === 'chunk') {
						rawText += eventData.content;
					} else if (eventData.type === 'error') {
						throw new Error(eventData.message);
					}
				}
			}

			if (rawText.trim().length > 0) {
				saveHistoryEntry({
					title: buildHistoryTitle(
						inputPrd,
						jiraKey && jiraSummary ? { key: jiraKey, summary: jiraSummary } : undefined
					),
					prdText: inputPrd,
					stackContext: inputStack,
					rawOutput: rawText,
					jiraKey,
					jiraSummary,
					source
				});
			}
		} catch (err) {
			if (abortController?.signal.aborted) {
				cancelled = true;
			} else {
				error = String(err);
			}
		} finally {
			streaming = false;
			abortController = null;
		}
	}

	function handleAbort() {
		abortController?.abort();
	}
</script>

<div class="mx-auto flex min-h-full max-w-7xl flex-col px-4 py-8 sm:px-6 lg:px-8">
	<header class="mb-8">
		<h2 class="text-2xl font-semibold tracking-tight text-zinc-100">Convert</h2>
		<p class="mt-2 max-w-2xl text-sm text-zinc-400">
			Paste or upload a Product Requirements Document and get structured markdown tech specs ready
			for Cursor, Claude Code, and other AI coding tools.
		</p>
	</header>

	<div class="grid flex-1 gap-6 lg:grid-cols-2 lg:gap-8">
		<section class="rounded-xl border border-zinc-800 bg-zinc-950/80 p-5">
			<PrdInput bind:prdText bind:stackContext {streaming} on:generate={handleGenerate} on:abort={handleAbort} />
		</section>

		<section class="rounded-xl border border-zinc-800 bg-zinc-950/80 p-5">
			<OutputPanel {rawText} {streaming} {error} {cancelled} {hasStarted} />
		</section>
	</div>
</div>
