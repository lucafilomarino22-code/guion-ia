export async function callCloud(data, signal) {
  const response = await fetch('/api/guion', {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.any([signal || new AbortController().signal, AbortSignal.timeout(22000)]),
  })
  if (!response.ok) throw Error('Gemini no disponible')
  return response.json()
}
export function preference(format) {
  let votes = [0, 0, 0]
  try {
    votes = JSON.parse(localStorage.getItem('hooks-' + format)) || votes
  } catch {}
  const personal = votes.some((n) => n !== 0)
  const top = Math.max(...votes)
  const options = [0, 1, 2].filter((i) => votes[i] === top)
  return { votes, personal, variant: options[Math.floor(Math.random() * options.length)] }
}
export function vote(result, liked) {
  const { votes } = preference(result.format)
  votes[result.variant] += liked ? 1 : -1
  try {
    localStorage.setItem('hooks-' + result.format, JSON.stringify(votes))
  } catch {}
  if (result.community && result.ticket)
    void callCloud({
      liked,
      ticket: result.ticket,
      variant: result.variant,
      format: result.format,
    }).catch(() => {})
}
