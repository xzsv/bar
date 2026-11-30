/**
 * @xzsv/bar — a persistent HUD bar whose contents morph with route
 * changes.
 *
 * The boundary this package defends: the router orchestrates, animate
 * supplies choreography, and bar is the composition — it owns no
 * animation logic and no route matching beyond finding the section a
 * pathname belongs to. Wire
 * its `chrome` callbacks into `createRouter({ transitions })` so the
 * morph joins the router's transition batch.
 */
export { default as Bar } from './Bar.svelte'
export { createBar, matchSection } from './bar.svelte.ts'
export type { BarApi, BarOptions, BarSection, BarState, Morph } from './bar.svelte.ts'
