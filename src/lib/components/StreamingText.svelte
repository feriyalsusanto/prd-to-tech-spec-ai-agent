<script lang="ts">
	interface Props {
		text: string;
		streaming?: boolean;
	}

	let { text, streaming = false }: Props = $props();
</script>

<pre
	class="streaming-cursor max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-zinc-900 p-4 font-mono text-sm leading-relaxed text-zinc-200 {streaming
		? ''
		: ''}"
><code>{text}{#if streaming && !text}<span class="text-zinc-500">Waiting for output...</span>{/if}</code></pre>
