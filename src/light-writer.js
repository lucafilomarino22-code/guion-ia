import { train } from '../server/train.js'

const classify = train()
const keys = [
  'gancho',
  'supergancho',
  'pregunta_y_prueba',
  'giro_y_solucion',
  'recompensa',
  'cierre',
]
const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const count = (text) => text.trim().split(/\s+/).length
const end = (text) => (/[.?!…»]$/.test(text) ? text : text + '.')
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1)
const sentences = (text) => text.split(/(?<=[.!?…])\s+(?=[¿¡«“A-ZÁÉÍÓÚÑ])/u).filter(Boolean)

// Keep a short, complete take for each familiar demonstration. Optional
// lines add detail without making the payoff depend on a longer cut.
const takes = [
  [
    /\b(?:ia|chatgpt|inteligencia artificial)\b/,
    /prompt|idea|escri|mejor|us[ao]/,
    '¿La IA te repite?|Dale un límite.|Prueba con «escribe una invitación».|Agrega «para vecinos, en diez palabras».|Ahora cabe en un cartel.|Compara las respuestas.',
    'Tal vez le faltó una pista.|Puedes empezar por el espacio que tienes.|¿Dónde se va a leer? Imagina un papel pegado junto al ascensor.|Incluye el motivo, la fecha y el lugar exactos. Pídele que respete esos datos.|Revisa el resultado y cuenta las palabras antes de imprimir.|¿Qué límite te resultó más útil?',
    'Este cartel tiene sitio para diez palabras.|¿Cómo se lo explicas a la IA?',
  ],
  [
    /cielo/,
    /azul|rojizo|rojo|color/,
    '¿Quién pinta el cielo?|El aire.|La luz trae muchos colores.|El aire dispersa más el azul.|Así nos llega desde todas partes.|Mira el horizonte.',
    'Mira hacia las nubes.|Entre ellas se asoma el azul.|Un arcoíris te permite verlos separados, como en una caja de lápices.|Las moléculas del aire desvían ese color en muchísimas direcciones.|Al atardecer la luz recorre más aire y en el horizonte predominan los tonos rojizos.|¿Qué color ves ahora en el horizonte?',
    '¿Por qué cambia de color el cielo?|La pista está en un arcoíris.',
  ],
  [
    /ahorr|dinero|presupuesto/,
    /gasto|mensual|ahorr|sueldo/,
    '¿Adónde va tu dinero?|Mira tus suscripciones.|Busca el último cobro.|¿Cuándo usaste ese servicio?|Si ya no lo usas, revisa la renovación.|Haz la cuenta.',
    'Empieza por los pagos automáticos.|Un cargo pequeño puede repetirse todo el año.|Anota cuánto pagaste en los últimos meses y cuántas veces entraste.|Divide lo pagado por la cantidad de usos, si hubo alguno.|Ahora sabes cuánto te cuesta cada uso y cuándo puedes decidir si seguir.|¿Qué suscripción revisarías primero?',
    '¿Cuánto te costó la última película?|Suma todo el mes de suscripción.',
  ],
  [
    /marketing|ventas|clientes|vender/,
    /redes|instagram|producto|negocio|ventas/,
    '¿Tu cliente duda?|Muéstrale el producto en uso.|¿Pregunta por el tamaño?|Ponlo junto a algo conocido.|Una mano puede dar la escala.|Prueba esa foto.',
    'Lee la última pregunta que recibiste.|Usa la respuesta como primera toma de tu video.|Imagina que vendes bolsos. Elige uno y abre el cierre frente a cámara.|Prueba a meter un cuaderno y muestra si se puede cerrar sin forzarlo.|Acompaña la imagen con las medidas reales del producto.|¿Qué pregunta te hacen siempre?',
    '¿Cabe un cuaderno en ese bolso?|Una venta puede empezar ahí.',
  ],
  [
    /fotos?|fotografia|retrato/,
    /atardecer|puesta de sol|sol bajo/,
    '¿Solo ves una silueta?|El sol manda.|Uno, limpia la lente.|Dos, toca el rostro para enfocar.|Tres, usa una pared blanca como reflector.|Compara ambas fotos.',
    'Es el mismo atardecer. |Y también puedes mover a tu modelo.|Una huella dispersa la luz y deja un velo sobre toda la foto.|Ajusta la exposición hasta distinguir los ojos sin perder el color del cielo.|La luz que rebota suaviza las sombras del rostro.|¿En cuál se ve mejor el cielo?',
    '¿Tu celular se comió el atardecer?|Gira la cámara hacia la sombra.',
  ],
  [
    /grabar|filmar|videos?|reels?/,
    /celular|movil|smartphone|telefono/,
    '¿Videos borrosos?|Prueba tres cambios.|Primero, limpia la lente.|Segundo, apoya los codos.|Tercero, mira hacia una ventana.|Graba otra toma.',
    'Tu celular puede quedarse.|Empieza por una toma de referencia.|Una huella puede dejar un halo alrededor de cada luz.|Pégalos al cuerpo y gira desde la cintura para suavizar el movimiento.|La luz frontal permite ver los ojos al hablar.|¿En qué toma se distingue mejor tu cara?',
    'Mira el reflejo de esa lámpara.|Esa pequeña mancha viaja con tu cámara.',
  ],
  [
    /cafe/,
    /molienda|moler|a ciegas|comparar.*tazas/,
    'Dos tazas idénticas.|Cambia la molienda.|Márcalas por debajo.|Prueba sin mirar la etiqueta.|Tu favorita revela la molienda elegida.|Repite la prueba.',
    '¿Cómo elegirías una a ciegas?|Usa el mismo grano para las dos.|Prepara la primera con molienda fina y la otra con una más gruesa.|Mantén iguales la cantidad de agua, la temperatura y el tiempo. Pide que cambien las tazas de lugar.|Ahora mira la marca bajo esa taza.|¿Elegirías la misma en otra ronda?',
    'La pista está bajo tu café.|Son dos moliendas del mismo grano.',
  ],
  [
    /cafe/,
    /prepar|casa|filtro|maquina|especialidad|barista/,
    '¿Café sin máquina?|Prueba este filtro.|Enjuágalo con agua caliente y descártala.|Humedece el café recién molido.|Vierte despacio, en círculos.|Prueba el primer sorbo.',
    'Solo necesitas un portafiltros y una taza.|Coloca el papel encima.|Así calientas la taza y reduces el gusto a papel.|Espera a que dejen de salir burbujas antes de agregar más agua.|Cuando termine de gotear, retira el filtro y mezcla el café con una cuchara.|¿Qué aroma notas primero?',
    'Escucha cómo burbujea ese café.|La cafetera sigue desenchufada.',
  ],
  [
    /buenos aires|caba/,
    /dia|turismo|presupuesto|viaj|recorrer|paseo|barato/,
    'Buenos Aires a pie.|Sin gastar en traslados.|Empieza en Plaza de Mayo.|Sigue por Defensa hasta San Telmo.|Termina en Parque Lezama.|Guarda la ruta.',
    'Un día con poco presupuesto.|Lleva agua y algo para comer.|Mira hacia la Casa Rosada y después busca el Cabildo al otro lado de la plaza.|Entra al mercado y sigue hasta la plaza Dorrego para descansar un rato.|Con un picnic entre los árboles, tienes almuerzo y paseo en la misma parada.|¿En qué esquina te quedarías más tiempo?',
    '¿Y si recorres Buenos Aires sin boleto?|Una calle une casi todo el paseo.',
  ],
  [
    /gat[oa]s?|felinos?/,
    /cajas?|carton|esconden/,
    'Mi gato ignoró su cama nueva.|Se metió en la caja.|¿Por qué eligió el cartón?|Los bordes lo ocultan.|Desde ahí puede vigilar la puerta.|¿Y el tuyo?',
    'Hasta tenía su nombre bordado.|Se asomaban dos orejas.|Baja la cámara a la altura de sus ojos y fíjate en lo que ve.|A muchos gatos les gusta tener un refugio donde puedan esconderse cuando algo los inquieta.|Un pequeño movimiento de cabeza basta para desaparecer.|¿Dónde se esconde cuando hay visitas?',
    'Mi gato eligió el embalaje.|Mira la caja desde su altura.',
  ],
  [
    /entrena|ejercicio|rutina|fitness/,
    /casa|equipo|material|principiante/,
    '¿Entrenar en casa?|Busca una pared.|Marcha suavemente en el sitio.|Apoya las manos en la pared.|Flexiona los brazos y vuelve despacio.|Prueba a tu ritmo.',
    'Hoy el gimnasio es tu pasillo.|Asegúrate de tener espacio y un suelo firme.|¿Puedes sostener una conversación mientras te mueves? Encuentra un ritmo cómodo.|Coloca las palmas a la altura del pecho y separa un poco los pies de la pared.|Acércate solo hasta donde estés cómodo y detente si aparece dolor.|¿Qué movimiento te gustaría sumar?',
    'Tu primera flexión puede ser de pie.|La pared hace de apoyo.',
  ],
  [
    /viaj|aventura/,
    /sol[oa]|primera vez/,
    'Compré un pasaje.|Solo uno.|¿Con quién compartiría el viaje?|En el tren abrí mi mapa.|Alguien dibujó una playa en él.|Todavía conservo ese mapa.',
    'Era mi primer viaje en solitario.|En la estación casi me vuelvo a casa.|Tenía la mochila llena y el asiento de al lado vacío.|Le pregunté a la señora de enfrente dónde pararía ella si tuviera una sola tarde.|Esa tarde vi el mar desde el lugar exacto que me señaló.|Ahora dibujo playas para otros viajeros.',
    'Volví del viaje con un tesoro.|Era un mapa lleno de tinta.',
  ],
  [
    /pasta|fideos|espaguet/,
    /tres|3|receta|ingredientes/,
    'Pasta, ajo, aceite.|Tres ingredientes.|Hierve la pasta.|Dora el ajo en aceite.|Mezcla todo con agua de cocción.|Prueba la salsa.',
    'La cena ya está en marcha.|El truco está en la olla.|Antes de escurrirla, reserva una taza de esa agua turbia que contiene almidón.|Usa fuego bajo y retira la sartén del fuego apenas el ajo tome color.|Añade el agua poco a poco mientras remueves hasta que la salsa cubra cada fideo.|¿La prepararías esta noche?',
    '¿Ibas a tirar esa agua?|Acabas de cocinar parte de la salsa.',
  ],
  [
    /procrastin|productividad|tareas|concentracion/,
    /./,
    '¿Mil tareas pendientes?|Elige una.|¿Dice «preparar presentación»?|Escribe «pegar la primera foto».|Ya sabes por dónde empezar.|Hazlo ahora.',
    'A mí también me cuesta arrancar.|Busca la que más tiempo llevas aplazando.|Ahí hay muchas decisiones escondidas en dos palabras. Abre una diapositiva vacía.|Busca una foto del proyecto y suéltala sobre la página en blanco.|Ahora resulta más fácil elegir un título para esa imagen.|¿Cuál sería tu primera acción?',
    'Tacha la tarea más grande.|Vuelve a escribirla en pequeño.',
  ],
  [
    /chat|whatsapp|mensaje/,
    /pedido|producto|boton|venta|compra/,
    'Elegiste una camiseta.|El chat aparece vacío.|¿Dónde quedó tu pedido?|Precarga producto y talla al abrirlo.|Solo queda revisar y enviar.|Prueba tu botón.',
    'Incluso marcaste tu talla.|Ahora tienes que explicar todo otra vez.|Prueba el botón de compra desde un teléfono, como si fueras tu primer cliente.|Usa las opciones que la persona ya eligió para preparar el mensaje.|La persona puede corregirlo antes de tocar enviar.|¿Qué aparece en tu chat?',
    'El pedido desaparece con un toque.|Mira el mensaje de WhatsApp.',
  ],
  [
    /cartilla|prepaga|cobertura medica|plan de salud/,
    /./,
    'Tu clínica figura.|Tiene varias sedes.|¿Dónde hacen tu estudio?|Confirma la dirección con tu plan.|Consulta autorización, costo y turno.|Guarda estas preguntas.',
    'Eso parece resolver la búsqueda.|Y cada una puede ofrecer prácticas diferentes.|Busca la práctica exacta en la cartilla vigente para tu localidad.|Comprueba que esa sede atienda con la cobertura que estás evaluando.|Esos datos te permiten comparar el mismo estudio en dos propuestas.|Llévalas a tu próxima consulta.',
    'Misma clínica, dos direcciones.|El estudio puede hacerse en otra sede.',
  ],
  [
    /danza|bailarin|baile/,
    /sombra/,
    'Ella espera.|Su sombra baila.|¿Quién guía a quién?|La bailarina gira.|La sombra sigue sus pasos.|Las manos coinciden.',
    'El escenario está en silencio.|Un brazo oscuro le ofrece la mano.|Por un instante los dedos casi se rozan sobre la pared.|Esta vez mueve primero los pies y su reflejo tarda un instante en responder.|La luz se estrecha hasta dejar una línea sobre sus dedos.|Vuelve el silencio.',
    'La primera en bailar fue su sombra.|Ella aún no se había movido.',
  ],
]

