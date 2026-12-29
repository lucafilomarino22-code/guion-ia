// Local storyboard for browsers without an on-device language model.
const compact = (s) => s.replace(/\s+/g, ' ').trim()
function caption(s, n = 7) {
  const words = compact(s).split(' ')
  return words.length > n
    ? words
        .slice(0, n)
        .join(' ')
        .replace(/[,;:.]$/, '') + '…'
    : words.join(' ')
}

function subject(idea) {
  const clean = idea
    .replace(/^(?:quiero|hazme|dame|escribe|crea|genera|arma|un |una |el |la |\s)+/i, '')
    .replace(
      /\b(?:guion|guión|vídeo|video|reel|corto|storyboard|técnico|visual|sin voz|sin locución|sin diálogo|sin texto|sin cta|\d+\s*(?:s|segundos?))\b/gi,
      '',
    )
    .replace(/^.*?\b(?:sobre|acerca de)\s+/i, '')
    .replace(/^[,:\s-]*(?:de |para )?/i, '')
    .split(/[.;\n]|,?\s+(?:con un cierre|al final|termina con|cierra con)/i)[0]
    .trim()
    .replace(/[, ]+$/, '')
  return caption(clean || idea, 10)
}

function scene(screen, shot, movement, transition, sound = 'Silencio') {
  return { screen, shot, movement, transition, sound }
}

function shadow(alt) {
  return {
    brief: {
      concept: 'La bailarina y su sombra intercambian el mando',
      audience: 'Público de danza contemporánea',
      goal: 'Descubrir quién guía el movimiento',
      variant: 'Encuadrar solo la mano de la sombra al adelantarse.',
    },
    rows: [
      scene(
        '',
        'Cuerpo entero. La bailarina está inmóvil frente a la pared.',
        'Solo la sombra levanta el brazo',
        'Corte a la muñeca',
        'Roce de tela',
      ),
      scene(
        '',
        alt
          ? 'Detalle de la palma abierta de la sombra.'
          : 'La mano de la sombra invita a la bailarina a moverse.',
        'La sombra dobla los dedos',
        'Corte por gesto',
      ),
      scene(
        '',
        'Perfil. La mano real busca a la sombra. ¿Quién sigue a quién?',
        'Acercamiento hasta casi tocar las puntas',
        'Corte al pie',
        'Paso sobre madera',
      ),
      scene(
        '',
        'Plano general. La bailarina inicia un giro y la sombra la sigue.',
        'Abrir el cuadro durante el giro',
        'Empalme de siluetas',
        'Deslizamiento del pie',
      ),
      scene(
        '',
        'Mismo encuadre inicial. Ambas levantan el brazo al mismo tiempo.',
        'Detener el movimiento al coincidir',
        'Fundido breve',
        'Exhalación suave',
      ),
      scene(
        'El alma baila',
        'Las dos manos se funden en una sola silueta.',
        'Sostener el plano',
        'Fundido a negro',
      ),
    ],
  }
}

function tasting() {
  return {
    brief: {
      concept: 'Cata a ciegas con dos moliendas de café',
      audience: 'Personas que preparan café en casa',
      goal: 'Reconocer la molienda preferida sin ver la etiqueta',
      variant: 'Mostrar la textura de cada molienda en dos cucharas.',
    },
    rows: [
      scene(
        'Dos tazas idénticas',
        'Plano cenital de dos tazas vacías.',
        'Deslizarlas al centro',
        'Corte',
        'Cerámica sobre madera',
      ),
      scene(
        'Solo cambia la molienda',
        'Detalle de las bases marcadas fina y gruesa.',
        'Girar las dos tazas',
        'Corte a la balanza',
      ),
      scene(
        '¿Cuál prefieres?',
        'Pantalla dividida. Mismo café, dosis, agua, temperatura y tiempo de inmersión.',
        'Verter el agua a la vez',
        'Encadenado',
        'Agua cayendo',
      ),
      scene(
        'Prueba a ciegas',
        'Otra persona intercambia las tazas sin mostrar la base.',
        'Seguir la mano al probar ambas',
        'Corte',
        'Cucharilla',
      ),
      scene(
        'Tu elección',
        'Señalar la favorita y revelar la etiqueta de su base.',
        'Acercamiento a la marca real',
        'Corte por posición',
      ),
      scene(
        '',
        'Las dos etiquetas junto a sus respectivas tazas.',
        'Plano cenital fijo',
        'Fundido',
      ),
    ],
  }
}

