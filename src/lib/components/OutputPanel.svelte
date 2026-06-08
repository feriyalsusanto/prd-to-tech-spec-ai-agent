<script lang="ts">
	import { marked } from 'marked';
	import { strToU8, zip } from 'fflate';
	import { parseFilesFromStream, formatFilesForCopy } from '$lib/parser';
	import type { GeneratedFile } from '$lib/types';
	import FileTab from './FileTab.svelte';
	import StreamingText from './StreamingText.svelte';

	interface Props {
		rawText?: string;
		streaming?: boolean;
		error?: string | null;
		cancelled?: boolean;
		hasStarted?: boolean;
	}

	let {
		rawText = '',
		streaming = false,
		error = null,
		cancelled = false,
		hasStarted = false
	}: Props = $props();

	let activeTab = $state(0);
	let previewMode = $state(false);

	const files = $derived(parseFilesFromStream(rawText));
	const activeFile = $derived(files[activeTab] ?? null);
	const renderedHtml = $derived(
		activeFile ? (marked.parse(activeFile.content) as string) : ''
	);

	$effect(() => {
		if (files.length > 0 && activeTab >= files.length) {
			activeTab = files.length - 1;
		}
	});

	async function copyAll() {
		if (files.length === 0) return;
		await navigator.clipboard.writeText(formatFilesForCopy(files));
	}

	async function copyActive() {
		if (!activeFile) return;
		await navigator.clipboard.writeText(activeFile.content);
	}

	function downloadZip(fileList: GeneratedFile[]) {
		const zipInput: Record<string, Uint8Array> = {};
		for (const file of fileList) {
			zipInput[`docs/${file.name}`] = strToU8(file.content);
		}
		zip(zipInput, (err, data) => {
			if (err) throw err;
			const blob = new Blob([data], { type: 'application/zip' });
			const url = URL.createObjectURL(blob);
			const anchor = document.createElement('a');
			anchor.href = url;
			anchor.download = 'tech-spec.zip';
			anchor.click();
			URL.revokeObjectURL(url);
		});
	}
</script>

<div class="flex h-full flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h2 class="text-sm font-medium text-zinc-300">Generated tech spec</h2>
		{#if files.length > 0 && !streaming}
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					onclick={() => (previewMode = !previewMode)}
					class="rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-500"
				>
					{previewMode ? 'Raw markdown' : 'Preview'}
				</button>
				<button
					type="button"
					onclick={copyAll}
					class="rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-500"
				>
					Copy all
				</button>
				<button
					type="button"
					onclick={() => downloadZip(files)}
					class="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
				>
					Download zip
				</button>
			</div>
		{/if}
	</div>

	{#if error}
		<div class="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
			{error}
		</div>
	{:else if cancelled}
		<div class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
			Generation cancelled.
		</div>
	{:else if !hasStarted}
		<div
			class="flex flex-1 items-center justify-center rounded-lg border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center"
		>
			<p class="max-w-sm text-sm text-zinc-500">
				Paste a PRD and click Generate. Structured markdown files will appear here as they stream
				in.
			</p>
		</div>
	{:else if streaming && files.length === 0}
		<StreamingText text={rawText} {streaming} />
	{:else if files.length > 0}
		<div class="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
			{#each files as file, index (file.name + index)}
				<FileTab
					label={file.name}
					active={index === activeTab}
					onclick={() => (activeTab = index)}
				/>
			{/each}
		</div>

		<div class="flex items-center justify-between gap-2">
			<span class="text-xs text-zinc-500">{activeFile?.name}</span>
			{#if activeFile && !streaming}
				<button
					type="button"
					onclick={copyActive}
					class="text-xs text-emerald-400 hover:underline"
				>
					Copy file
				</button>
			{/if}
		</div>

		{#if previewMode && activeFile}
			<div class="markdown-preview max-h-[60vh] overflow-auto rounded-lg bg-zinc-900 p-4">
				{@html renderedHtml}
			</div>
		{:else if activeFile}
			<StreamingText text={activeFile.content} {streaming} />
		{/if}
	{:else}
		<StreamingText text={rawText} {streaming} />
	{/if}
</div>