// Pair factual passages with an oral opening. The explanation comes from
// the matching reference, never a random passage on a neighboring subject.
const questions = [
  [/bastilla/, '¿Siete presos en la Bastilla?', 'Los asaltantes buscaban otra cosa.'],
  [/cleopatra/, '¿Cleopatra y la llegada a la Luna?', 'Los años esconden una sorpresa.'],
  [/coliseo/, 'La arena del Coliseo tenía secretos.', 'Había que mirar debajo.'],
  [/eiffel/, '¿Puede inclinarse la torre Eiffel?', 'Hasta el sol mueve el hierro.'],
  [/montevideo.*tango|tango/, '¿En qué orilla nació el tango?', 'Hay que mirar las dos.'],
  [/fotosintesis/, '¿De dónde sale el oxígeno que respiras?', 'Sigue una gota de agua.'],
  [/luz azul/, '¿Quién pinta el cielo de azul?', 'El mismo aire que respiras.'],
  [/flota.*hielo|hielo.*flota/, '¿Por qué flota el hielo?', 'Pesa lo mismo y ocupa más.'],
  [/trueno/, 'Primero el destello. Después el estruendo.', 'Los dos nacen casi juntos.'],
  [/pulpo/, '¿Cuántos corazones necesita un pulpo?', 'Uno para el cuerpo sería insuficiente.'],
  [/abejas/, '¿Cómo da direcciones una abeja?', 'Bailando en la oscuridad.'],
  [/venus/, 'En Venus, ¿qué vuelta termina primero?', 'La carrera es contra el Sol.'],
  [/marte/, '¿Quién pintó de rojo a Marte?', 'La pista está en el polvo.'],
  [/agujero negro/, '¿Cómo puede brillar un agujero negro?', 'Mira justo fuera del borde.'],
  [/gps/, '¿Cómo sabe el GPS dónde estás?', 'Todo empieza con un reloj.'],
  [/codigo qr/, 'Gira un código QR.', 'El teléfono todavía lo lee.'],
  [/cables de fibra/, 'Tu mensaje puede cruzar el océano.', 'Tiene una ruta submarina.'],
  [/cafeina/, '¿Otro café para seguir despierto?', 'El cansancio puede seguir ahí.'],
  [/lenguaje generativo/, '¿Cómo completa una frase la IA?', 'Hasta una palabra puede partirse.'],
]

