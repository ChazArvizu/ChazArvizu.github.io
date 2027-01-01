export const CHESS_TIME_ZONE = 'America/Chicago'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const chicagoPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CHESS_TIME_ZONE,
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
})

function partValue(parts, type) {
  return parts.find((part) => part.type === type)?.value || ''
}

export function chicagoParts(timestampMs) {
  const parts = chicagoPartsFormatter.formatToParts(new Date(timestampMs))
  const weekday = partValue(parts, 'weekday')
  const hour = Number(partValue(parts, 'hour'))
  return {
    year: partValue(parts, 'year'),
    month: partValue(parts, 'month'),
    day: partValue(parts, 'day'),
    hour: hour === 24 ? 0 : hour,
    weekday,
    weekdayIndex: WEEKDAYS.indexOf(weekday),
  }
}

export function chicagoDateKey(timestampSeconds) {
  const parts = chicagoParts(timestampSeconds * 1000)
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function formatChicagoDateTime(timestampMs) {
  const formatted = new Intl.DateTimeFormat(undefined, {
    timeZone: CHESS_TIME_ZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestampMs))
  return `${formatted} CT`
}

export function formatChicagoAxisDate(timestampMs) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: CHESS_TIME_ZONE,
    month: 'short',
    year: '2-digit',
  }).format(new Date(timestampMs))
}

export function formatChicagoHour(hour) {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2026, 0, 1, hour)))
}

export function formatChicagoDateKey(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function formatUtcMonth(date) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    timeZone: 'UTC',
  }).format(date)
}

export function utcDateKey(date) {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
