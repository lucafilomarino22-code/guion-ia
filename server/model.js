// Restrict the local model to named fields. Never send raw JSON or the
// planning field to the browser during streaming.
export async function complete(
  { messages, schema, maxTokens, temperature = 0.56 },
  signal,
  progress,
) {
  const response = await fetch('http://127.0.0.1:8787/v1/chat/completions', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'guion',
      messages,
      stream: true,
      temperature,
      top_p: 0.9,
      top_k: 28,
      repeat_penalty: 1.06,
      // These Qwen3 token IDs stand for %, space-%, space-%-period and space-%-quote.
      logit_bias: messages.some((m) => /%|por ciento/i.test(m.content))
        ? {}
        : { 4: -100, 1018: -100, 18524: -100, 68868: -100 },
      max_tokens: maxTokens,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'guion', strict: true, schema },
      },
    }),
  })
  if (!response.ok) throw Error('Model status ' + response.status)
  let content = '',
    pending = '',
    finish = ''
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    pending += part
    const lines = pending.split('\n')
    pending = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data:') || line.includes('[DONE]')) continue
      const item = JSON.parse(line.slice(5)).choices?.[0]
      if (item?.finish_reason) finish = item.finish_reason
      if (item?.delta?.content) {
        content += item.delta.content
        progress?.(content)
      }
    }
  }
  if (finish !== 'stop') throw Error('Incomplete generation')
  return JSON.parse(content)
}

export function voiceSchema(keys) {
  return {
    type: 'object',
    properties: Object.fromEntries(keys.map((key) => [key, { type: 'string', minLength: 1 }])),
    required: keys,
    additionalProperties: false,
  }
}

export function completedValues(buffer, keys) {
  const values = []
  for (const [, key, value] of buffer.matchAll(/"([a-z_]+)"\s*:\s*("(?:[^"\\]|\\.)*")/g)) {
    if (keys.includes(key)) values.push(JSON.parse(value))
  }
  return values
}
