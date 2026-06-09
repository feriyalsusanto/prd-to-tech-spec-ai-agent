<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import JiraPanel from './JiraPanel.svelte';
	import type { JiraIssueContent } from '$lib/types';

	const dispatch = createEventDispatcher<{
		generate: {
			prdText: string;
			stackContext?: string;
			jiraKey?: string;
			jiraSummary?: string;
			source?: 'attachment' | 'description' | 'manual';
		};
		abort: void;
	}>();

	interface Props {
		streaming?: boolean;
		prdText?: string;
		stackContext?: string;
	}

	let {
		streaming = false,
		prdText = $bindable(''),
		stackContext = $bindable('')
	}: Props = $props();

	let fileError = $state<string | null>(null);
	let isDragging = $state(false);
	let isParsingFile = $state(false);
	let fileInput: HTMLInputElement | undefined = $state();
	let lastJiraMeta = $state<{
		key: string;
		summary: string;
		source: 'attachment' | 'description';
	} | null>(null);

	const charCount = $derived(prdText.length);
	const isTooShort = $derived(charCount > 0 && charCount < 100);
	const isLongWarning = $derived(charCount >= 8000);
	const canGenerate = $derived(charCount >= 100 && !streaming && !isParsingFile);

	function handleGenerate() {
		if (!canGenerate) return;
		dispatch('generate', {
			prdText: prdText.trim(),
			stackContext: stackContext.trim() || undefined,
			jiraKey: lastJiraMeta?.key,
			jiraSummary: lastJiraMeta?.summary,
			source: lastJiraMeta?.source ?? 'manual'
		});
	}

	function handleAbort() {
		dispatch('abort');
	}

	async function handleFile(file: File) {
		fileError = null;
		lastJiraMeta = null;
		const name = file.name.toLowerCase();

		if (name.endsWith('.pdf') || file.type === 'application/pdf') {
			isParsingFile = true;
			try {
				const formData = new FormData();
				formData.append('file', file);
				const res = await fetch('/api/parse-pdf', { method: 'POST', body: formData });
				const data = (await res.json()) as { text?: string; error?: string };
				if (!res.ok) {
					fileError = data.error ?? 'Failed to parse PDF';
					return;
				}
				prdText = data.text ?? '';
			} catch (err) {
				fileError = `Failed to upload PDF: ${String(err)}`;
			} finally {
				isParsingFile = false;
			}
			return;
		}

		if (name.endsWith('.md') || name.endsWith('.txt') || file.type.startsWith('text/')) {
			try {
				prdText = await file.text();
			} catch (err) {
				fileError = `Failed to read file: ${String(err)}`;
			}
			return;
		}

		fileError = 'Unsupported file type. Use .md, .txt, or .pdf';
	}

	function onFileSelect(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (file) void handleFile(file);
		input.value = '';
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		isDragging = false;
		const file = event.dataTransfer?.files?.[0];
		if (file) void handleFile(file);
	}

	function onDragOver(event: DragEvent) {
		event.preventDefault();
		isDragging = true;
	}

	function onDragLeave() {
		isDragging = false;
	}

	function handleJiraLoad(event: CustomEvent<{ prdText: string; meta: JiraIssueContent }>) {
		prdText = event.detail.prdText;
		fileError = null;
		lastJiraMeta = {
			key: event.detail.meta.key,
			summary: event.detail.meta.summary,
			source: event.detail.meta.source
		};
	}
</script>

<div class="flex h-full flex-col gap-4">
	<JiraPanel {streaming} on:load={handleJiraLoad} />

	<div>
		<label for="prd-text" class="mb-2 block text-sm font-medium text-zinc-300">
			Product Requirements Document
		</label>
		<textarea
			id="prd-text"
			bind:value={prdText}
			placeholder="Paste your PRD here..."
			disabled={streaming}
			class="min-h-72 w-full resize-y rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
		></textarea>
		<div class="mt-2 flex items-center justify-between text-xs">
			<span class={isTooShort ? 'text-red-400' : isLongWarning ? 'text-amber-400' : 'text-zinc-500'}>
				{charCount.toLocaleString()} characters
				{#if isTooShort}
					· minimum 100 required
				{:else if isLongWarning}
					· large PRD — may hit context limits
				{/if}
			</span>
		</div>
	</div>

	<div>
		<label for="stack-context" class="mb-2 block text-sm font-medium text-zinc-300">
			Stack context <span class="text-zinc-500">(optional)</span>
		</label>
		<input
			id="stack-context"
			type="text"
			bind:value={stackContext}
			placeholder="e.g. Next.js + Prisma + PostgreSQL"
			disabled={streaming}
			class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
		/>
	</div>

	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		role="region"
		aria-label="File upload drop zone"
		class="rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors {isDragging
			? 'border-emerald-500 bg-emerald-500/10'
			: 'border-zinc-700 bg-zinc-900/50'}"
		ondrop={onDrop}
		ondragover={onDragOver}
		ondragleave={onDragLeave}
	>
		<input
			bind:this={fileInput}
			type="file"
			accept=".md,.txt,.pdf,text/*,application/pdf"
			class="hidden"
			onchange={onFileSelect}
		/>
		<p class="text-sm text-zinc-400">
			{#if isParsingFile}
				Parsing PDF...
			{:else}
				Drop a file here or
				<button
					type="button"
					class="text-emerald-400 underline-offset-2 hover:underline"
					onclick={() => fileInput?.click()}
					disabled={streaming}
				>
					browse
				</button>
				(.md, .txt, .pdf)
			{/if}
		</p>
		{#if fileError}
			<p class="mt-2 text-sm text-red-400">{fileError}</p>
		{/if}
	</div>

	<div class="flex gap-3">
		<button
			type="button"
			onclick={handleGenerate}
			disabled={!canGenerate}
			class="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
		>
			Generate tech spec
		</button>
		{#if streaming}
			<button
				type="button"
				onclick={handleAbort}
				class="rounded-lg border border-zinc-600 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-red-500 hover:text-red-400"
			>
				Abort
			</button>
		{/if}
	</div>
</div>
