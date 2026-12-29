const ignored = new Set(
  'del las los con como para una por que este esta esto ese esos estas sus cuando donde cada quiero hacer video guion sobre muy mas todo toda todos despues sera desde entre tiene hay son puede pero tan sin solo tus crear'.split(
    ' ',
  ),
)
export function tokens(text) {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .match(/[a-z0-9]+/g)
      ?.filter((w) => (w.length > 2 || w === 'ia') && !ignored.has(w))
      .map((w) => (w.length > 5 ? w.replace(/s$/, '') : w)) ?? []
  )
}

// Inference uses one aggregate per narrative class. Keep training examples
// and reference retrieval out of this browser-safe module.
export function createClassifier(stats) {
  const vocabulary = new Set(stats.flatMap((group) => Object.keys(group.counts)))
  return (idea) => {
    const query = [...new Set(tokens(idea).filter((word) => vocabulary.has(word)))]
    const score = ({ counts, total }) =>
      query.reduce(
        (sum, word) =>
          sum +
          Math.log(
            ((Object.hasOwn(counts, word) ? counts[word] : 0) + 1) / (total + vocabulary.size),
          ),
        0,
      )
    const { name, technique, openingRatio } = stats.reduce((a, b) => (score(b) > score(a) ? b : a))
    return { name, technique, openingRatio, sample: '' }
  }
}
