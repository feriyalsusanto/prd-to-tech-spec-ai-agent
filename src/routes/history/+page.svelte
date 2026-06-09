<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import OutputPanel from '$lib/components/OutputPanel.svelte';
	import {
		clearHistory,
		deleteHistoryEntry,
		listHistory,
		setReopenEntryId
	} from '$lib/history';
	import type { HistoryEntry } from '$lib/types';

	let entries = $state<HistoryEntry[]>([]);
	let selectedId = $state<string | null>(null);

	const selectedEntry = $derived(entries.find((entry) => entry.id === selectedId) ?? null);

	onMount(() => {
		refreshEntries();
	});

	function refreshEntries() {
		entries = listHistory();
		if (entries.length === 0) {
			selectedId = null;
			return;
		}
		if (!selectedId || !entries.some((entry) => entry.id === selectedId)) {
			selectedId = entries[0].id;
		}
	}

	function formatDate(value: string): string {
		const date = new Date(value);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleString(undefined, {
					dateStyle: 'medium',
					timeStyle: 'short'
				});
	}

	function handleDelete(id: string) {
		deleteHistoryEntry(id);
		refreshEntries();
	}

	function handleClearAll() {
		if (!confirm('Delete all saved conversions? This cannot be undone.')) return;
		clearHistory();
		refreshEntries();
	}

	function handleOpenInConvert(entry: HistoryEntry) {
		setReopenEntryId(entry.id);
		void goto('/');
	}
</script>

<div class="mx-auto flex min-h-full max-w-7xl flex-col px-4 py-8 sm:px-6 lg:px-8">
	<header class="mb-8 flex flex-wrap items-start justify-between gap-4">
		<div>
			<h2 class="text-2xl font-semibold tracking-tight text-zinc-100">History</h2>
			<p class="mt-2 max-w-2xl text-sm text-zinc-400">
				Past conversions saved in this browser. History is stored locally and does not sync across
				devices.
			</p>
		</div>
		{#if entries.length > 0}
			<button
				type="button"
				onclick={handleClearAll}
				class="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-400 transition hover:border-red-500/60 hover:text-red-400"
			>
				Clear all
			</button>
		{/if}
	</header>

	{#if entries.length === 0}
		<div
			class="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 px-6 py-20 text-center"
		>
			<p class="text-sm text-zinc-400">No conversions yet.</p>
			<a href="/" class="mt-4 text-sm text-emerald-400 hover:underline">Go to Convert</a>
		</div>
	{:else}
		<div class="grid flex-1 gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:gap-8">
			<section class="rounded-xl border border-zinc-800 bg-zinc-950/80">
				<div class="border-b border-zinc-800 px-4 py-3">
					<h3 class="text-sm font-medium text-zinc-300">
						{entries.length} conversion{entries.length === 1 ? '' : 's'}
					</h3>
				</div>
				<ul class="max-h-[70vh] divide-y divide-zinc-800 overflow-y-auto">
					{#each entries as entry (entry.id)}
						<li>
							<button
								type="button"
								onclick={() => (selectedId = entry.id)}
								class="w-full px-4 py-3 text-left transition hover:bg-zinc-900/80 {selectedId ===
								entry.id
									? 'bg-emerald-500/10'
									: ''}"
							>
								<p class="line-clamp-2 text-sm font-medium text-zinc-100">{entry.title}</p>
								<p class="mt-1 text-xs text-zinc-500">{formatDate(entry.createdAt)}</p>
								<div class="mt-2 flex flex-wrap gap-2">
									{#if entry.jiraKey}
										<span class="rounded-full border border-zinc-700 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
											{entry.jiraKey}
										</span>
									{/if}
									{#if entry.stackContext}
										<span class="line-clamp-1 text-[10px] text-zinc-500">{entry.stackContext}</span>
									{/if}
								</div>
							</button>
						</li>
					{/each}
				</ul>
			</section>

			<section class="flex min-h-[24rem] flex-col rounded-xl border border-zinc-800 bg-zinc-950/80 p-5">
				{#if selectedEntry}
					<div class="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
						<div>
							<h3 class="text-sm font-medium text-zinc-200">{selectedEntry.title}</h3>
							<p class="mt-1 text-xs text-zinc-500">{formatDate(selectedEntry.createdAt)}</p>
							{#if selectedEntry.jiraKey}
								<p class="mt-2 text-xs text-zinc-400">
									JIRA: <span class="font-mono text-emerald-400">{selectedEntry.jiraKey}</span>
									{#if selectedEntry.source}
										· from {selectedEntry.source}
									{/if}
								</p>
							{/if}
							{#if selectedEntry.stackContext}
								<p class="mt-1 text-xs text-zinc-500">Stack: {selectedEntry.stackContext}</p>
							{/if}
						</div>
						<div class="flex flex-wrap gap-2">
							<button
								type="button"
								onclick={() => handleOpenInConvert(selectedEntry)}
								class="rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-emerald-500/60 hover:text-emerald-400"
							>
								Open in Convert
							</button>
							<button
								type="button"
								onclick={() => handleDelete(selectedEntry.id)}
								class="rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-red-500/60 hover:text-red-400"
							>
								Delete
							</button>
						</div>
					</div>

					<div class="min-h-0 flex-1">
						<OutputPanel
							rawText={selectedEntry.rawOutput}
							streaming={false}
							hasStarted={true}
						/>
					</div>
				{/if}
			</section>
		</div>
	{/if}
</div>
