import { research } from './research.js'
import { verifyDemonstration, needsEvidenceCheck } from './evidence.js'
import { train } from './train.js'
import { choices, actions, maxIdea, maxScript } from '../shared.js'

import { timeline, keys, constraints, modeFor, durationFor, voiceDirections } from './retention.js'
import { voiceSchema, complete, completedValues } from './model.js'
import { directionPlan, directionResult } from './direction.js'

const classify = train()
export function valid(p) {
  if (!p || typeof p.idea !== 'string' || !p.idea.trim() || p.idea.length > maxIdea) return false
  if (
    p.beats !== undefined &&
    (!Array.isArray(p.beats) ||
      p.beats.length !== 6 ||
      p.beats.some((b) => !b || typeof b.text !== 'string' || b.text.length > 1500))
  )
    return false
  if (p.mode !== undefined && !['voice', 'technical', 'silent'].includes(p.mode)) return false
  if (p.script !== undefined && (typeof p.script !== 'string' || p.script.length > maxScript))
    return false
  if (
    !Object.entries(choices).every(
      ([name, options]) =>
        p[name] === undefined ||
        p[name] === '' ||
        options.includes(p[name]) ||
        (name === 'duration' && typeof p[name] === 'string' && /^(?:[1-8]\d|90) s$/.test(p[name])),
    )
  )
    return false
  if (
    p.action !== undefined &&
    p.action !== '' &&
    !(typeof p.action === 'string' && Object.hasOwn(actions, p.action))
  )
    return false
  return (
    !p.action ||
    (typeof p.script === 'string' && p.script.trim().length > 0 && p.script.length <= maxScript)
  )
}
export function clean(text) {
  return text
    .replace(
      /^[ \t]*(?:\*+|#+)?(?:guion|locución|supergancho|gancho|pregunta y demostración|giro y solución|recompensa final|inicio|desarrollo|cierre|cta|hook|voz en off)\s*:\s*/gim,
      '',
    )
    .replace(/\*\*|__/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
export function verifyFigures(text, source) {
  const percent = /\d+(?:[.,]\d+)?\s*(?:%|por ciento)/gi
  const normalize = (s) =>
    s
      .toLowerCase()
      .replace(/por ciento/g, '%')
      .replace(/\s/g, '')
      .replace(',', '.')
  const allowed = new Set((source.match(percent) || []).map(normalize))
  return (text.match(percent) || []).every((x) => allowed.has(normalize(x)))
}

const instructions = {
  engagement:
    'Refuerza la interacción con una pista que invite a anticipar el resultado. Conserva el tema, los datos y la resolución. Respeta el cierre pedido.',
  hook: 'Cambia el gancho y el supergancho. Que la pista nueva conecte con el desarrollo original.',
  shorter: 'Acorta las frases, mantén ambas pistas y conserva la respuesta completa.',
  redo: 'Cambia el ángulo y la demostración. Conserva el tema y las condiciones.',
}

const count = (text) => text.trim().split(/\s+/).length
const spoken = (beats) =>
  beats
    .map((b) => b.text)
    .join(' ')
    .trim()
export function plan(p, context = '') {
  const { idea, action, format, tone, script } = p
  const mode = action && p.mode ? p.mode : modeFor(idea)
  const { technique, sample, name } = classify(idea)
  const demo =
    /\b(c[oó]mo|tutorial|demostraci[oó]n|ejemplo|pasos|consejos|trucos|comparar|prueba)\b/i.test(
      idea,
    )
  const seconds = durationFor({ ...p, mode }, demo)
  const beats = timeline(seconds)
  const target = Math.round(seconds * 2.4)
  const { direction, closing, noCTA, brandOnly } = constraints(idea, mode)
  const previous = p.beats
    ?.map((b) => b.text.trim())
    .join(' ')
    .trim()
  const source = previous || script || ''
  const hook = action === 'hook' && !!previous
  const list = idea.match(
    /\b(\d{1,2}|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(consejos|formas|pasos|puntos|tips|claves|trucos|errores|razones|secretos|ideas|lugares|cosas|maneras|datos)\b/i,
  )
  const brief = [
    'Tema: ' + idea.trim(),
    'Formato: ' + (format || 'video para redes') + '. Tono: ' + (tone || 'natural') + '.',
    context,
    direction,
    action ? instructions[action] : '',
    list ? 'Enumera exactamente ' + list[0] + '. Da un ejemplo aplicable por cada uno.' : '',
  ]
    .filter(Boolean)
    .join('\n')
  const system =
    'Eres guionista de videos. Motion Retention v1.1. Define en "meta" qué sabrá hacer la audiencia al final. Usa frases orales muy breves, sin rótulos, saludos ni acotaciones. Abre una pregunta y resuélvela antes del cierre. Si faltan datos enseña cómo comprobarlos, sin inventar resultados, cifras, pruebas ni testimonios. Prohibido "espera al final".'
  const user = [
    voiceDirections({ beats, closing, hook }),
    !action && sample && !list ? 'Ejemplo de ritmo, sin copiar: ' + sample : '',
    !sample &&
    !list &&
    !action &&
    !direction.includes('Ejemplo:') &&
    ['compare', 'story', 'intrigue'].includes(name)
      ? 'Si encaja: ' + technique
      : '',
    action ? 'Original: ' + source.slice(0, 2800) : '',
    brief,
    hook
      ? 'Solo las dos frases iniciales.'
      : 'Máximo ' +
        target +
        ' palabras en total para ' +
        seconds +
        ' segundos. Una frase breve por campo.',
  ]
    .filter(Boolean)
    .join('\n')
  const requestedKeys = hook ? keys.slice(0, 2) : keys
  return {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    schema: voiceSchema(['meta', ...requestedKeys]),
    requestedKeys,
    temperature: action === 'redo' ? 0.78 : 0.55,
    maxTokens: hook ? 180 : Math.min(830, 200 + target * 3),
    seconds,
    reviewDemo: needsEvidenceCheck(idea),
    target,
    beats,
    mode,
    idea,
    brief,
    closing,
    hook,
    brandOnly,
    noCTA,
  }
}

// Never include planning notes, editorial labels or timecodes in the voice track.
function line(text) {
  return clean(text)
    .replace(/^[“"]([\s\S]*)[”"]$/, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function finishLine(text) {
  return text && !/[.,!?…;:»"”]$/.test(text) ? text + '.' : text
}

export function buildVoice(job, p, parsed) {
  const draft = job.beats.map((beat, i) => ({
    ...beat,
    text: job.hook && i >= 2 ? p.beats[i].text : finishLine(line(parsed[keys[i]])),
  }))
  const beats = verifyDemonstration(draft, job, p)
  const literal = job.idea.match(
    /(?:cta|cierre|cerr[aá] con|termina con)\s*(?:literal)?\s*[:=]?\s*[«“"]([^»”"\n]{1,200})[»”"]/i,
  )
  if (literal && !job.hook && !job.noCTA) beats[5].text = literal[1]
  return { beats, script: spoken(beats) }
}

export function review({ beats, script }, job, p) {
  if (beats.some((b) => !b.text)) return 'Escribe texto hablado en todos los campos.'
  if (!verifyFigures(script, p.idea + ' ' + (p.script || '')))
    return 'Elimina todos los porcentajes.'
  const compact = (t) => t.toLowerCase().replace(/[^\p{L}\d]/gu, '')
  if (
    compact(beats[0].text) === compact(beats[1].text) ||
    /esper[aá] (?:hasta )?(?:el |al )?final/i.test(script)
  ) {
    return 'Cambia el supergancho por una prueba nueva y concreta.'
  }
  if (job.hook) return ''
  if (
    !job.noCTA &&
    !job.brandOnly &&
    /\b(?:guarda|guardá|comenta|comentá|comparte|compartí|suscríbete|sígueme|seguime)(?!\p{L})/iu.test(
      beats[4].text,
    )
  )
    return 'Resuelve la pregunta en recompensa, sin pedir nada. Deja la invitación para cierre.'
  if (
    (job.noCTA || job.brandOnly) &&
    /\b(comenta|comentá|s[ií]gueme|seguime|guarda|guardá|comparte|compartí|suscr[ií]bete|escribinos|dale like|escr[ií]benos)(?!\p{L})/iu.test(
      beats[5].text,
    )
  )
    return 'Quita la llamada a la acción. El cierre debe ser una imagen o frase de marca.'
  if (p.action === 'shorter' && count(script) >= count(p.beats ? spoken(p.beats) : p.script))
    return 'Acorta más cada frase para reducir la duración.'
  if (count(script) > job.target * 1.5)
    return 'Reduce la extensión a ' + job.target + ' palabras, conservando seis frases breves.'
  return ''
}

async function writeVoice(job, p, signal, update) {
  let reason = ''
  for (let pass = 0; pass < 2; pass++) {
    const messages = job.messages.map((m) => ({ ...m }))
    if (reason) messages[1].content += '\nImportante: ' + reason
    let delivered = 0
    const parsed = await complete({ ...job, messages }, signal, (buffer) => {
      const values = completedValues(buffer, job.requestedKeys)
      if (values.length <= delivered) return
      delivered = values.length
      const partial = values.map(line).join(' ')
      if (!job.reviewDemo && verifyFigures(partial, p.idea + ' ' + (p.script || '')))
        update({ partial })
    })
    const voice = buildVoice(job, p, parsed)
    reason = review(voice, job, p)
    if (!reason || (pass === 1 && reason.startsWith('Reduce la extensión'))) return voice
    update({ partial: 'Revisando el guion…' })
  }
  throw Error(reason)
}

export function directionRequest(job, p) {
  const { schema, prompt } = directionPlan(job)
  const original = p.action && job.mode === 'silent' ? (p.script || '').slice(0, 2400) : ''
  const messages = [
    {
      role: 'system',
      content:
        'Dirige un video original según Motion Retention v1.1. Escribe en español. Usa una demostración y evita promesas no verificadas. Sin datos ni testimonios inventados.',
    },
    {
      role: 'user',
      content: [
        prompt,
        original && 'Versión anterior: ' + original,
        job.brief,
        'Cierre: ' + job.closing,
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ]
  return { messages, schema, maxTokens: 1150 }
}

export async function generate(p, signal, update) {
  update({ status: 'research' })
  const { info, context } = await research(p.idea, signal)
  signal.throwIfAborted()
  update({ status: 'writing' })
  const job = plan(p, context)
  const { mode, seconds } = job
  let result
  if (mode !== 'silent') {
    result = await writeVoice(job, p, signal, update)
    job.beats = result.beats
  }
  if (mode !== 'voice') {
    const request = directionRequest(job, p)
    update({ partial: 'Preparando los seis planos…' })
    let scenes = 0
    const parsed = await complete(request, signal, (buffer) => {
      const shots = completedValues(buffer, ['shot'])
      if (shots.length > scenes) {
        scenes = shots.length
        update({ partial: shots.map((s, i) => job.beats[i].name + ' · ' + s).join('\n\n') })
      }
    })
    result = directionResult(job, parsed)
  }
  if (
    result.script.length > maxScript ||
    !result.script.trim() ||
    !verifyFigures(result.script, p.idea + ' ' + (p.script || ''))
  )
    throw Error('Invalid generation')
  return { ...result, mode, duration: seconds + ' s', research: info }
}
