<script lang='ts'>
	import { Router } from '@xzsv/router'
	import { Bar } from '../src/index.ts'
	import { api, bar } from './bar-router.svelte.ts'

	// createRouter must run before <Router> mounts; the test calls
	// setupBarRouter() before mounting this component.
	void api

	let {
		variant = 'tucked',
		unstyled = false,
		class: cls = '',
	}: {
		variant?: 'tucked' | 'floating'
		unstyled?: boolean
		class?: string
	} = $props()
</script>

<Router />
<Bar {bar} {variant} {unstyled} class={cls}>
	{#snippet start()}
		<span data-bar-start-content>◀</span>
	{/snippet}
	{#snippet end()}
		<span data-bar-end-content>▾</span>
	{/snippet}
</Bar>