function subject(idea) {
  const text = idea
    .replace(/^.*?\b(?:sobre|acerca de|para (?:explicar|contar))\s+/i, '')
    .replace(
      /\b(?:escribe|hazme|genera|quiero|crea|guion|guión|técnico|reel|tiktok|storyboard|youtube|short|vídeo|video|con voz|sin voz|sin cta|\d+\s*(?:s|segundos?))\b/gi,
      '',
    )
    .replace(/^(?:[\s¿¡:,-]|(?:un|una|de|para|que)\b)+/i, '')
    .split(/[.!?\n]|,\s*(?:sin |con |en tono|cta|para )/i)[0]
    .replace(/\s+/g, ' ')
    .trim()
  return (
    (text || idea)
      .split(' ')
      .slice(0, 13)
      .join(' ')
      .replace(/[,;:.?!]+$/, '') || 'Una idea'
  )
}

function passage(topic, facts, target) {
  const notes = [
    ...new Set(
      facts
        .filter((s) => typeof s === 'string')
        .flatMap((s) => sentences(s.replace(/\s+/g, ' ').trim()))
        .filter(
          (s) => count(s) >= 3 && count(s) <= 46 && !/%|por ciento|https?:|…|<[^>]+>/i.test(s),
        )
        .map(end),
    ),
  ]
  if (!notes.length) return
  const guess = questions.find(([key]) => key.test(normalize(notes.slice(0, 3).join(' '))))
  const hook = guess ? guess.slice(1) : [end(cap(topic)), 'Hagamos una prueba de memoria.']
  const [first, second, third] = notes
  const answer = second || first
  const lines = [
    ...hook,
    second ? first : '¿Cómo lo explicarías en una frase?',
    second && third ? second : '¿Qué detalle hace la diferencia?',
    third || answer,
    guess ? '¿Lo habías imaginado así?' : '¿Cómo se lo contarías a un amigo?',
  ]
  if (!guess && second) {
    lines[1] = '¿Conocías este detalle?'
    lines[3] = third ? second : 'Y aquí viene la sorpresa.'
  }
  if (!second) lines[3] = 'Esta es mi versión.'
  for (const extra of notes.slice(3, 6)) {
    if (count(lines.join(' ') + ' ' + extra) <= target) lines[4] += ' ' + extra
  }
  return lines
}

