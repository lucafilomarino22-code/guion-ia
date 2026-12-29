// Optional full model. Never preload the runtime or weights on a normal visit.
const runtime = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.82/lib/index.js'
const integrity = 'sha384-2Tjus67Z6N7N+ljqQWnpSEcinnggT4SKOBml1BGnUXSbSGg7q1FgUxJOnIKyn0W4'
let engine
export function hasWebModel() {
  return Boolean(engine)
}
export async function loadWebModel(signal, onProgress) {
  if (engine) return
  if (!navigator.gpu) throw Error('Este navegador no ofrece WebGPU.')
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter || !adapter.features.has('shader-f16'))
    throw Error('La tarjeta gráfica no admite el modelo avanzado. Puedes continuar en modo ligero.')
  const storage = await navigator.storage?.estimate?.()
  if (storage?.quota - storage?.usage < 3e9)
    throw Error('El navegador necesita al menos 3 GB de almacenamiento disponible.')
  signal.throwIfAborted()
  const response = await fetch(runtime, { integrity, signal, credentials: 'omit' })
  if (!response.ok) throw Error('No se pudo descargar el motor.')
  const url = URL.createObjectURL(
    new Blob([await response.arrayBuffer()], { type: 'text/javascript' }),
  )
  let lib
  try {
    lib = await import(/* @vite-ignore */ url)
  } finally {
    URL.revokeObjectURL(url)
  }
  signal.throwIfAborted()
  const next = new lib.MLCEngine({
    initProgressCallback: ({ progress }) => onProgress(Math.round(progress * 100)),
  })
  const abort = () => {
    void next.unload().catch(() => {})
  }
  signal.addEventListener('abort', abort, { once: true })
  try {
    await next.reload('Qwen3-4B-q4f16_1-MLC', { context_window_size: 4096 })
    signal.throwIfAborted()
    engine = next
  } catch (error) {
    abort()
    throw error
  } finally {
    signal.removeEventListener('abort', abort)
  }
}
export async function unloadWebModel() {
  const current = engine
  engine = undefined
  await current?.unload()
}
export async function webComplete(
  { messages, schema, maxTokens = 1100, temperature = 0.56 },
  signal,
) {
  const llm = engine
  const cancel = () => llm.interruptGenerate()
  signal.throwIfAborted()
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const output = await llm.chat.completions.create({
      messages,
      temperature,
      max_tokens: maxTokens,
      extra_body: { enable_thinking: false },
      response_format: { type: 'json_object', schema: JSON.stringify(schema) },
    })
    signal.throwIfAborted()
    return JSON.parse(output.choices[0].message.content.replace(/^<think>[\s\S]*?<\/think>\s*/, ''))
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}
