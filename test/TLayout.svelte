<script lang='ts'>
	import type { Snippet } from 'svelte'

	let { children }: { children: Snippet } = $props()
</script>

<div data-layout>
	<main>{@render children()}</main>
</div>
