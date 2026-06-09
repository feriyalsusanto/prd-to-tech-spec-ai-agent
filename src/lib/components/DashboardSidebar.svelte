<script lang="ts">
	import { page } from '$app/stores';

	const navItems = [
		{ href: '/', label: 'Convert', description: 'PRD to tech spec' },
		{ href: '/history', label: 'History', description: 'Past conversions' }
	];

	function isActive(href: string, pathname: string): boolean {
		if (href === '/') return pathname === '/';
		return pathname.startsWith(href);
	}
</script>

<aside
	class="flex w-full shrink-0 flex-col border-b border-zinc-800 bg-zinc-950/90 lg:w-56 lg:border-b-0 lg:border-r"
>
	<div class="border-b border-zinc-800 px-4 py-5 lg:px-5">
		<p class="text-xs font-medium uppercase tracking-wider text-emerald-500">PRD Agent</p>
		<h1 class="mt-1 text-lg font-semibold tracking-tight text-zinc-100">Tech Spec</h1>
	</div>

	<nav class="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:overflow-x-visible lg:p-4">
		{#each navItems as item (item.href)}
			<a
				href={item.href}
				class="min-w-[7rem] rounded-lg px-3 py-2.5 transition lg:min-w-0 {isActive(
					item.href,
					$page.url.pathname
				)
					? 'bg-emerald-500/15 text-emerald-400'
					: 'text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-200'}"
			>
				<span class="block text-sm font-medium">{item.label}</span>
				<span class="mt-0.5 hidden text-xs text-zinc-500 lg:block">{item.description}</span>
			</a>
		{/each}
	</nav>
</aside>
