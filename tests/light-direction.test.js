import test from 'node:test'
import assert from 'node:assert/strict'
import { localDirection } from '../src/light-direction.js'
import { timeline } from '../server/retention.js'
import { directionResult } from '../server/direction.js'

function render(idea, mode='silent', facts=[]) {
  const beats = timeline(15)
  if (mode === 'technical') beats.forEach((b,i) => b.text = 'Texto original ' + i)
  const job = {idea,mode,seconds:15,beats}
  return directionResult(job,localDirection(job, {idea}, facts))
}

test('Modo local sin voz con la sombra, la pregunta y el regreso al primer gesto', () => {
  const result = render('Una bailarina y su sombra sin voz con cierre «Una misma luz»')
  assert.equal(result.beats.length,6)
  assert.match(result.beats[1].shot,/sombra/)
  assert.match(result.beats[2].shot,/quién sigue a quién/i)
  assert.match(result.beats[4].shot,/mismo tiempo/)
  assert.equal(result.beats[5].screen,'Una misma luz')
  assert.doesNotMatch(result.script,/Voz ·/)
})
test('El respaldo técnico conserva la locución original y respeta el cierre de marca', () => {
  const {beats} = render('Guion técnico sobre fotosíntesis con cierre de marca','technical')
  assert.equal(beats[3].text,'Texto original 3')
  assert.equal(beats[5].screen,'')
  assert.match(beats[5].shot,/Logo/)
})
test('La historia local incluye la pregunta y los hechos disponibles', () => {
  const result = render('Video sin voz sobre el hielo. ¿Por qué flota?', 'silent', ['El hielo es menos denso que el agua.'])
  assert.match(result.script,/¿Por qué flota\?/)
  assert.match(result.script,/menos denso/)
})
test('La cata no inventa el resultado ni exige sonido o texto', () => {
  const result = render('Cata a ciegas de café con distinta molienda, sin texto, sin sonido')
  assert.ok(result.beats.every(b => !b.screen && b.sound === 'Silencio'))
  assert.match(result.beats[4].shot,/revelar la etiqueta/)
})
