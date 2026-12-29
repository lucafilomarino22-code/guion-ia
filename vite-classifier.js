import { trainStatistics } from './server/train.js'

// Replace the entry at load time, before the bundler can trace its imports
// or include the original module's text in browser source maps.
export default {
  name: 'guion-static-classifier',
  enforce: 'pre',
  apply: 'build',
  load(id) {
    const path = id.split('?')[0]
    if (/\/server\/(?:corpus|patterns)\.json$/.test(path))
      throw Error('Los ejemplos de entrenamiento no se distribuyen en la web estática.')
    if (!path.endsWith('/server/train.js')) return
    const stats = JSON.stringify(trainStatistics())
    return `import { createClassifier } from './classifier.js'
      const stats = ${stats}
      export function train() { return createClassifier(stats) }`
  },
}
