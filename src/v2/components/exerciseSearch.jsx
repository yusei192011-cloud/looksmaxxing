// Exercise search shared by the records picker and マイセット.
// Hiragana finds katakana names (「べんち」→ ベンチプレス); spaces, ・ and ー are ignored.
export const toKatakana = (t) => t.replace(/[\u3041-\u3096]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60))
export const normalize = (t) => toKatakana(t.normalize('NFKC').toLowerCase()).replace(/[\s・ー-]/g, '')

// Filter + order: names that start with the query come first.
export function searchExercises(names, query) {
  const q = normalize(query)
  if (!q) return names
  return names
    .filter(e => normalize(e).includes(q))
    .sort((a, b) => Number(!normalize(a).startsWith(q)) - Number(!normalize(b).startsWith(q)))
}

// Marks the typed part inside the name. Matching ignores kana type, so map back by position.
export function Highlight({ text, query }) {
  const q = toKatakana(query.trim().normalize('NFKC').toLowerCase())
  if (!q) return text
  const at = toKatakana(text.normalize('NFKC').toLowerCase()).indexOf(q)
  if (at < 0) return text
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + q.length)}</mark>{text.slice(at + q.length)}</>
}
