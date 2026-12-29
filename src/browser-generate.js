import { callCloud, preference } from './gemini.js'
import { buildVoice, directionRequest, plan, review, verifyFigures } from '../server/generator.js'
import { directionResult } from '../server/direction.js'
import { research, queryFor } from '../server/research.js'
import { modeFor } from '../server/retention.js'
import { maxScript } from '../shared.js'
import { deviceComplete, modelAvailable } from './device-model.js'
import { hasWebModel, webComplete } from './web-model.js'
import { localVoice } from './light-writer.js'
import { localDirection } from './light-direction.js'

// Only public, read-only research providers are allowed. Never forward headers,
// the script, or an arbitrary destination to a third party.
const cache = new Map()
function browserFetch(url, { signal }) {
  const opts = { signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' }
  if (url.origin === 'https://es.wikipedia.org') {
    url.searchParams.set('origin', '*')
    return fetch(url, opts)
  }
  if (url.origin === 'https://suggestqueries.google.com') {
    return fetch('/_suggestions/' + encodeURIComponent(url.searchParams.get('q')), opts)
  }
  throw Error('Proveedor de investigación no habilitado.')
}
async function lookup(idea, signal) {
  const key = queryFor(idea)
  const item = cache.get(key)
  if (key && item?.expires > Date.now()) return item.value
  const value = await research(idea, signal, { config: {}, fetchFn: browserFetch, timeout: 4000 })
  if (key) {
    if (cache.size >= 12) cache.delete(cache.keys().next().value)
    cache.set(key, { value, expires: Date.now() + 600000 })
  }
  return value
}
async function write(p, { context, facts }, complete, signal, update) {
  const job = plan(p, context)
  let result
  if (job.mode !== 'silent') {
    const parsed = complete ? await complete(job, signal) : localVoice(job, p, facts)
    signal.throwIfAborted()
    result = buildVoice(job, p, parsed)
    if (complete) {
      const reason = review(result, job, p)
      if (reason) throw Error(reason)
    }
    job.beats = result.beats
  }
  if (job.mode !== 'voice') {
    update({ partial: 'Preparando los seis planos…' })
    const parsed = complete
      ? await complete(directionRequest(job, p), signal)
      : localDirection(job, p, facts)
    signal.throwIfAborted()
    result = directionResult(job, parsed)
  }
  if (
    !result.script.trim() ||
    result.script.length > maxScript ||
    !verifyFigures(result.script, p.idea + ' ' + (p.script || ''))
  ) {
    throw Error('No se pudo validar el texto. Prueba con una idea más concreta.')
  }
  return { ...result, mode: job.mode, duration: job.seconds + ' s' }
}

const searches = new Map()
async function grounded(key, signal) {
  const cached = searches.get(key)
  if (cached?.expires > Date.now()) return cached.data
  const data = await callCloud({ search: true, idea: key }, signal).catch(() => null)
  signal.throwIfAborted()
  if (searches.size >= 12) searches.delete(searches.keys().next().value)
  searches.set(key, { expires: Date.now() + 600000, data })
  return data
}
export async function generateOnDevice(p, signal, update) {
  signal.throwIfAborted()
  const query = queryFor(p.idea)
  const cloud = p.cloud && !!query && !hasWebModel() && (p.mode || modeFor(p.idea)) !== 'silent'
  const [data, search] = await Promise.all([
    lookup(p.idea, signal),
    cloud ? grounded(query, signal) : null,
  ])
  signal.throwIfAborted()
  update({ status: 'writing' })
  if (cloud) {
    try {
      const context = [
        search?.text
          ? data.context.replace(/No se confirmó información reciente[^\n]+/, '')
          : data.context,
        search?.text && 'Referencias de búsqueda de Google: ' + JSON.stringify(search.text),
      ]
        .filter(Boolean)
        .join('\n')
      const { variant, personal } = preference(p.format)
      let response
      const complete = async (job) => {
        response = await callCloud(
          {
            idea: p.idea,
            format: p.format,
            tone: p.tone,
            action: p.action,
            seconds: job.seconds,
            original: p.script,
            context,
            personal,
            variant,
          },
          signal,
        )
        return response.voice
      }
      const job = plan(p, context)
      if (job.mode !== 'silent') {
        const voice = buildVoice(job, p, await complete(job))
        if (review(voice, job, p)) throw Error('Formato')
        job.beats = voice.beats
        const result =
          job.mode === 'technical'
            ? directionResult(job, localDirection(job, p, data.facts))
            : voice
        return {
          ...result,
          duration: job.seconds + ' s',
          mode: job.mode,
          engine: 'Gemini Flash Lite',
          variant: response.variant,
          community: response.community,
          ticket: response.ticket,
          research: search?.sources?.length
            ? {
                ...data.info,
                google: true,
                webConfigured: true,
                sources: [...search.sources, ...data.info.sources],
                googleSuggestions: search.suggestions,
              }
            : { ...data.info, webConfigured: true },
        }
      }
    } catch {
      signal.throwIfAborted()
    }
  }
  const model = hasWebModel()
    ? webComplete
    : (await modelAvailable()) === 'available'
      ? deviceComplete
      : null
  signal.throwIfAborted()
  if (model) {
    try {
      const result = await write(p, data, model, signal, update)
      return {
        ...result,
        research: data.info,
        engine: model === deviceComplete ? 'IA del dispositivo' : 'Qwen3 4B',
      }
    } catch {
      signal.throwIfAborted()
      // An unsupported schema or unverified claim falls back to a local draft.
    }
  }
  const result = await write(p, data, null, signal, update)
  return { ...result, research: data.info, engine: 'Modo ligero', fallback: !!model || cloud }
}
