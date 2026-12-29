// Query exactly the capabilities used when opening a session. Asking Chrome for
// a different language at creation time could require an additional download.
const spanish = {
  expectedInputs: [{ type: 'text', languages: ['es'] }],
  expectedOutputs: [{ type: 'text', languages: ['es'] }],
}

export async function modelAvailable() {
  try {
    const model = globalThis.LanguageModel
    if (!model?.availability || !model.create) return 'unavailable'
    const status = await model.availability(spanish)
    return ['available', 'downloadable', 'downloading'].includes(status) ? status : 'unavailable'
  } catch {
    // Unsupported language, permissions policy, or disabled on-device AI.
    return 'unavailable'
  }
}

// Only the schema subset used for narration and shot lists is supported.
function matches(value, schema) {
  switch (schema.type) {
    case 'string':
      return typeof value === 'string' && value.trim().length >= (schema.minLength ?? 0)
    case 'array':
      return (
        Array.isArray(value) &&
        value.length >= (schema.minItems ?? 0) &&
        value.length <= (schema.maxItems ?? Infinity) &&
        value.every((item) => matches(item, schema.items))
      )
    case 'object':
      return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        Object.keys(value).length === Object.keys(schema.properties).length &&
        Object.entries(schema.properties).every(
          ([key, field]) => Object.hasOwn(value, key) && matches(value[key], field),
        )
      )
    default:
      return false
  }
}

export async function deviceComplete({ messages, schema }, signal) {
  signal?.throwIfAborted()
  const availability = await modelAvailable()
  signal?.throwIfAborted()
  if (availability !== 'available') throw Error('El modelo local no está disponible.')

  const session = await globalThis.LanguageModel.create({
    ...spanish,
    initialPrompts: messages.slice(0, -1),
    signal,
  })
  try {
    signal?.throwIfAborted()
    const answer = await session.prompt(messages.at(-1).content, {
      responseConstraint: schema,
      signal,
    })
    signal?.throwIfAborted()
    const result = JSON.parse(answer)
    if (!matches(result, schema))
      throw Error('La respuesta del modelo local tiene un formato inválido.')
    return result
  } finally {
    session.destroy()
  }
}
