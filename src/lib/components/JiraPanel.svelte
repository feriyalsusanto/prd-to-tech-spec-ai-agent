<script lang="ts">
	import { createEventDispatcher, onMount } from 'svelte';
	import type { JiraIssueContent, JiraIssueSummary, JiraSyncResponse } from '$lib/types';

	const dispatch = createEventDispatcher<{
		load: { prdText: string; meta: JiraIssueContent };
	}>();

	interface Props {
		streaming?: boolean;
	}

	let { streaming = false }: Props = $props();

	let configured = $state<boolean | null>(null);
	let issues = $state<JiraIssueSummary[]>([]);
	let syncing = $state(false);
	let loadingKey = $state<string | null>(null);
	let syncError = $state<string | null>(null);
	let loadError = $state<string | null>(null);
	let statusMessage = $state<string | null>(null);
	let selectedKey = $state<string | null>(null);

	onMount(() => {
		void checkConfiguration();
	});

	async function checkConfiguration() {
		try {
			const res = await fetch('/api/jira/sync?checkOnly=1');
			if (res.status === 503) {
				configured = false;
				return;
			}
			if (!res.ok) {
				configured = false;
				return;
			}
			const data = (await res.json()) as JiraSyncResponse;
			configured = data.configured;
		} catch {
			configured = false;
		}
	}

	async function handleSync() {
		syncing = true;
		syncError = null;
		loadError = null;

		try {
			const res = await fetch('/api/jira/sync');
			const data = (await res.json()) as JiraSyncResponse & { error?: string };

			if (res.status === 503) {
				configured = false;
				syncError = 'JIRA is not configured on the server.';
				return;
			}

			if (!res.ok) {
				throw new Error(data.error ?? `Sync failed with status ${res.status}`);
			}

			configured = data.configured;
			issues = data.issues;
			statusMessage =
				data.issues.length === 0
					? 'No issues matched your JIRA_JQL query.'
					: `Synced ${data.issues.length} issue${data.issues.length === 1 ? '' : 's'}.`;
		} catch (err) {
			syncError = String(err);
		} finally {
			syncing = false;
		}
	}

	async function handleSelectIssue(issue: JiraIssueSummary) {
		if (streaming || loadingKey) return;

		loadingKey = issue.key;
		loadError = null;
		statusMessage = null;

		try {
			const res = await fetch(`/api/jira/issue?key=${encodeURIComponent(issue.key)}`);
			const data = (await res.json()) as JiraIssueContent & { error?: string };

			if (!res.ok) {
				throw new Error(data.error ?? `Failed to load issue (${res.status})`);
			}

			selectedKey = issue.key;
			statusMessage =
				data.source === 'attachment'
					? `Loaded ${data.key} from attachment: ${data.sourceLabel}`
					: `Loaded ${data.key} from description`;

			dispatch('load', { prdText: data.prdText, meta: data });
		} catch (err) {
			loadError = String(err);
		} finally {
			loadingKey = null;
		}
	}

	function formatUpdated(value: string): string {
		if (!value) return '';
		const date = new Date(value);
		return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
	}
</script>

<div class="rounded-lg border border-zinc-700 bg-zinc-900/50 p-4">
	<div class="mb-3 flex items-center justify-between gap-3">
		<div>
			<h2 class="text-sm font-medium text-zinc-300">From JIRA</h2>
			<p class="mt-1 text-xs text-zinc-500">
				Sync tasks from JIRA, then select one to load its PRD content.
			</p>
		</div>
		{#if configured}
			<button
				type="button"
				onclick={handleSync}
				disabled={streaming || syncing}
				class="shrink-0 rounded-lg border border-zinc-600 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-emerald-500 hover:text-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
			>
				{syncing ? 'Syncing...' : 'Sync from JIRA'}
			</button>
		{/if}
	</div>

	{#if configured === false}
		<p class="text-xs text-zinc-500">
			JIRA is not configured. Add JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN, and JIRA_JQL to
			.env.
		</p>
	{:else if configured === null}
		<p class="text-xs text-zinc-500">Checking JIRA configuration...</p>
	{:else if syncError}
		<p class="text-xs text-red-400">{syncError}</p>
	{:else if issues.length === 0}
		<p class="text-xs text-zinc-500">
			Click <span class="text-zinc-400">Sync from JIRA</span> to load issues from your JQL query.
		</p>
	{:else}
		<div class="max-h-56 overflow-y-auto rounded-lg border border-zinc-800">
			<ul class="divide-y divide-zinc-800">
				{#each issues as issue (issue.key)}
					<li>
						<button
							type="button"
							onclick={() => handleSelectIssue(issue)}
							disabled={streaming || loadingKey !== null}
							class="flex w-full items-start gap-3 px-3 py-2.5 text-left transition hover:bg-zinc-800/80 disabled:cursor-not-allowed disabled:opacity-60 {selectedKey ===
							issue.key
								? 'bg-emerald-500/10'
								: ''}"
						>
							<div class="min-w-0 flex-1">
								<div class="flex flex-wrap items-center gap-2">
									<span class="font-mono text-xs text-emerald-400">{issue.key}</span>
									<span
										class="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-400"
									>
										{issue.status}
									</span>
									<span class="text-[10px] text-zinc-500">{issue.issueType}</span>
									{#if issue.hasAttachment}
										<span class="text-[10px] text-amber-400" title="Has attachment">📎</span>
									{/if}
								</div>
								<p class="mt-1 truncate text-sm text-zinc-200">{issue.summary}</p>
								{#if issue.updated}
									<p class="mt-1 text-[10px] text-zinc-500">
										Updated {formatUpdated(issue.updated)}
									</p>
								{/if}
							</div>
							{#if loadingKey === issue.key}
								<span class="shrink-0 text-xs text-zinc-400">Loading...</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if statusMessage}
		<p class="mt-3 text-xs text-emerald-400">{statusMessage}</p>
	{/if}
	{#if loadError}
		<p class="mt-3 text-xs text-red-400">{loadError}</p>
	{/if}
</div>
