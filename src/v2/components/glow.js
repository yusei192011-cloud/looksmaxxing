// The color cards glow in (and the small kicker on the home heading). Kept on the phone.
// rgb: the glow itself / ink: a darker step of the same hue, readable as text on the cream background.
export const GLOWS = [
  { id: 'flame', label: '炎', rgb: '217,130,43', ink: '#B8661C' },
  { id: 'rose', label: 'ローズ', rgb: '222,92,112', ink: '#B23E55' },
  { id: 'violet', label: 'パープル', rgb: '140,98,214', ink: '#6C48B4' },
  { id: 'ocean', label: 'ブルー', rgb: '52,130,218', ink: '#2766AC' },
  { id: 'mint', label: 'ミント', rgb: '38,172,132', ink: '#1B8463' },
  { id: 'mono', label: 'モノクロ', rgb: '72,64,56', ink: '#3A332C' },
]

const KEY = 'lmx_glow'

export function loadGlow() {
  try {
    const v = localStorage.getItem(KEY)
    return GLOWS.some(g => g.id === v) ? v : 'flame'
  } catch { return 'flame' }
}

export function applyGlow(id) {
  const g = GLOWS.find(x => x.id === id) ?? GLOWS[0]
  const s = document.documentElement.style
  s.setProperty('--glow', g.rgb)
  s.setProperty('--glow-ink', g.ink)
}

export function saveGlow(id) {
  try { localStorage.setItem(KEY, id) } catch { /* ignore */ }
  applyGlow(id)
}
