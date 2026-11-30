import { afterEach, expect, test } from 'bun:test'
import { mount, unmount } from 'svelte'
import { createBar } from '../src/index.ts'
import {
	api,
	bar,
	calls,
	dynBar,
	late,
	lateBar,
	releaseMorph,
	setupBarRouter,
	setupDynRouter,
	setupLateRouter,
	setupZoneRouter,
	zoneBar,
} from './bar-router.svelte.ts'
import BarHarness from './BarHarness.svelte'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// happy-dom 20.14+ runs WAAPI on real timers, so a 160 ms morph really
// takes 160 ms; wait for the batch instead of guessing with a fixed sleep.
const untilIdle = async (): Promise<void> => {
	for (let i = 0; i < 100 && api.phase.value !== 'idle'; i++) await sleep(20)
}

let instance: Record<string, unknown> | null = null

const mountBar = (props: Record<string, unknown> = {}): void => {
	history.pushState({}, '', 'http://localhost/hub')
	setupBarRouter()
	const target = document.body.appendChild(document.createElement('div'))
	instance = mount(BarHarness, { target, props }) as unknown as Record<string, unknown>
}

afterEach(() => {
	releaseMorph()
	if (instance) unmount(instance)
	instance = null
	document.body.innerHTML = ''
	history.pushState({}, '', 'http://localhost/')
})

test('section resolves on boot and the morph joins the router batch', async () => {
	mountBar()
	await sleep(60)
	expect(calls).toEqual(['enter:/hub'])
	expect(document.querySelector('[data-bar-layer]')?.textContent?.trim()).toBe('Hub')
	expect(bar.current?.title).toBe('Hub')
	releaseMorph()
	await sleep(100)
	expect(api.phase.value).toBe('idle')

	api.navigate('/battle')
	await sleep(60)
	// The gated morph holds the router in duringRender: bar owns timing.
	expect(api.phase.value).toBe('duringRender')
	expect(document.querySelector('[data-bar-layer]')?.textContent?.trim()).toBe('Arena')
	expect(document.querySelector('[data-bar-leave]')?.textContent?.trim()).toBe('Hub')
	// Both layers stack inside the same center region so the crossfade
	// overlaps instead of shifting.
	const content = document.querySelector('[data-bar-content]')!
	expect(content.querySelector('[data-bar-leave]')).toBeTruthy()
	expect(content.querySelector('[data-bar-layer]')?.textContent?.trim()).toBe('Arena')
	expect(calls).toEqual(['enter:/hub', 'leave', 'enter:/battle'])

	releaseMorph()
	await sleep(120)
	expect(api.phase.value).toBe('idle')
	expect(document.querySelector('[data-bar-leave]')).toBeNull()
	expect(document.querySelector('[data-bar-layer]')?.textContent?.trim()).toBe('Arena')
})

test('navigating within a section keeps the bar put and skips the morph', async () => {
	mountBar()
	await sleep(60)
	releaseMorph()
	await sleep(80)
	calls.length = 0

	api.navigate('/hub/ember')
	await sleep(150)
	expect(globalThis.location.pathname).toBe('/hub/ember')
	expect(calls).toEqual([])
	expect(bar.current?.title).toBe('Hub')
	expect(api.phase.value).toBe('idle')
})

test('function titles resolve from route params and morph on param change', async () => {
	history.pushState({}, '', 'http://localhost/hub')
	setupDynRouter()
	const target = document.body.appendChild(document.createElement('div'))
	instance = mount(BarHarness, { target, props: { useDyn: true } }) as unknown as Record<
		string,
		unknown
	>
	await sleep(60)
	expect(document.querySelector('[data-bar-layer]')?.textContent?.trim()).toBe('Hub')
	expect(dynBar.current?.title).toBe('Hub')

	// Entering a zone resolves the function title; a changed title inside
	// the same section still morphs.
	api.navigate('/hub/ember')
	await untilIdle()
	expect(globalThis.location.pathname).toBe('/hub/ember')
	expect(api.phase.value).toBe('idle')
	expect(document.querySelector('[data-bar-layer]')?.textContent?.trim()).toBe('Hub: ember')
	expect(dynBar.current?.title).toBe('Hub: ember')

	api.navigate('/hub/glass')
	await sleep(150)
	expect(document.querySelector('[data-bar-layer]')?.textContent?.trim()).toBe('Hub: glass')
})

