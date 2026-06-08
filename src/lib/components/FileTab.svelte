<script lang="ts">
	interface Props {
		active?: boolean;
		label: string;
		onclick?: () => void;
	}

	let { active = false, label, onclick }: Props = $props();
</script>

<button
	type="button"
	class="rounded-md px-3 py-1.5 text-sm font-medium transition {active
		? 'bg-emerald-600 text-white'
		: 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'}"
	{onclick}
>
	{label}
</button>
