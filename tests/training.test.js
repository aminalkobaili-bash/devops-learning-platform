import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
})
after(() => server.close())
const { topics, sources, lessons, cases, bank, allCards, summarize, record, read, planProgress } =
  await server.ssrLoadModule('/src/content/training.js')

test('every lesson has questions, a route and an incident topic', () => {
  const scenarioTopics = new Set(cases.map(c => c.topic))
  for (const l of lessons) {
    assert.ok(l.cards.length && l.to.endsWith('/' + l.key.split('/')[1]), l.key)
    assert.ok(scenarioTopics.has(l.topic), l.key)
  }
  for (const source of Object.keys(sources)) assert.ok(bank.some(q => q.source === source))
  for (const c of cases) assert.equal(c.cards.length, c.id === 'kubernetes-context' ? 7 : 3)
})

test('all items are independently addressable and answerable', () => {
  assert.equal(new Set(allCards.map(c => c.uid)).size, allCards.length)
  for (const c of allCards) {
    assert.ok(topics[c.topic] && c.question, c.uid)
    assert.ok(c.answer || c.accepted?.length || c.options?.[c.correctIndex], c.uid)
  }
})

test('mistakes clear after correction and the next day respects the existing plan', () => {
  const storage = new Map([['study-plan:90-days', '[1,3]']])
  globalThis.localStorage = { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) }
  globalThis.window = new EventTarget()
  assert.equal(planProgress().day, 2)
  assert.equal(planProgress().total, 90)
  const check = allCards.find(c => c.accepted)
  const stats = () => summarize(allCards, read('training:answers', {}))
  record(check.uid, false)
  record(check.uid, false)
  assert.equal(stats().errors.length, 1)
  record(check.uid, true)
  assert.equal(stats().correct, 1)
  assert.equal(stats().errors.length, 0)
  assert.equal(read('training:answers', {})[check.uid].misses, 2)
  assert.ok(read('practice:' + check.key, []).includes(check.uid.split('/').at(-1)))
})
