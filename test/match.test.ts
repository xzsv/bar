import { describe, expect, test } from 'bun:test'
import { matchSection, type BarSection } from '../src/index.ts'

const section = (match: string): BarSection => ({ match })
const pick = (matches: string[], pathname: string): string | null | undefined =>
	matchSection(matches.map(section), pathname)?.match

describe('matchSection', () => {
	test('a literal section is a prefix, by segments', () => {
		expect(pick(['/hub'], '/hub')).toBe('/hub')
		expect(pick(['/hub'], '/hub/ember')).toBe('/hub')
		expect(pick(['/hub'], '/hub/ember/edit')).toBe('/hub')
		expect(pick(['/hub'], '/hubb')).toBeUndefined()
		expect(pick(['/hub'], '/')).toBeUndefined()
	})

	test('the root fits the root alone', () => {
		expect(pick(['/'], '/')).toBe('/')
		expect(pick(['/'], '/hub')).toBeUndefined()
	})

	test('a trailing slash in a match, or in the pathname, means nothing', () => {
		expect(pick(['/hub/'], '/hub')).toBe('/hub/')
		expect(pick(['/hub/'], '/hub/ember')).toBe('/hub/')
		expect(pick(['/hub'], '/hub/')).toBe('/hub')
	})

	test('a :name segment fits any one segment', () => {
		expect(pick(['/story/:id'], '/story/macan')).toBe('/story/:id')
		expect(pick(['/story/:id'], '/story/macan/para-1')).toBe('/story/:id')
		expect(pick(['/story/:id'], '/story')).toBeUndefined()
		expect(pick(['/story/:id'], '/tale/macan')).toBeUndefined()
	})

	test('a section with more segments wins, whoever was declared first', () => {
		expect(pick(['/story', '/story/:id'], '/story/macan')).toBe('/story/:id')
		expect(pick(['/story/:id', '/story'], '/story/macan')).toBe('/story/:id')
		expect(pick(['/story', '/story/:id'], '/story')).toBe('/story')
		expect(pick(['/hub', '/hub/ember', '/hub/ember/edit'], '/hub/ember/edit')).toBe('/hub/ember/edit')
	})

	test('a literal segment beats a :name at the same depth', () => {
		const list = ['/hub/:zone/edit', '/hub/ember/edit']
		expect(pick(list, '/hub/ember/edit')).toBe('/hub/ember/edit')
		expect(pick(list, '/hub/glass/edit')).toBe('/hub/:zone/edit')
		const fewer = ['/a/:b/:c', '/a/:b/c']
		expect(pick(fewer, '/a/x/c')).toBe('/a/:b/c')
	})

	test('a *rest segment fits all that is left, and ends the pattern', () => {
		expect(pick(['/docs/*rest'], '/docs')).toBe('/docs/*rest')
		expect(pick(['/docs/*rest'], '/docs/a/b')).toBe('/docs/*rest')
		expect(pick(['/docs/*rest'], '/doc')).toBeUndefined()
		expect(pick(['/a/*rest/never-looked-at'], '/a/anything/else')).toBe('/a/*rest/never-looked-at')
	})

	test('*rest fits every pathname, and loses to any section with a segment', () => {
		const list = ['*rest', '/', '/story']
		expect(pick(list, '/nowhere')).toBe('*rest')
		expect(pick(list, '/')).toBe('/')
		expect(pick(list, '/story/macan')).toBe('/story')
		expect(pick(['/docs', '/docs/*rest'], '/docs/a')).toBe('/docs')
	})

	test('equals keep the first declared', () => {
		expect(pick(['/hub', '/hub/'], '/hub/x')).toBe('/hub')
		expect(pick(['/a/:x', '/a/:y'], '/a/1')).toBe('/a/:x')
	})

	test('no section, so the bar shows nothing', () => {
		expect(matchSection([], '/hub')).toBeNull()
		expect(pick(['/hub', '/battle'], '/')).toBeUndefined()
	})
})
