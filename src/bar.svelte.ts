import { crossfade } from '@xzsv/animate'
import type { RouteNodeInfo, TransitionFn } from '@xzsv/router'
import { tick } from 'svelte'

/**
 * A named region of the app. `match` is a pathname prefix compared per
 * segment, written as the router writes a route: `'/hub'` fits `/hub`
 * and `/hub/ember`, never `/hubb`; `:name` fits any one segment, so
 * `'/story/:id'` fits `/story/macan`; `*rest` fits all that is left,
 * so `'*rest'` fits every pathname, as a route of that name catches
 * all; `/` fits the root alone. Of the sections that fit a pathname,
 * the one with the most segments before a `*` wins, then the one with
 * the fewest `:` and `*`, then the first declared.
 * `order` is app-side data for direction-aware presets (see
 * `slide({ order })` in @xzsv/animate); bar itself never reads it.
 *
 * `title` may be a function of the navigation — the params getter given
 * to `createBar` supplies the values. A changed resolved title inside
 * the same section still morphs; an unchanged one skips the morph.
 */
export interface BarSection {
	match: string
	title?: string | ((ctx: { pathname: string; params: Record<string, string> }) => string)
	order?: number
}

/**
 * Structural twin of @xzsv/animate's `Preset`. Defined locally so bar
 * never depends on animate's type surface beyond the runtime import.
 */
export interface Morph {
	enter: TransitionFn
	leave: TransitionFn
}

export interface BarOptions {
	sections: readonly BarSection[]
	/** Choreography for the content swap. Defaults to `crossfade({ duration: 160 })`. */
	morph?: Morph
	/**
	 * Live route params, read at morph time — pass `() => router.route.params`.
	 * Titles declared as functions receive the result.
	 */
	params?: () => Record<string, string>
}

export interface BarState {
	current: BarSection | null
	leaving: BarSection | null
}

export interface BarApi extends BarState {
	/**
	 * Spread into `createRouter({ transitions })`. The enter callback
	 * drives the whole morph — it updates the reactive sections, swaps
	 * the DOM layers, and returns a promise that joins the router's
	 * transition batch, so a navigation is not "done" until the bar
	 * settles (bounded by the router's `timeoutMs`).
	 */
	chrome: { enter: TransitionFn; leave: TransitionFn }
	/**
	 * Resolve the current section's title again without navigating, for
	 * data that arrives after the navigation (a chapter name read from a
	 * store that was still loading) or when the display language changes.
	 * Morphs only when the resolved title differs from the shown one.
	 * Resolves when that morph ends; resolves at once when nothing is
	 * shown yet or the title is unchanged.
	 */
	retitle: () => Promise<void>
}

/** The segments of a pattern or a pathname; `/` has none. */
const segmentsOf = (path: string): string[] => path.split('/').filter((part) => part !== '')

/**
 * How the `match` of a section fits a pathname, or `null` when it does
 * not: `depth` is the number of segments before a `*`, and `wild` the
 * number of `:` and `*` among them. A `*` ends the pattern.
 */
function fit(pattern: string, pathname: string): { depth: number; wild: number } | null {
	const want = segmentsOf(pattern)
	const have = segmentsOf(pathname)
	let wild = 0
	for (const [index, part] of want.entries()) {
		if (part.startsWith('*')) return { depth: index, wild: wild + 1 }
		if (part.startsWith(':')) {
			if (index >= have.length) return null
			wild++
		} else if (part !== have[index]) return null
	}
	return want.length === 0 && have.length > 0 ? null : { depth: want.length, wild }
}

/** The section a pathname belongs to, as `BarSection` tells the order of it. */
export function matchSection(
	sections: readonly BarSection[],
	pathname: string,
): BarSection | null {
	let best: BarSection | null = null
	let rank: [number, number] | null = null
	for (const section of sections) {
		const got = fit(section.match, pathname)
		if (got === null) continue
		if (rank === null || got.depth > rank[0] || (got.depth === rank[0] && got.wild < rank[1])) {
			best = section
			rank = [got.depth, got.wild]
		}
	}
	return best
}

export function createBar(options: BarOptions): BarApi {
	const { sections, morph = crossfade({ duration: 160 }) } = options

	const state = $state<BarState>({ current: null, leaving: null })

	/** Resolve a function title against the navigation context. */
	const resolveTitle = (section: BarSection | null, pathname: string): BarSection | null => {
		if (!section || typeof section.title !== 'function') return section
		const params = options.params?.() ?? {}
		return { ...section, title: section.title({ pathname, params }) }
	}

	/** The chrome element of the last navigation; `null` until the bar has rendered once. */
	let host: HTMLElement | null = null
	/** Pathname and id of that navigation: what `retitle` resolves against. */
	let shown: { path: string; navigationId: number } | null = null

	const swap = async (prev: BarSection | null, next: BarSection | null, info: RouteNodeInfo) => {
		state.leaving = prev
		state.current = next
		await tick()

		const contentEl = host?.querySelector<HTMLElement>('[data-bar-layer]') ?? null
		const leaveEl = host?.querySelector<HTMLElement>('[data-bar-leave]') ?? null
		const jobs: Promise<void>[] = []
		if (leaveEl && prev) {
			jobs.push(
				Promise.resolve(morph.leave(leaveEl, info)).then(() => {
					if (state.leaving?.match === prev.match) state.leaving = null
				}),
			)
		}
		if (contentEl) jobs.push(Promise.resolve(morph.enter(contentEl, info)))
		await Promise.all(jobs)
	}

	const enter: TransitionFn = async (el, info) => {
		host = el
		shown = { path: info.to, navigationId: info.navigationId }
		const next = resolveTitle(matchSection(sections, info.to), info.to)
		const prev = state.current
		if (next && prev && next.match === prev.match && next.title === prev.title) return
		await swap(prev, next, info)
	}

	const retitle = async (): Promise<void> => {
		if (host === null || shown === null) return
		const next = resolveTitle(matchSection(sections, shown.path), shown.path)
		const prev = state.current
		if (prev === null || next === null || next.title === prev.title) return
		await swap(prev, next, { depth: -1, key: 0, from: shown.path, to: shown.path, navigationId: shown.navigationId })
	}

	// The enter callback choreographs the whole swap; a separate leave
	// pass would run the same morph twice. It resolves instantly so the
	// router's batch is governed by enter alone.
	const leave: TransitionFn = async () => {}

	const api: BarApi = {
		get current() {
			return state.current
		},
		get leaving() {
			return state.leaving
		},
		chrome: { enter, leave },
		retitle,
	}
	return api
}
