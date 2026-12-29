import { maxScript } from '../shared.js'

const summary = ['concept', 'audience', 'goal', 'variant']
const fields = ['screen', 'shot', 'movement', 'transition', 'sound']

function record(properties) {
  return {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  }
}
function strings(keys) {
  return record(
    Object.fromEntries(
      keys.map((key) => [
        key,
        key === 'screen' ? { type: 'string' } : { type: 'string', minLength: 1 },
      ]),
    ),
  )
}

const schema = record({
  brief: strings(summary),
  rows: { type: 'array', minItems: 6, maxItems: 6, items: strings(fields) },
})

function time(s) {
  return Number(s.toFixed(2)).toString().replace('.', ',')
}
function range({ start, end }) {
  return time(start) + '–' + time(end) + ' s'
}

export function directionPlan({ mode, seconds, beats }) {
  const visual = mode === 'silent'
  const guide = visual
    ? 'Historia SIN VOZ. 1. Promete un resultado en plena acción. 2. Supergancho: revela una pista inesperada. 3. Abre una pregunta visual y prueba una opción. 4. Muestra el giro y la solución. 5. Resuelve la pregunta retomando el gesto inicial. 6. Sostén el cierre.'
    : 'Ilustra cada frase de la voz en el mismo orden. Muestra lo prometido al abrir, una prueba nueva en el segundo plano y el resultado antes del cierre.'
  const timeline = beats.map((b) => range(b) + ' ' + (visual ? b.name : b.text)).join('\n')
  const prompt = [
    'Dirección audiovisual, ' + time(seconds) + ' s. ' + guide,
    'JSON. brief: concepto, público, objetivo y variant (un plano alternativo solo para el supergancho).',
    'rows: seis escenas comprensibles sin audio. Máximo 7 palabras por campo.',
    'screen: titular literal o cadena vacía. shot: encuadre y acción concreta. movement: gesto o cámara. transition: enlace al siguiente plano. sound: efecto sincronizado o silencio. Sin voces añadidas.',
    timeline,
  ].join('\n')
  return { prompt, schema }
}

function selectFields(row, keys) {
  return Object.fromEntries(
    keys.map((key) => {
      if (typeof row?.[key] !== 'string') throw Error('Invalid direction field: ' + key)
      const value = row[key].trim().replace(/\s+/g, ' ')
      if (!value && (key === 'shot' || keys === summary))
        throw Error('Empty direction field: ' + key)
      return [key, value]
    }),
  )
}

export function directionResult({ mode, idea, seconds, beats }, parsed) {
  if (!Array.isArray(parsed?.rows) || parsed.rows.length !== 6 || beats.length !== 6)
    throw Error('Incomplete direction')
  const visual = mode === 'silent'
  const brief = {
    ...selectFields(parsed.brief, summary),
    metric:
      'Compara la caída de retención entre ' +
      time(seconds * 0.1) +
      ' y ' +
      time(seconds * 0.2) +
      ' s en ambas versiones, en puntos porcentuales.',
  }
  const noText = /\bsin (?:ning[uú]n )?(?:textos?|r[oó]tulos?)(?: en pantalla)?\b/i.test(idea)
  const scenes = beats.map((beat, i) => {
    const row = selectFields(parsed.rows[i], fields)
    if (noText) row.screen = ''
    return { ...beat, ...row }
  })
  const script = [
    (visual ? 'Guion sin voz' : 'Guion técnico') + ' · ' + time(seconds) + ' s estimados',
    'Concepto · ' + brief.concept,
    'Público · ' + brief.audience,
    'Objetivo · ' + brief.goal,
    ...scenes.map((scene) =>
      [
        '\n' + range(scene) + ' · ' + scene.name,
        !visual && scene.text && 'Voz · ' + scene.text,
        'Pantalla · ' + (scene.screen || 'Sin texto'),
        'Plano · ' + scene.shot,
        'Movimiento · ' + (scene.movement || 'Plano fijo'),
        'Transición · ' + (scene.transition || 'Corte'),
        'Sonido · ' + (scene.sound || 'Silencio'),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    '\nPrueba B · Cambia solo el plano del supergancho (' + range(beats[1]) + ').',
    brief.variant,
    'Métrica · ' + brief.metric,
  ].join('\n')
  if (script.length > maxScript) throw Error('Direction too long')
  return { script, brief, beats: scenes }
}
