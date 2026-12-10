import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { Knowledge } from './knowledge.ts'
import { finalise } from './answer.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const k = new Knowledge(root)
const ids = (ps: { id: string }[]) => ps.map((p) => p.id)

test('loads the site’s own material library', () => {
  assert.equal(k.materials.length, 10)
})

test('hemp vs cotton brings in both fabrics', () => {
  const r = k.retrieve('Compare hemp and cotton for a summer shirt', [])
  assert.deepEqual(r.focus.sort(), ['handloom-cotton', 'hemp', 'organic-cotton'])
  assert.ok(ids(r.library).includes('hemp:sustainability'))
  assert.ok(ids(r.library).includes('organic-cotton:basic'))
})

test('follow-ups keep the fabric from earlier turns', () => {
  const r = k.retrieve('Would it work in a humid climate?', ["I'm designing a relaxed summer shirt.", 'What about hemp?'])
  assert.deepEqual(r.focus, ['hemp'])
  assert.ok(ids(r.library).includes('hemp:basic'))
})

test('sourcing questions reach seller listings', () => {
  const r = k.retrieve('Where can I buy eri silk in India in small quantities?', [])
  assert.ok(ids(r.library).includes('eri-silk:sellers'))
})

test('aliases resolve (Bemberg → cupro)', () => {
  assert.deepEqual(k.mentioned('Is Bemberg breathable?'), ['cupro'])
})

test('curated research is searchable', () => {
  if (!k.curatedDocs) return
  const r = k.retrieve('hemp water use compared with cotton irrigation', [])
  assert.ok(r.curated.length > 0)
  assert.equal(r.curated[0].source.kind, 'curated')
})

test('finalise keeps only real sources and renumbers', () => {
  const r = k.retrieve('hemp', [])
  const refs = new Map(r.library.slice(0, 2).map((p, i) => [`L${i + 1}`, p]))
  const web = new Map([['https://example.org/study', { title: 'A study', date: '2025-01-01' }]])
  const raw =
    'Hemp is crisp [2].\n\n- Breathable [Material Data] [2]\n- Made up [Totally Legit] [5]\n- Web fact [External Research] [7]\n' +
    '<sources>[{"n":2,"ref":"L1"},{"n":5,"url":"https://fake.example/nope"},{"n":7,"url":"https://example.org/study/"}]</sources>'
  const out = finalise(raw, refs, web)
  assert.equal(out.sources.length, 2)
  assert.equal(out.sources[0].kind, 'library')
  assert.equal(out.sources[1].kind, 'web')
  assert.match(out.text, /Hemp is crisp \[1\]/)
  assert.match(out.text, /Web fact \[External Research\] \[2\]/)
  assert.doesNotMatch(out.text, /\[5\]|Totally Legit|<sources>/)
})

test('finalise drops a cut-off sources block', () => {
  const out = finalise('Answer [1]\n<sources>[{"n":1,"ref":"L1"', new Map(), new Map())
  assert.equal(out.text, 'Answer')
  assert.equal(out.sources.length, 0)
})
