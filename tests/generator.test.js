import test from 'node:test'
import assert from 'node:assert/strict'
import { train } from '../server/train.js'
import { buildVoice, plan, valid, clean, verifyFigures, review } from '../server/generator.js'
import examples from '../server/corpus.json' with { type: 'json' }
import patterns from '../server/patterns.json' with { type: 'json' }
test('La API rechaza parámetros desconocidos de los selectores, entradas vacías y mejoras sin texto', () => {
  for (const value of [
    null,
    {},
    { idea: ' ' },
    { idea: 'x'.repeat(1601) },
    { idea: 'hola', format: ['Reel'] },
    { idea: 'ok', duration: '1' },
    { idea: 'ok', action: 'constructor' },
    { idea: 'hola', action: 'shorter' },
  ])
    assert.equal(valid(value), false)
  assert.equal(valid({ idea: 'demo', format: 'Reel', duration: '45 s', tone: 'Natural' }), true)
})
test('La estructura cambia en función de la idea', () => {
  const predict = train()
  assert.equal(predict('historia de un cambio personal').name, 'story')
  assert.equal(predict('comparar precio y calidad').name, 'compare')
  assert.equal(predict('experimento científico con hielo').name, 'demo')
  for (const ex of [...examples, ...patterns]) {
    const prediction = predict(ex.keywords)
    assert.ok(prediction.technique)
    assert.ok(prediction.openingRatio > 0.1 && prediction.openingRatio < 0.3)
  }
})
test('La mejora de gancho conserva el desarrollo', () => {
  const original = { beats: timeline(30).map((b, i) => ({ ...b, text: 'Frase ' + i + '.' })) }
  const p = plan({
    ...original,
    idea: 'Cómo mejorar el café',
    script: original.beats.map((b) => b.text).join(' '),
    action: 'hook',
    tone: 'Divertido',
    format: 'TikTok',
    duration: '30 s',
  })
  const output = buildVoice(p, original, { gancho: 'Nuevo.', supergancho: 'Una prueba.' })
  assert.equal(output.script, 'Nuevo. Una prueba. Frase 2. Frase 3. Frase 4. Frase 5.')
  assert.deepEqual(p.requestedKeys, ['gancho', 'supergancho'])
  assert.match(p.messages.at(-1).content, /TikTok.*Divertido/)
})
test('La duración y la edición son coherentes', () => {
  assert.equal(plan({ idea: 'Un video de 60 segundos' }).seconds, 60)
  assert.equal(plan({ idea: 'Un video de 60 segundos', duration: '15 s' }).seconds, 15)
  assert.ok(
    plan({ idea: 'Test', script: 'Una frase aquí. '.repeat(20), action: 'shorter' }).target < 45,
  )
  assert.equal(clean('**Gancho:** Hola.\n\n\nCierre: Adiós.'), 'Hola.\n\nAdiós.')
})

import { timeline, modeFor, keys } from '../server/retention.js'
import { completedValues } from '../server/model.js'
test('Evita publicar porcentajes numéricos no incluidos en el material', () => {
  assert.ok(!verifyFigures('Un 60% más de ventas', 'Quiero vender más'))
  assert.ok(verifyFigures('Es el 20 por ciento.', 'Aumentó un 20%'))
  assert.ok(!verifyFigures('Aumentó un 30%', 'Subió un 130%'))
})
test('Respeta los pedidos numerados sin mezclar ejemplos cercanos', () => {
  const brief = plan({ idea: 'Tres consejos para grabar mejores videos con el celular' })
  assert.match(brief.messages[1].content, /exactamente Tres consejos/)
  assert.doesNotMatch(brief.messages[1].content, /sombra debajo de mis ojos/)
})