function scenario(topic, style, format) {
  const title = end(cap(topic))
  if (format === 'Anuncio')
    return [
      title,
      '¿Te serviría en un día normal?',
      'Piensa en la última vez que necesitaste algo así. ¿Qué fue lo que te frenó?',
      'Trae ese caso y cuéntanos qué necesitas resolver primero.',
      'Así podrás saber si encaja contigo antes de decidir.',
      'Escríbenos con tu caso.',
    ]
  if (style === 'story')
    return [
      title,
      'Todavía conservo la primera nota.',
      'Era un papel doblado en mi bolsillo. ¿Qué haría si salía mal?',
      'Al darle la vuelta descubrí otra pregunta que había escrito la noche anterior. ¿Y si sale bien?',
      'Por eso decidí intentarlo. Aquel papel sigue junto a mis llaves.',
      'Hoy doblé otro para mañana.',
    ]
  if (style === 'compare')
    return [
      title,
      '¿Qué elegirías sin ver el precio?',
      'Pon las dos opciones lado a lado. Anota qué necesitas en un día normal.',
      'Descarta la que no cubra lo imprescindible. Ahora suma todos los extras durante el mismo periodo.',
      'Si ambas te sirven, ya puedes comparar el costo real.',
      '¿Cambiarías tu elección?',
    ]
  if (style === 'guide')
    return [
      title,
      'Empecemos por un intento pequeño.',
      '¿Qué podrías hacer hoy en cinco minutos? Elige una sola parte y fija una meta visible.',
      'Al terminar anota dónde te trabaste. Mañana vuelve a empezar justo ahí y prueba otra manera.',
      'Si llegas un paso más lejos, ya sabes qué repetir.',
      '¿Cuál será tu primer paso?',
    ]
  return [
    title,
    '¿Podrías explicarlo sin mirar el teléfono?',
    'Escribe lo que sabes en una frase. Al lado pon un ejemplo que hayas visto de cerca.',
    'Ahora comprueba si el ejemplo explica cada palabra. Subraya la parte que te falta demostrar.',
    'Esa parte es la pregunta que conviene investigar primero.',
    '¿Qué palabra subrayaste?',
  ]
}

