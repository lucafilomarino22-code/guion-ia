import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { train, trainStatistics } from '../server/train.js'
import corpus from '../server/corpus.json' with { type: 'json' }
import patterns from '../server/patterns.json' with { type: 'json' }
import classifier from '../vite-classifier.js'

test('La compilación estática conserva la clasificación y el ritmo sin distribuir ejemplos', async () => {
  const [{ output }] = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [classifier],
    build: {
      lib: { entry: 'server/train.js', formats: ['es'] },
      sourcemap: true,
      write: false,
    },
  })
  const bundle = output.find((entry) => entry.type === 'chunk')
  const contents = output.map((entry) => entry.code ?? entry.source).join('\n')
  for (const text of [...corpus.map((x) => x.idea), ...patterns.map((x) => x.development)])
    assert(!contents.includes(text))
  const built = await import(
    'data:text/javascript;base64,' + Buffer.from(bundle.code).toString('base64')
  )
  const local = train()
  const predict = built.train()
  const stats = trainStatistics()
  assert.equal(local(corpus[0].idea).sample, corpus[0].lines.join(' '))
  for (const ex of [...corpus, ...patterns]) {
    const idea = ex.idea || ex.keywords
    const { name, openingRatio } = local(idea)
    const { technique } = stats.find((x) => x.name === name)
    assert.deepEqual(predict(idea), { name, openingRatio, technique, sample: '' })
  }
})

test('La web estática rechaza imports directos del conjunto de entrenamiento', () => {
  for (const file of ['corpus.json', 'patterns.json?raw']) {
    assert.throws(() => classifier.load('/server/' + file), /no se distribuyen/)
  }
})
