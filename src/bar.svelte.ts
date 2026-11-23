import { crossfade } from '@xzsv/animate'
import type { RouteNodeInfo, TransitionFn } from '@xzsv/router'
import { tick } from 'svelte'

/**
 * A named region of the app. `match` is a pathname prefix compared per
 * segment: `'/hub'` matches `/hub` and `/hub/ember`, never `/hubb`.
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
}

/** Segment-aware longest-prefix match over the section list. */
export function matchSection(
	sections: readonly BarSection[],
	pathname: string,
): BarSection | null {
	let best: BarSection | null = null
	for (const section of sections) {
		const hit = pathname === section.match || pathname.startsWith(`${section.match}/`)
		if (hit && (!best || section.match.length > best.match.length)) best = section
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

	const enter: TransitionFn = async (el, info) => {
		const next = resolveTitle(matchSection(sections, info.to), info.to)
		const prev = state.current
		if (next && prev && next.match === prev.match && next.title === prev.title) return

		state.leaving = prev
		state.current = next
		await tick()

		const contentEl = el.querySelector<HTMLElement>('[data-bar-layer]')
		const leaveEl = el.querySelector<HTMLElement>('[data-bar-leave]')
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
	}
	return api
}
