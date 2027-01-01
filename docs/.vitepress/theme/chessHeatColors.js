function parseColor(value) {
  const hex = String(value || '').replace('#', '')
  if (/^[0-9a-fA-F]{3}$/.test(hex) || /^[0-9a-fA-F]{6}$/.test(hex)) {
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  }
  const rgb = String(value || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null
}

function mix(from, to, amount) {
  const a = parseColor(from)
  const b = parseColor(to)
  if (!a || !b) return to
  return `rgb(${a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount)).join(', ')})`
}

export function cssVar(name, fallback) {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

export function isDarkTheme() {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
}

export function heatBlue(amount) {
  const dark = isDarkTheme()
  const from = cssVar('--vp-c-bg-soft', dark ? '#1e293b' : '#f6f6f7')
  const to = cssVar('--vp-c-brand-1', '#3A8DFF')
  return mix(from, to, Math.max(0.08, amount))
}

export function heatRed(amount) {
  const dark = isDarkTheme()
  const from = cssVar('--vp-c-bg-soft', dark ? '#1e293b' : '#f6f6f7')
  return mix(from, dark ? '#f87171' : '#b91c1c', Math.max(0.08, amount))
}

export function neutralCell() {
  const dark = isDarkTheme()
  return cssVar('--vp-c-bg-soft', dark ? '#161618' : '#f6f6f7')
}
