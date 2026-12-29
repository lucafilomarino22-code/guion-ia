import test from 'node:test'
import assert from 'node:assert/strict'
import { directionPlan, directionResult } from '../server/direction.js'

const stages = ['Gancho', 'Supergancho', 'Pregunta y prueba', 'Giro', 'Recompensa', 'Cierre']
const timing = [0, 1.5, 3, 7, 11, 13.5, 15]
const plan = {
  mode: 'technical',
  idea: 'Una bailarina que intenta alcanzar su sombra',
  seconds: 15,
  beats: stages.map((name, i) => ({
    name,
    start: timing[i],
    end: timing[i + 1],
    text: 'Locución ' + (i + 1),
  })),
}
const generated = {
  brief: {
    concept: 'Una sombra con iniciativa',
    audience: 'Bailarines',
    goal: 'Descubrir quién sigue a quién',
    variant: 'Mostrar los dedos de la sombra',
  },
  rows: stages.map((_, i) => ({
    screen: i === 5 ? 'El alma baila' : '',
    shot: 'Plano general ' + (i + 1),
    movement: 'Giro',
    transition: 'Fundido',
    sound: 'Silencio',
    text: 'No debe sustituir la locución',
  })),
}

test('El esquema de dirección pide seis planos sin volver a generar la voz', () => {
  const { prompt, schema } = directionPlan(plan)
  const { rows, brief } = schema.properties
  assert.deepEqual(brief.required, ['concept', 'audience', 'goal', 'variant'])
  assert.equal(rows.minItems, 6)
  assert.equal(rows.maxItems, 6)
  assert.deepEqual(rows.items.required, ['screen', 'shot', 'movement', 'transition', 'sound'])
  for (const beat of plan.beats) assert.ok(prompt.includes(beat.text))
  assert.ok(!prompt.includes(plan.idea))
})

test('El guion técnico conserva cada intervalo y cada frase original al copiar', () => {
  const { script, brief, beats } = directionResult(plan, generated)
  assert.ok(script.length <= 8000)
  assert.match(brief.metric, /1,5 y 3 s/)
  assert.match(script, /Prueba B.*1,5–3 s/)
  for (let i = 0; i < beats.length; i++) {
    const b = plan.beats[i]
    assert.deepEqual(beats[i], { ...generated.rows[i], ...b })
    assert.ok(script.includes(b.text))
    assert.ok(script.includes(beats[i].shot))
  }
  assert.doesNotMatch(script, /No debe sustituir/)
})

test('Sin voz se guía por acciones y permite planos sin texto', () => {
  const silent = { ...plan, mode: 'silent', beats: plan.beats.map((b) => ({ ...b, text: '' })) }
  const { prompt } = directionPlan(silent)
  assert.match(prompt, /Supergancho.*pregunta visual.*prueba.*solución.*Resuelve.*cierre/)
  const { script, beats } = directionResult(silent, generated)
  assert.ok(beats.every((b) => b.text === ''))
  assert.doesNotMatch(script, /Voz ·/)
  assert.match(script, /Pantalla · Sin texto/)
  assert.match(script, /Pantalla · El alma baila/)
})

test('Se rechazan planes incompletos y textos fuera de límite', () => {
  assert.throws(() => directionResult(plan, { ...generated, rows: generated.rows.slice(1) }))
  assert.throws(() =>
    directionResult(plan, {
      ...generated,
      brief: { ...generated.brief, concept: 'x'.repeat(8000) },
    }),
  )
})
