import { createClassifier, tokens } from './classifier.js'
import corpus from './corpus.json' with { type: 'json' }
import patterns from './patterns.json' with { type: 'json' }

// Manual narrative labels, one per example in each training source.
const labeled = [
  [
    corpus,
    'compare demo intrigue guide intrigue demo demo story story compare compare guide demo story demo demo demo guide',
  ],
  [
    patterns,
    'compare guide demo demo guide guide demo guide story story guide demo intrigue guide guide intrigue guide compare guide guide compare story demo compare story intrigue compare story compare demo story intrigue',
  ],
]
const styles = {
  demo: 'Abre en plena acción. Muestra un problema, cambia un detalle y demuestra el resultado con un ejemplo.',
  guide:
    'Promete una respuesta específica, da una pista enseguida y explica los pasos en orden con ejemplos aplicables.',
  intrigue:
    'Empieza con algo sorprendente. Da una pista, abre una pregunta y resuélvela con una revelación concreta.',
  compare:
    'Abre con un contraste y revela una diferencia inesperada. Compara en igualdad de condiciones y explica cómo decidir.',
  story:
    'Cuenta una historia. Entra en plena acción, introduce un obstáculo, una decisión y su consecuencia. Recupera la imagen inicial.',
}

const labeledRows = labeled.flatMap(([data, labels]) => {
  const names = labels.split(' ')
  if (data.length !== names.length) throw Error('Missing training labels')
  return data.map((example, i) => ({ ...example, name: names[i] }))
})

// Fit weighted multinomial naive Bayes on the build host or local server.
// Only aggregated counts, mean timing, and general instructions are portable.
export function trainStatistics() {
  return Object.entries(styles).map(([name, technique]) => {
    const counts = Object.create(null)
    const rhythm = []
    let total = 0
    const add = (text, weight) => {
      for (const key of tokens(text)) {
        total += weight
        counts[key] = (counts[key] || 0) + weight
      }
    }
    for (const ex of labeledRows) {
      if (ex.name !== name) continue
      add(ex.keywords, 5)
      if (ex.lines) {
        add(ex.idea, 3)
        add(ex.lines.join(' '), 1)
        const lengths = ex.lines.map((s) => s.split(/\s+/).length)
        rhythm.push((lengths[0] + lengths[1]) / lengths.reduce((a, b) => a + b))
      } else {
        add(ex.hook + ' ' + ex.development, 1)
      }
    }
    return {
      name,
      technique,
      total,
      counts,
      openingRatio: rhythm.reduce((a, b) => a + b) / rhythm.length,
    }
  })
}

// Retrieve matching text only in the local server process.
export function train() {
  const classify = createClassifier(trainStatistics())
  const examples = labeledRows
    .filter((ex) => !ex.lines)
    .map((ex) => ({ ...ex, keys: new Set(tokens(ex.keywords)) }))
  const references = corpus.map((ex) => ({ ...ex, keys: new Set(tokens(ex.idea)) }))
  return (idea) => {
    const best = classify(idea)
    const terms = tokens(idea)
    const query = [...new Set(terms)]
    const match = examples
      .filter((x) => x.name === best.name)
      .map((x) => ({ ...x, hits: query.filter((k) => x.keys.has(k)).length }))
      .sort((a, b) => b.hits - a.hits)[0]
    const reference = references
      .map((ex) => ({ ...ex, score: query.filter((k) => ex.keys.has(k)).length }))
      .sort((a, b) => b.score - a.score)[0]
    // Only show a literal example for a close match to its brief.
    const similarity = reference.score / Math.max(reference.keys.size, terms.length)
    const sample = similarity >= 0.6 ? reference.lines.join(' ') : ''
    return {
      ...best,
      sample,
      technique: match.hits >= 2 ? match.hook + ' ' + match.development : best.technique,
    }
  }
}