test('Motion Retention v1.1 conserva los seis momentos del ZIP y su proporción temporal', () => {
  assert.deepEqual(
    timeline(30).map((b) => b.name),
    [
      'Gancho',
      'Supergancho',
      'Pregunta y demostración',
      'Giro y solución',
      'Recompensa final',
      'Cierre',
    ],
  )
  assert.deepEqual(
    timeline(30).map((b) => b.end),
    [3, 6, 14, 22, 27, 30],
  )
  for (let s = 10; s <= 90; s++) {
    const beats = timeline(s)
    assert.equal(beats[0].start, 0)
    assert.equal(beats[1].start, s / 10)
    assert.equal(beats[1].end, s / 5)
    assert.equal(beats.at(-1).end, s)
    assert.ok(beats.slice(1).every((b, i) => b.start === beats[i].end))
    assert.ok(valid({ idea: 'Tema', duration: s + ' s' }))
  }
})
test('Selecciona voz, técnico y visual con las restricciones de cada pieza', () => {
  assert.equal(modeFor('Guion técnico sin voz para Instagram'), 'silent')
  assert.equal(modeFor('Reel completo'), 'technical')
  assert.equal(modeFor('Solo locución para ElevenLabs'), 'voice')
  assert.equal(plan({ idea: 'Un relato' }).seconds, 20)
  assert.equal(plan({ idea: 'Cómo preparar café' }).seconds, 30)
  assert.equal(plan({ idea: 'Idea de 40s' }).seconds, 40)
  assert.match(
    plan({ idea: 'Reel para Argentina sin CTA', action: 'engagement', script: 'Guion anterior.' })
      .closing,
    /sin pedir/,
  )
  assert.match(plan({ idea: 'Un reel argentino' }).brief, /voseo/)
  assert.match(plan({ idea: 'Solo la marca' }).closing, /solo de marca/)
})
test('El texto de producción queda fuera de la locución y de la transmisión parcial', () => {
  const idea = 'Una historia breve'
  const parsed = {
    meta: 'Nota privada',
    ...Object.fromEntries(keys.map((k) => [k, 'Frase de ' + k + '.'])),
  }
  const job = plan({ idea })
  assert.deepEqual(job.schema.required, ['meta', ...keys])
  const result = buildVoice(job, { idea }, parsed)
  assert.doesNotMatch(result.script, /Nota privada|Gancho:|\n/)
  assert.equal(result.script, completedValues(JSON.stringify(parsed), keys).join(' '))
  assert.deepEqual(completedValues('{"meta":"oculto","gancho":"Uno.","supergancho":"trun', keys), [
    'Uno.',
  ])
  assert.equal(review(result, job, { idea }), '')
  result.beats[1].text = result.beats[0].text
  assert.match(review(result, job, { idea }), /supergancho/)
})

test('En pruebas sin resultados enseña a comprobarlos y conserva el cierre literal', () => {
  const idea = 'Argentina. Comparar moliendas de café a ciegas. CTA literal «Guardá la prueba.»'
  const initial = Object.fromEntries(keys.map((k) => [k, 'La molienda fina es la mejor.']))
  const { beats, script } = buildVoice(
    plan({ idea, duration: '30 s' }),
    { idea },
    { ...initial, gancho: 'Dos tazas.', supergancho: 'Solo cambia la molienda.', cierre: 'Fin.' },
  )
  assert.doesNotMatch(script, /es la mejor/)
  assert.match(beats[3].text, /a ciegas/)
  assert.equal(beats[5].text, 'Guardá la prueba.')
})

test('La apertura de una prueba a ciegas no adelanta atributos sensoriales no comprobados', () => {
  const idea = 'Argentina. Comparar dos moliendas de café a ciegas.'
  const initial = Object.fromEntries(keys.map((k) => [k, 'Ejemplo.']))
  const { beats } = buildVoice(
    plan({ idea }),
    { idea },
    { ...initial, supergancho: 'La molienda fina da más aroma, menos cuerpo.' },
  )
  assert.doesNotMatch(beats[1].text, /aroma|cuerpo/)
  assert.match(beats[1].text, /molienda/)
})