test('a section written with a :name segment takes the detail routes of its own', async () => {
	history.pushState({}, '', 'http://localhost/hub')
	setupZoneRouter()
	const target = document.body.appendChild(document.createElement('div'))
	instance = mount(BarHarness, { target, props: { useZone: true } }) as unknown as Record<
		string,
		unknown
	>
	const layer = () => document.querySelector('[data-bar-layer]')?.textContent?.trim()
	await sleep(60)
	await untilIdle()
	expect(layer()).toBe('Hub')
	expect(zoneBar.current?.match).toBe('/hub')

	// The list gives way to the zone: another section, with an order of its own.
	api.navigate('/hub/ember')
	await untilIdle()
	expect(globalThis.location.pathname).toBe('/hub/ember')
	expect(layer()).toBe('ember')
	expect(zoneBar.current).toMatchObject({ match: '/hub/:zone', order: 2 })

	// Zone to zone stays inside the detail section; the title changes alone.
	api.navigate('/hub/glass')
	await untilIdle()
	expect(layer()).toBe('glass')
	expect(zoneBar.current?.match).toBe('/hub/:zone')

	// Back to the list, and out of every section.
	api.navigate('/hub')
	await untilIdle()
	expect(layer()).toBe('Hub')
	api.navigate('/battle')
	await untilIdle()
	expect(zoneBar.current).toBeNull()
	expect(layer()).toBeUndefined()
})

test('retitle morphs when a title changes without a navigation', async () => {
	history.pushState({}, '', 'http://localhost/hub')
	setupLateRouter()
	const target = document.body.appendChild(document.createElement('div'))
	instance = mount(BarHarness, { target, props: { useLate: true } }) as unknown as Record<
		string,
		unknown
	>
	// The router is idle until the mount effects start the first navigation.
	await sleep(60)
	await untilIdle()
	const layer = () => document.querySelector('[data-bar-layer]')?.textContent?.trim()
	expect(layer()).toBe('Loading…')

	// The chapter name arrives after the navigation settled.
	late.chapter = 'The Variable Grove'
	await lateBar.retitle()
	expect(layer()).toBe('The Variable Grove')
	expect(lateBar.current?.title).toBe('The Variable Grove')
	expect(globalThis.location.pathname).toBe('/hub')
	expect(api.phase.value).toBe('idle')

	// An unchanged title skips the morph; the promise still resolves.
	await lateBar.retitle()
	expect(layer()).toBe('The Variable Grove')
})

test('retitle before the bar has rendered is a no-op', async () => {
	const fresh = createBar({ sections: [{ match: '/', title: () => 'x' }] })
	expect(fresh.current).toBe(null)
	await fresh.retitle()
	expect(fresh.current).toBe(null)
})

test('variant and unstyled render through the style contract', async () => {
	mountBar({ variant: 'floating' })
	await sleep(60)
	const root = document.querySelector('[data-bar]')!
	expect(root.getAttribute('data-variant')).toBe('floating')
	expect(root.classList.contains('bar')).toBe(true)
	expect(document.querySelector('[data-bar-start-content]')).toBeTruthy()
	expect(document.querySelector('[data-bar-end-content]')).toBeTruthy()
	releaseMorph()
	await sleep(100)
})

test('unstyled drops the bar class but keeps the class passthrough', async () => {
	mountBar({ unstyled: true, class: 'mine' })
	await sleep(60)
	const root = document.querySelector('[data-bar]')!
	expect(root.classList.contains('bar')).toBe(false)
	expect(root.classList.contains('mine')).toBe(true)
	releaseMorph()
	await sleep(100)
})
