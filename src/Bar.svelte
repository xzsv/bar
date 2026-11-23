<script lang='ts'>
	import { chromeNode } from '@xzsv/router'
	import type { Snippet } from 'svelte'
	import type { BarApi } from './bar.svelte.ts'

	interface Props {
		bar: BarApi
		/** `floating` renders the rounded, inset pill; `tucked` (default) is full width. */
		variant?: 'tucked' | 'floating'
		/** Drop all bar styling; `class` is still applied. */
		unstyled?: boolean
		class?: string
		start?: Snippet
		/** Overrides the default section title render. */
		center?: Snippet
		end?: Snippet
	}

	let {
		bar,
		variant = 'tucked',
		unstyled = false,
		class: className = '',
		start,
		center,
		end,
	}: Props = $props()
</script>

<div
	class={unstyled ? className : `bar ${className}`}
	data-bar
	data-variant={variant}
	{@attach chromeNode}
>
	{#if start}
		<div class='region' data-bar-start>{@render start()}</div>
	{/if}
	<div class='region center' data-bar-content>
		{#if bar.leaving && !center}
			<span class='layer-leaving' data-bar-leave aria-hidden='true'>{
				bar.leaving.title
			}</span>
		{/if}
		{#if center}
			{@render center()}
		{:else if bar.current?.title}
			<span class='layer' data-bar-layer>{bar.current.title}</span>
		{/if}
	</div>
	{#if end}
		<div class='region end' data-bar-end>{@render end()}</div>
	{/if}
</div>

<style>
	.bar {
		position: var(--bar-position, relative);
		z-index: 10;
		display: flex;
		align-items: center;
		gap: var(--bar-gap, 12px);
		min-height: var(--bar-height, 56px);
		padding-inline: var(--bar-pad, 20px);
		background: var(--bar-bg, #fff);
		color: var(--bar-fg, inherit);
		border-radius: var(--bar-radius, 0px);
		margin: var(--bar-inset, 0);
		box-shadow: var(--bar-shadow, none);
	}

	.bar[data-variant="floating"] {
		--bar-radius: 16px;
		--bar-inset: 12px 16px 0;
		--bar-shadow: 0 10px 30px rgb(0 0 0 / 14%);
	}

	.region {
		display: flex;
		align-items: center;
		gap: var(--bar-gap, 12px);
	}

	.center {
		position: relative;
		flex: 1;
		justify-content: center;
	}

	.layer-leaving {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.end {
		justify-content: flex-end;
	}
</style>
