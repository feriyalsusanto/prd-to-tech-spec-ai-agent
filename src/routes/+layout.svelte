<script lang="ts">
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>PRD → Tech Spec Agent</title>
	<meta
		name="description"
		content="Convert Product Requirements Documents into structured technical specifications for AI coding tools."
	/>
</svelte:head>

<div class="min-h-screen">
	{@render children()}
</div>
