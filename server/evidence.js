// Safeguards for the demonstration briefs in Motion Retention v1.1. When
// a claim is unsupported, replace just the demonstration and payoff with a
// reproducible test. Never announce the outcome of a test nobody performed.
const checks = [
  {
    applies: (idea) =>
      /caf[eé]/i.test(idea) &&
      /molienda/i.test(idea) &&
      /a ciegas|sin (?:inventar|dar por|declarar|decir|elegir)|no (?:hay|digas|declares).*ganador/i.test(
        idea,
      ),
    // In a blind comparison the first two lines cannot reveal a winner
    // or attribute an unobserved sensory result to either sample.
    opening: (text, v, alternative) => {
      if (!/aroma|cuerpo|sabor|amarg|ácid|sabe |dulce|derrite|descomp|gan[oó]|ganador/i.test(text))
        return null
      return alternative
        ? ['Dos tazas y una prueba a ciegas.', 'La pista está debajo de cada taza.']
        : [
            v ? 'Mirá estas dos tazas idénticas.' : 'Mira estas dos tazas idénticas.',
            'Mismo café. Solo cambia la molienda.',
          ]
    },
    fulfilled: (text) =>
      /marc|etiquet|base|debajo/i.test(text) &&
      /prefier|prefer[ií]|eleg|gust/i.test(text) &&
      !/(?:fin[oa]|grues[oa]) (?:es|fue|tiene|sabe|resulta|gana)|derrite|descompu/i.test(text),
    lines: (v, short) =>
      short
        ? [
            '¿Cuál ' + (v ? 'preferís' : 'prefieres') + '?',
            (v ? 'Probá' : 'Prueba') + ' sin mirar las etiquetas.',
            'Tu taza favorita revela la molienda.',
          ]
        : [
            '¿Cuál ' +
              (v ? 'preferís' : 'prefieres') +
              '? ' +
              (v ? 'Prepará' : 'Prepara') +
              ' dos tazas con la misma cantidad de café y agua.',
            (v ? 'Marcá' : 'Marca') +
              ' la molienda debajo de cada taza. ' +
              (v ? 'Pedí' : 'Pide') +
              ' que las cambien de lugar y ' +
              (v ? 'probá' : 'prueba') +
              ' a ciegas.',
            (v ? 'Mirá' : 'Mira') +
              ' la marca de tu favorita. Esa es la molienda que ' +
              (v ? 'elegiste' : 'has elegido') +
              '.',
          ],
  },
  {
    applies: (idea) =>
      /(?:bot[oó]n|pedido)/i.test(idea) &&
      /chat vac[ií]o|mensaje (?:en blanco|vac[ií]o)/i.test(idea) &&
      /tall[ae]/i.test(idea),
    fulfilled: (text) =>
      /producto/i.test(text) &&
      /tall[ae]/i.test(text) &&
      /revis|enviar|verific/i.test(text) &&
      !/compra (?:lista|completada|realizada|confirmada)|env[ií]a solo/i.test(text),
    lines: (v, short) => [
      (short ? '¿Qué falta? ' : '¿Cómo evitar que el cliente repita su pedido? ') +
        (v ? 'Probá' : 'Prueba') +
        ' el botón.',
      (v ? 'Configurá' : 'Configura') +
        ' el mensaje con el producto y ' +
        (v ? 'el talle elegido.' : 'la talla elegida.'),
      short
        ? 'Solo queda revisar y enviar.'
        : 'Al abrir el chat, el cliente puede revisar los datos antes de enviar.',
    ],
  },
  {
    applies: (idea) =>
      /cartilla|plan de salud|prepaga/i.test(idea) &&
      /sede/i.test(idea) &&
      /pr[aá]ctica|estudio/i.test(idea),
    fulfilled: (text) =>
      /sede|direcci[oó]n/i.test(text) &&
      /confirm|verific|consult/i.test(text) &&
      !/garantiz|asegurado/i.test(text),
    lines: (v, short) => [
      '¿Dónde te atienden? ' + (v ? 'Buscá' : 'Busca') + ' el estudio en la cartilla.',
      (v ? 'Confirmá' : 'Confirma') + ' la sede y las condiciones de tu plan.',
      short
        ? 'Ya sabes qué sede consultar.'
        : 'Así puedes verificar dónde se realiza el estudio antes de pedir turno.',
    ],
  },
]
export function verifyDemonstration(beats, job, p) {
  if (/en (?:ingl[eé]s|franc[eé]s|portugu[eé]s|italiano|alem[aá]n)/i.test(job.idea)) return beats
  const sample = checks.find((x) => x.applies(job.idea))
  if (!sample) return beats
  const voseo = job.brief.includes('voseo argentino')
  const opening = sample.opening?.(
    beats[0].text + ' ' + beats[1].text,
    voseo,
    job.hook || p.action === 'redo',
  )
  const keep =
    job.hook ||
    sample.fulfilled(
      beats
        .slice(2, 5)
        .map((b) => b.text)
        .join(' '),
    )
  const lines = keep ? null : sample.lines(voseo, job.seconds <= 20)
  return beats.map((beat, i) => {
    if (opening && i < 2) return { ...beat, text: opening[i] }
    if (lines && i >= 2 && i < 5) return { ...beat, text: lines[i - 2] }
    return beat
  })
}

export const needsEvidenceCheck = (idea) => checks.some((x) => x.applies(idea))
