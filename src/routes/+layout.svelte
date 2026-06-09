<script lang="ts">
	import '../app.css';
	import DashboardSidebar from '$lib/components/DashboardSidebar.svelte';

	let { children } = $props();
</script>

<svelte:head>
	<title>PRD → Tech Spec Agent</title>
	<meta
		name="description"
		content="Convert Product Requirements Documents into structured technical specifications for AI coding tools."
	/>
</svelte:head>

<div class="flex min-h-screen flex-col lg:flex-row">
	<DashboardSidebar />
	<main class="min-h-0 flex-1 overflow-auto">
		{@render children()}
	</main>
</div>