function storyboard(job, p, facts, alt) {
  const topic = subject(job.idea)
  const question = job.idea.match(/¿[^?]+\?/)?.[0]
  const clues = facts
    .filter((x) => typeof x === 'string')
    .flatMap((x) => x.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚ])/))
    .filter(Boolean)
  const technical = job.mode === 'technical'
  const focus = (i, fallback) =>
    technical && job.beats[i]?.text ? caption(job.beats[i].text) : fallback
  const text = [
    topic,
    clues.length > 2 ? clues[0] : 'Observa el detalle',
    question || '¿Qué cambia al mirar de cerca?',
    clues.at(-2) || 'Cambia el punto de vista',
    clues.at(-1) || topic,
    '',
  ].map((line, i) => focus(i, line))
  const shots = [
    'Abrir con la imagen de ' + topic,
    'Aislar un detalle del primer cuadro',
    'Mostrar la misma escena desde dos ángulos',
    'Revelar lo que quedaba fuera del primer encuadre',
    'Reunir la vista completa y el detalle inicial',
    'Recuperar el primer encuadre y sostener la imagen',
  ]
  const moves = [
    'Entrar en cuadro',
    'Acercamiento rápido',
    'Recorrido lateral',
    'Retroceso continuo',
    'Alternar detalle y conjunto',
    'Plano fijo',
  ]
  const cuts = [
    'Corte directo',
    'Pausa',
    'Corte por movimiento',
    'Encadenado',
    'Corte por posición',
    'Fundido',
  ]
  const sound = [
    'Ambiente del lugar',
    'Clic',
    'Silencio',
    'Barrido suave',
    'Toque breve',
    'Silencio',
  ]
  return {
    brief: {
      concept: topic,
      audience: /para (?:niños|chicos)/i.test(job.idea)
        ? 'Público infantil'
        : 'Público de ' + (p.format || 'videos breves'),
      goal: question || 'Mostrar con imágenes el tema de ' + topic,
      variant: 'Reemplazar el acercamiento por un detalle fijo a pantalla completa.',
    },
    rows: shots.map((shot, i) => {
      const detail = text[i] && i > 0 && (technical || text[i].length > 90) ? ' · ' + text[i] : ''
      const screen = text[i].length > 90 ? caption(text[i], 11) : text[i]
      return scene(
        screen,
        shot + detail,
        i === 1 && alt ? 'Plano fijo' : moves[i],
        cuts[i],
        sound[i],
      )
    }),
  }
}

export function localDirection(job, p = {}, facts = []) {
  const idea = job.idea || p.idea || ''
  const alt = ['hook', 'redo'].includes(p.action)
  const plan =
    /danza|bailarin[ao]|bailarín|baile/i.test(idea) && /sombra/i.test(idea)
      ? shadow(alt)
      : /caf[eé]/i.test(idea) && /molienda|cata a ciegas/i.test(idea)
        ? tasting()
        : storyboard({ ...job, idea }, p, facts, alt)
  const close = plan.rows[5]
  const literal = idea.match(
    /(?:cierre|cerrar|cierra|termina|final|cta)[^«“"\n]{0,28}[«“"]([^»”"]+)[»”"]/i,
  )?.[1]
  if (literal) close.screen = literal
  if (/solo (?:el |la )?(?:logo|marca)|cierre (?:solo )?de marca/i.test(idea)) {
    close.shot = 'Logo de la marca centrado sobre fondo limpio'
    close.screen = ''
  }
  for (const row of plan.rows) {
    if (/sin (?:ningún )?(?:texto|rótulos)|solo imágenes/i.test(idea)) row.screen = ''
    if (/sin (?:sonido|audio)|video mudo/i.test(idea)) row.sound = 'Silencio'
  }
  return plan
}
