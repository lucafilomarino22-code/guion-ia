import { readFileSync } from 'node:fs'

// The timing table in the uploaded Motion Retention skill is the source of
// truth for names, directions and relative lengths. Keep it server-side.
const skill = readFileSync(new URL('./motion-retention/SKILL.md', import.meta.url), 'utf8')
export const keys = [
  'gancho',
  'supergancho',
  'pregunta_y_prueba',
  'giro_y_solucion',
  'recompensa',
  'cierre',
]
const rows = Array.from(
  skill.matchAll(/^\| (\d+)–(\d+) s · ([^|]+) \| ([^|]+) \|/gm),
  ([, start, end, name, direction]) => ({
    start: Number(start),
    end: Number(end),
    name,
    direction,
  }),
)
if (
  rows.length !== keys.length ||
  rows[0].start !== 0 ||
  rows.at(-1).end !== 30 ||
  rows.some((row, i) => row.end <= row.start || (i > 0 && row.start !== rows[i - 1].end))
) {
  throw Error('Revisa la tabla de tiempos de Motion Retention v1.1')
}

export function timeline(seconds) {
  const at = (n) => Math.round((n * seconds) / 3) / 10
  return rows.map(({ name, start, end }) => ({ name, start: at(start), end: at(end), text: '' }))
}

export function modeFor(idea) {
  idea = idea.replace(/guión/gi, 'guion')
  if (
    /\b(sin (?:voz|locuci[oó]n|narraci[oó]n|di[aá]logo)|solo im[aá]genes|guion visual|video mudo)\b/i.test(
      idea,
    )
  )
    return 'silent'
  if (
    /\b(solo (?:la )?(?:voz|locuci[oó]n|narraci[oó]n|guion(?! t[eé]cnico))|elevenlabs)\b/i.test(
      idea,
    )
  )
    return 'voice'
  return /\b(guion(?:es)? t[eé]cnic[oa]s?|guion audiovisual|reel completo|storyboard|tabla (?:de|con) (?:tiempos|planos))\b/i.test(
    idea,
  )
    ? 'technical'
    : 'voice'
}

export function durationFor({ idea, duration, action, script, mode }, demo) {
  const specified = /\b([1-9]\d?)\s*(?:s\b|seg(?:undos?)?\b)/i.exec(idea)
  let value =
    parseInt(duration) ||
    Number(specified?.[1]) ||
    (/\b(?:un|1) minuto\b/i.test(idea) ? 60 : demo ? 30 : 20)
  if (action === 'shorter') {
    const spoken = mode === 'voice' ? script.trim().split(/\s+/).length / 2.45 : value
    value = Math.round(Math.min(value, spoken) * 0.67)
  }
  return Math.min(90, Math.max(10, value))
}

export function constraints(idea, mode) {
  const artistic = /\b(danza|bailarina|po[eé]tico|ficci[oó]n|cortometraje|grupo dc)\b/i.test(idea)
  const noCTA =
    /\b(sin (?:un )?(?:cta|llamad[oa] a la acci[oó]n)|no (?:incluyas|agregues|quiero|pongas) (?:un )?(?:cta|llamad[oa] a la acci[oó]n))\b/i.test(
      idea,
    )
  const brandOnly = /(?:solo (?:el |la )?(?:logo|marca)|cierre (?:solo )?de marca)/i.test(idea)
  const local =
    /\b(argentin[oa]s?|voseo|rioplatense|vos|hac[eé]me|escrib[ií]me|arm[aá]me|athanor|chakana|grupo dc)\b/i.test(
      idea,
    )
  const direction = [
    exampleHint(idea),
    local
      ? 'Usa voseo argentino natural.'
      : 'Usa el idioma y registro del público solicitado. Por defecto, español latino.',
    artistic ? 'Crea tensión con un gesto y recupéralo en el desenlace.' : '',
    /\bathanor\b/i.test(idea) ? 'Demostración de trabajo y firma cálida.' : '',
    /\bchakana\b/i.test(idea)
      ? 'Sin nombres de prestadoras ni promesas de cobertura. Verificar plan y sede. Logo solo al cierre.'
      : '',
    mode !== 'voice'
      ? 'Formato ' +
        (/16\s*:\s*9|horizontal/i.test(idea) ? '16:9' : '9:16') +
        '. Un foco por plano y texto legible en móvil. No añadas música salvo pedido expreso.'
      : '',
  ]
    .filter(Boolean)
    .join(' ')
  let closing =
    'Una única invitación breve vinculada a lo demostrado. Entrega la respuesta antes de pedirla.'
  if (noCTA || artistic || mode === 'silent')
    closing = 'Termina con una imagen memorable, sin pedir ninguna acción ni interacción.'
  if (!noCTA && /\b(con cta|ped[ií] (?:que|un)|pedir que|invit[aá] a|cta:)/i.test(idea))
    closing = 'Respeta la única llamada a la acción pedida, literalmente si está indicada.'
  if (brandOnly) closing = 'Cierre solo de marca, sin petición comercial ni CTA.'
  return { direction, closing, brandOnly, noCTA }
}

export function voiceDirections({ beats, closing, hook }) {
  return rows
    .slice(0, hook ? 2 : 6)
    .map(({ direction }, i) => {
      const { start, end } = beats[i]
      const words = Math.max(2, Math.round((end - start) * 2.4))
      return keys[i] + ' (~' + words + ' palabras): ' + (i === 5 ? closing : direction)
    })
    .join('\n')
}

// Adapt the action, not the brand name, campaign keyword or claim, from
// the supplied ejemplos.md. Require both the subject and the specific task.
function exampleHint(idea) {
  if (/caf[eé]/i.test(idea) && /molienda|moler|comparar.*tazas/i.test(idea))
    return 'Ejemplo: dos tazas con el mismo café y agua. Cambia solo la molienda, marca las bases y prueba a ciegas. Revela las etiquetas, sin declarar ganadora.'
  if (/compra|pedido|bot[oó]n/i.test(idea) && /chat|whatsapp|mensaje/i.test(idea))
    return 'Prueba: tras elegir producto y talla, el chat se abre vacío. Repite el recorrido con esos datos precargados para revisar y enviar. Sin envío automático.'
  if (/cl[ií]nica|cartilla|prepaga/i.test(idea) && /sede|plan|estudio|cobertura/i.test(idea))
    return 'Verifica con una ficha ilustrativa si el plan cubre el estudio en esa sede. Evita asumir turnos o condiciones.'
  if (/danza|bailarin[ao]/i.test(idea) && /sombra/i.test(idea))
    return 'Juega con quién guía a quién: la sombra inicia un gesto, luego sigue a la bailarina. Ambos coinciden al final.'
  return ''
}