function shorten(lines, target) {
  const cuts = lines.map(sentences)
  // Keep full sentences and protect the answer and the intended closing.
  for (const i of [1, 0, 5, 2, 3, 4]) {
    while (cuts[i].length > 1 && count(cuts.flat().join(' ')) > target) {
      if (i === 4 || i === 5) cuts[i].shift()
      else cuts[i].pop()
    }
  }
  return cuts.map((phrases) => phrases.join(' '))
}

function draft(idea, p, facts, target) {
  const topic = subject(idea)
  const match = classify(idea)
  const input = normalize(idea)
  const take = takes.find(([a, b]) => a.test(input) && b.test(input))
  if (take) {
    const lines = take[2].split('|')
    const detail = take[3].split('|')
    const alternate = take[4].split('|')
    if (['redo', 'hook', 'engagement'].includes(p.action) && p.beats?.[0]?.text !== alternate[0]) {
      lines.splice(0, 2, ...alternate)
    }
    for (const i of [2, 3, 4, 0, 1]) {
      const extra = detail[i].trim()
      if (i < 2 && (p.action || target < 65)) continue
      if (count(lines.join(' ') + ' ' + extra) <= target + 3) lines[i] += ' ' + extra
    }
    if (p.action === 'engagement' || p.action === 'redo') lines[5] = detail[5]
    return lines
  }
  const extracted = passage(topic, facts, target)
  if (extracted) return extracted
  return scenario(topic, match.name, p.format)
}

