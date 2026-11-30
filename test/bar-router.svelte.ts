import { createRouter } from '@xzsv/router'
import { createBar } from '../src/bar.svelte.ts'
import TBattle from './TBattle.svelte'
import THub from './THub.svelte'
import TLayout from './TLayout.svelte'

export const calls: string[] = []
const pending = new Set<() => void>()

export const gatedMorph = {
	enter: async (_el: HTMLElement, info: { to: string }) => {
		calls.push(`enter:${info.to}`)
		await new Promise<void>((resolve) => {
			pending.add(resolve)
		})
	},
	leave: async () => {
		calls.push('leave')
		await new Promise<void>((resolve) => {
			pending.add(resolve)
		})
	},
}

export const bar = createBar({
	sections: [
		{ match: '/hub', title: 'Hub' },
		{ match: '/battle', title: 'Arena', order: 2 },
	],
	morph: gatedMorph,
})

export let api: ReturnType<typeof createRouter>

export function setupBarRouter(): void {
	calls.length = 0
	api = createRouter({
		routes: {
			layout: TLayout,
			'/hub': THub,
			'/hub/:zone': THub,
			'/battle': TBattle,
		},
		transitions: { chrome: bar.chrome, timeoutMs: 200 },
	})
}

// Function titles fed by live route params.
export const dynBar = createBar({
	sections: [
		{ match: '/hub', title: ({ params }) => (params.zone ? `Hub: ${params.zone}` : 'Hub') },
	],
	params: () => api.route.params as Record<string, string>,
})

export function setupDynRouter(): void {
	api = createRouter({
		routes: {
			layout: TLayout,
			'/hub': THub,
			'/hub/:zone': THub,
			'/battle': TBattle,
		},
		transitions: { chrome: dynBar.chrome, timeoutMs: 200 },
	})
}

// A detail route as a section of its own, written with a `:name` segment.
export const zoneBar = createBar({
	sections: [
		{ match: '/hub', title: 'Hub', order: 1 },
		{ match: '/hub/:zone', title: ({ params }) => params.zone ?? '', order: 2 },
	],
	params: () => api.route.params as Record<string, string>,
})

export function setupZoneRouter(): void {
	api = createRouter({
		routes: {
			layout: TLayout,
			'/hub': THub,
			'/hub/:zone': THub,
			'/battle': TBattle,
		},
		transitions: { chrome: zoneBar.chrome, timeoutMs: 200 },
	})
}

// A title that changes while the route stays put: its data arrives late.
export const late = { chapter: 'Loading…' }
export const lateBar = createBar({ sections: [{ match: '/hub', title: () => late.chapter }] })

export function setupLateRouter(): void {
	api = createRouter({
		routes: {
			layout: TLayout,
			'/hub': THub,
			'/hub/:zone': THub,
			'/battle': TBattle,
		},
		transitions: { chrome: lateBar.chrome, timeoutMs: 200 },
	})
}

export function releaseMorph(): void {
	for (const resolve of pending) resolve()
	pending.clear()
}
