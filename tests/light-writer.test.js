import test from 'node:test'
import assert from 'node:assert/strict'
import { localVoice } from '../src/light-writer.js'
import knowledge from '../server/knowledge.json' with { type: 'json' }

const keys = [
  'gancho',
  'supergancho',
  'pregunta_y_prueba',
  'giro_y_solucion',
  'recompensa',
  'cierre',
]
const idea = 'Tres trucos para sacar fotos increíbles con el celular al atardecer'
const count = (x) => Object.values(x).join(' ').split(/\s+/).length

test('La locución local mantiene los seis momentos y usa los hechos suministrados', () => {
  for (const item of knowledge) {
    const result = localVoice({ idea: item.title, seconds: 30 }, {}, [item.fact])
    assert.deepEqual(Object.keys(result), keys)
    assert(Object.values(result).every((text) => text.trim().length))
    assert.notEqual(result.gancho, result.supergancho)
  }
  const sky = knowledge.find((x) => x.terms.includes('cielo azul'))
  const result = localVoice({ idea: 'Por qué el cielo es azul', seconds: 30 }, {}, [sky.fact])
  assert.match(result.pregunta_y_prueba, /muchos colores/)
  assert.match(result.recompensa, /todas partes/)
  const custom = localVoice({ idea: 'El verde de los océanos', seconds: 30 }, {}, [
    'El fitoplancton contiene clorofila. Este pigmento absorbe parte de la luz azul y roja.',
  ])
  assert.match(custom.pregunta_y_prueba, /fitoplancton/)
  assert.match(custom.recompensa, /pigmento/)
})

test('Acortar mantiene los tres consejos y el gancho solo cambia la apertura', () => {
  const first = localVoice({ idea, seconds: 30 })
  const beats = Object.values(first).map((text) => ({ text }))
  const p = { idea, beats, script: Object.values(first).join(' ') }
  const short = localVoice({ idea, seconds: 15 }, { ...p, action: 'shorter' })
  assert(count(short) < count(first))
  assert.match(Object.values(short).join(' '), /Uno, .*Dos, .*Tres,/)
  const hook = localVoice({ idea, seconds: 30, hook: true }, { ...p, action: 'hook' })
  assert.notEqual(hook.gancho, first.gancho)
  assert.deepEqual(Object.values(hook).slice(2), Object.values(first).slice(2))
  for (const action of ['redo', 'engagement']) {
    const result = localVoice({ idea, seconds: 30 }, { ...p, action })
    assert.notEqual(result.gancho, first.gancho)
    assert.notEqual(result.cierre, first.cierre)
  }
})

test('El tema libre, el tono elegido y el cierre literal pasan al borrador', () => {
  const job = { idea: 'Reel sobre reparación de bicicletas. CTA: «Trae tu bici»', seconds: 30 }
  const voice = localVoice(job)
  assert.match(voice.gancho, /bicicletas/)
  assert.equal(voice.cierre, 'Trae tu bici')
  assert.notEqual(voice.supergancho, localVoice(job, { tone: 'Educativo' }).supergancho)
  assert.doesNotMatch(localVoice({ ...job, noCTA: true }).cierre, /Trae tu bici/)
})