export function localVoice(job, p = {}, facts = []) {
  const idea = job.idea || p.idea || ''
  const target = job.target || Math.round((job.seconds || 20) * 2.4)
  const old = p.beats?.length === 6 ? p.beats.map((b) => b.text) : null
  const topic = subject(idea)
  let lines = draft(idea, p, facts, target)
  const alternate = [end(cap(topic)), '¿Qué pasa si lo miramos al revés?']
  const tone = {
    Divertido: 'Te apuesto un café.',
    Dramático: 'Por un instante, todo se detiene.',
    Profesional: 'Veamos el caso en detalle.',
    Educativo: 'Fíjate en este detalle.',
    Inspirador: 'Una pequeña decisión puede cambiarlo.',
  }[p.tone]
  if (tone && !p.action) lines[1] = tone + ' ' + lines[1]
  if (job.hook || p.action === 'hook') {
    if (lines[0] === old?.[0] || !old) {
      lines[0] = '¿Te habías preguntado esto?'
      lines[1] = end(cap(topic))
    }
    if (old) lines.splice(2, 4, ...old.slice(2))
  } else if (p.action === 'engagement') {
    if (old) lines.splice(2, 3, ...old.slice(2, 5))
    if (!lines[5].includes('?') || old?.[5] === lines[5])
      lines[5] = '¿Qué le dirías a quien lo ve por primera vez?'
    if (old?.[0] === lines[0]) lines[0] = '¿Qué te sugiere esto? ' + lines[0]
  } else if (p.action === 'redo' && (!old || old[0] === lines[0])) {
    lines.splice(0, 2, ...alternate)
    lines[5] = '¿Qué parte contarías primero?'
  } else if (p.action === 'shorter' && old) {
    const shorter = shorten(old, target)
    if (count(shorter.join(' ')) < count(lines.join(' '))) lines = shorter
  }
  if (!job.hook && (job.noCTA || job.brandOnly || job.mode === 'silent')) {
    const split = [4, 3, 2].find((i) => sentences(lines[i]).length > 1)
    if (split) {
      const phrases = sentences(lines[split])
      lines.pop()
      lines.splice(split, 1, phrases.slice(0, -1).join(' '), phrases.at(-1))
    } else {
      lines[5] = 'Y así se cierra la historia.'
    }
  }
  const literal = idea.match(
    /(?:cta|cierre|cerr[aá] con|termina con)\s*(?:literal)?\s*[:=]?\s*[«“"]([^»”"\n]{1,200})[»”"]/i,
  )
  if (!job.hook && count(lines.join(' ')) > target * 1.25) lines = shorten(lines, target)
  if (literal && !job.noCTA && !job.hook) lines[5] = literal[1]
  return Object.fromEntries(keys.map((key, i) => [key, lines[i].trim()]))
}
