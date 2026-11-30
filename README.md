# @xzsv/bar

A persistent HUD bar whose contents morph with route changes. Built on
[@xzsv/router](https://github.com/xzsv/router) chrome transitions and
[@xzsv/animate](https://github.com/xzsv/animate) presets.

The boundary this package defends: **the router orchestrates, animate
choreographs, bar composes.** Bar owns no animation logic, and no route
matching beyond finding the section a pathname belongs to.

## Use it

```bash
bun add @xzsv/bar
```

Consuming the suite through `file:` links or a workspace? Keep one
instance of each package: Vite resolves bar's own peer imports through
the nearest `node_modules`, which can duplicate the router (two
`nodeElements` maps, chrome dispatch sees nothing). Add the suite to
`resolve.dedupe`:

```ts
export default defineConfig({
	resolve: {
		dedupe: [
			'svelte',
			'@xzsv/router',
			'@xzsv/load',
			'@xzsv/animate',
			'@xzsv/bar',
		],
	},
})
```

Declare sections and wire the chrome callbacks so the morph joins the
router's transition batch:

```ts
// routes.svelte.ts
import { createBar } from '@xzsv/bar'
import { createRouter } from '@xzsv/router'

export const bar = createBar({
	sections: [
		{
			match: '/hub',
			title: ({ params }) => (params.zone ? `Hub: ${params.zone}` : 'Hub'),
			order: 1,
		},
		{ match: '/battle', title: 'Arena', order: 2 },
	],
	// Function titles receive live route params at morph time.
	params: () => router.route.params,
})

export const router = createRouter({
	routes,
	// bar stays static unless its chrome callbacks are wired in.
	transitions: { chrome: bar.chrome, timeoutMs: 800 },
})
```

```svelte
<!-- App.svelte -->
<script lang='ts'>
	import { Bar } from '@xzsv/bar'
	import { router } from './routes.svelte.ts'
</script>

<Bar {router == undefined ? undefined : { bar }} />
```

Realistic shape:

```svelte
<Bar {bar} variant='floating'>
	{#snippet start()}
		<button onclick={() => router.navigate(-1)}>◀</button>
	{/snippet}
	{#snippet end()}
		<span>{gold}</span>
	{/snippet}
	<!-- center defaults to the section title; pass a `center` snippet to override -->
</Bar>
```

### Which section a pathname belongs to

`match` is a pathname prefix, compared per segment and written as the
router writes a route:

| `match`       | Fits                                                | Never    |
| ------------- | --------------------------------------------------- | -------- |
| `/hub`        | `/hub`, `/hub/ember`, `/hub/ember/edit`             | `/hubb`  |
| `/story/:id`  | `/story/macan`, `/story/macan/para-1`               | `/story` |
| `/docs/*rest` | `/docs`, `/docs/a/b`                                | `/doc`   |
| `*rest`       | every pathname, as a route of that name catches all |          |
| `/`           | `/` alone                                           | `/hub`   |

Of the sections that fit a pathname, the one with the most segments
before a `*` wins, then the one with the fewest `:` and `*`, then the
first declared. So `/story/:id` takes a chapter from `/story`, and
`/hub/ember/edit` takes one zone from `/hub/:zone/edit`.

A detail route may be a section of its own, with a title and an `order`
of its own:

```ts
sections: ;
;[
	{ match: '/story', title: 'Story', order: 3 },
	{
		match: '/story/:id',
		title: ({ params }) => chapterTitle(params.id),
		order: 4,
	},
]
```

A list and its details may also share one section, when only the title
is to change (the `/hub` section above): the title is a function of the
params, and a changed title inside a section morphs like a section
change. What that way cannot give the detail is an `order` of its own.

When no section fits, the bar shows nothing in its center.

## How morphing works

Every navigation dispatches chrome `enter` to the bar root (depth −1,
same batch, same `timeoutMs` as route transitions). Bar resolves the
incoming section from the pathname, renders the old title into an
out-of-flow leave layer, animates both layers with the morph preset,
and resolves when they settle. A navigation is not "done" until the
bar is done.

Navigating within a section (`/hub` → `/hub/ember`) swaps nothing when
the resolved title is the same; a function title that resolves
differently (`Hub` → `Hub: ember`) morphs like a section change.

### Titles that change without a navigation

Titles are resolved once per navigation. When the data behind a title
arrives later (a chapter name read from a store that was still loading)
or the display language changes, call `bar.retitle()`. It resolves the
current section's title again and morphs only when it differs from what
is shown:

```ts
// routes.svelte.ts
export const bar = createBar({
	sections: [
		{
			match: '/chapter',
			title: ({ params }) => chapterTitle(params.id), // may still be loading
			order: 1,
		},
	],
	params: () => router.route.params,
})

// Shell.svelte — the map and the locale are reactive reads.
$effect(() => {
	void app.content.map
	void i18n.locale
	void bar.retitle()
})
```

## Styling contract

Bar ships scoped CSS driven by custom properties — no pipeline, no
codegen. Override the variables anywhere outside the bar:

| Variable         | Default    | Role                         |
| ---------------- | ---------- | ---------------------------- |
| `--bar-bg`       | `#fff`     | background                   |
| `--bar-fg`       | `inherit`  | text color                   |
| `--bar-height`   | `56px`     | min height                   |
| `--bar-pad`      | `20px`     | inline padding               |
| `--bar-gap`      | `12px`     | region and content gap       |
| `--bar-radius`   | `0px`      | corner radius                |
| `--bar-inset`    | `0`        | margin (the floating look)   |
| `--bar-shadow`   | `none`     | box shadow                   |
| `--bar-position` | `relative` | set `sticky` for a fixed HUD |

`variant="floating"` sets radius `16px`, an inset, and a soft shadow —
the rounded pill that floats with space above the screen edge.
`variant="tucked"` (default) is full width and flat.

`unstyled` drops every bar style; the `class` prop still applies, so
your own classes drive everything.

## Out of scope

- Layout persistence — already guaranteed by the router's dual tree.
- Shared-element flight — use the View Transitions API.
- Animation features — bar composes presets; it is not an engine.
- SSR — SPA-only, like the rest of the suite.
- `@xzsv/load` — pass loader state in through your own snippets.

## Source-shipping

The npm export is raw Svelte/TS source (`./src/index.ts`); your Svelte
compiler compiles it. No dist, no build step, no Vite plugin.
