import { chicagoDateKey, formatUtcMonth, utcDateKey } from './chessTime'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const PIECES = ['p', 'n', 'b', 'r', 'q', 'k']

let ChessCtor = null

async function getChess() {
  if (!ChessCtor) {
    const mod = await import('chess.js')
    ChessCtor = mod.Chess
  }
  return ChessCtor
}

function yieldToMain() {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => resolve(), { timeout: 40 })
    } else {
      setTimeout(resolve, 0)
    }
  })
}

export function emptyLands() {
  return { p: {}, n: {}, b: {}, r: {}, q: {}, k: {} }
}

export function parseOwnDestinations(Chess, pgn, color) {
  const lands = emptyLands()
  if (!pgn) return lands
  try {
    const chess = new Chess()
    chess.loadPgn(pgn)
    const myColor = color === 'white' ? 'w' : 'b'
    for (const move of chess.history({ verbose: true })) {
      if (move.color !== myColor || !lands[move.piece]) continue
      lands[move.piece][move.to] = (lands[move.piece][move.to] || 0) + 1
    }
  } catch {
    // Skip games whose PGN cannot be replayed.
  }
  return lands
}

export async function parseGamesInChunks(games, onProgress = () => {}) {
  const pending = games.filter((game) => !game.lands)
  if (!pending.length) return games
  const Chess = await getChess()
  const batchSize = 20
  for (let i = 0; i < pending.length; i += batchSize) {
    const slice = pending.slice(i, i + batchSize)
    for (const game of slice) {
      game.lands = parseOwnDestinations(Chess, game.pgn, game.color)
      delete game.pgn
    }
    onProgress(`Parsing moves ${Math.min(i + batchSize, pending.length)} of ${pending.length}…`)
    await yieldToMain()
  }
  return games
}

function squareName(fileIndex, rankIndex) {
  return `${FILES[fileIndex]}${rankIndex + 1}`
}

export function aggregateSquareCounts(games, { piece = 'all', color = 'both' } = {}) {
  const counts = Array.from({ length: 64 }, () => 0)
  let total = 0
  for (const game of games) {
    if (color !== 'both' && game.color !== color) continue
    const lands = game.lands || emptyLands()
    const pieceKeys = piece === 'all' ? PIECES : [piece]
    for (const pieceKey of pieceKeys) {
      const squares = lands[pieceKey] || {}
      for (const [square, count] of Object.entries(squares)) {
        const fileIndex = FILES.indexOf(square[0])
        const rankIndex = Number(square[1]) - 1
        if (fileIndex < 0 || rankIndex < 0 || rankIndex > 7) continue
        const index = rankIndex * 8 + fileIndex
        counts[index] += count
        total += count
      }
    }
  }
  return { counts, total, max: Math.max(0, ...counts) }
}

export function boardSquares({ flipped = false } = {}) {
  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1]
  const files = flipped ? [...FILES].reverse() : FILES
  const squares = []
  for (const rank of ranks) {
    for (const file of files) {
      squares.push({
        square: `${file}${rank}`,
        file,
        rank,
        dark: (FILES.indexOf(file) + rank) % 2 === 0,
      })
    }
  }
  return { squares, files, ranks }
}

function weekContaining(weeks, dateKey) {
  return weeks.findIndex((week) => week.some((day) => day.date === dateKey))
}

function nextMonth(year, month) {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 }
}

// Label the column that contains the 1st of each month. The first month is
// pinned to the left edge when the range starts after the 1st. Labels closer
// than 2 columns are resolved by shifting the newer label right, or by keeping
// the newer label when there is no room.
function monthLabels(weeks, firstKey, lastKey) {
  const labels = [{
    label: formatUtcMonth(parseDateKey(firstKey)),
    week: 0,
  }]

  let year = Number(firstKey.slice(0, 4))
  let month = Number(firstKey.slice(5, 7))
  const lastYear = Number(lastKey.slice(0, 4))
  const lastMonth = Number(lastKey.slice(5, 7))
  ;({ year, month } = nextMonth(year, month))

  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    const firstOfMonth = `${year}-${String(month).padStart(2, '0')}-01`
    const week = weekContaining(weeks, firstOfMonth)
    if (week >= 0) {
      labels.push({
        label: formatUtcMonth(parseDateKey(firstOfMonth)),
        week,
      })
    }
    ;({ year, month } = nextMonth(year, month))
  }

  const minGap = 2
  const kept = []
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i]
    const previous = kept[kept.length - 1]
    if (!previous || label.week - previous.week >= minGap) {
      kept.push({ ...label })
      continue
    }
    const shifted = previous.week + minGap
    const nextWeek = labels[i + 1]?.week ?? weeks.length
    if (shifted < weeks.length && shifted < nextWeek) {
      kept.push({ ...label, week: shifted })
    } else {
      kept[kept.length - 1] = { ...label }
    }
  }
  return kept
}

function parseDateKey(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function addDays(date, amount) {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + amount)
  return next
}

function lastRatedGame(dayGames) {
  for (let i = dayGames.length - 1; i >= 0; i--) {
    if (dayGames[i].rating != null) return dayGames[i]
  }
  return null
}

function firstRatedGame(dayGames) {
  return dayGames.find((game) => game.rating != null) || null
}

// Daily rating change is the rating after the last game of the day minus the
// rating after the most recent earlier game in the same time class. Chess.com
// stores the rating after each game, and the PGN Elo matches that same number,
// so the rating before the first game of a time class is not in the archive.
// That first day therefore starts from the rating after the first game.
export function dailyRatingChanges(games) {
  const byDay = new Map()
  const ordered = games
    .filter((game) => game.endTime)
    .slice()
    .sort((a, b) => a.endTime - b.endTime)

  for (const game of ordered) {
    const key = chicagoDateKey(game.endTime)
    const bucket = byDay.get(key) || {
      date: key,
      games: 0,
      win: 0,
      loss: 0,
      draw: 0,
      ratingChange: 0,
      byClass: {},
    }
    bucket.games += 1
    if (bucket[game.outcome] != null) bucket[game.outcome] += 1
    const timeClass = game.timeClass || 'unknown'
    if (!bucket.byClass[timeClass]) bucket.byClass[timeClass] = []
    bucket.byClass[timeClass].push(game)
    byDay.set(key, bucket)
  }

  const previousRating = {}
  for (const key of [...byDay.keys()].sort()) {
    const bucket = byDay.get(key)
    let change = 0
    for (const [timeClass, dayGames] of Object.entries(bucket.byClass)) {
      const endGame = lastRatedGame(dayGames)
      if (!endGame) continue
      const baseline = previousRating[timeClass] ?? firstRatedGame(dayGames)?.rating
      if (baseline != null) change += endGame.rating - baseline
      previousRating[timeClass] = endGame.rating
    }
    bucket.ratingChange = change
    delete bucket.byClass
  }

  return byDay
}

export function buildCalendar(games) {
  if (!games.length) {
    return { weeks: [], months: [], maxGames: 0, maxAbsRating: 0 }
  }

  const byDay = dailyRatingChanges(games)

  const keys = [...byDay.keys()].sort()
  const start = parseDateKey(keys[0])
  const end = parseDateKey(keys[keys.length - 1])
  start.setUTCDate(start.getUTCDate() - start.getUTCDay())
  end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()))

  const weeks = []
  let cursor = new Date(start)
  while (cursor <= end) {
    const days = []
    for (let i = 0; i < 7; i++) {
      const key = utcDateKey(cursor)
      const inRange = cursor >= parseDateKey(keys[0]) && cursor <= parseDateKey(keys[keys.length - 1])
      days.push({
        date: key,
        inRange,
        ...(byDay.get(key) || { games: 0, win: 0, loss: 0, draw: 0, ratingChange: 0 }),
      })
      cursor = addDays(cursor, 1)
    }
    weeks.push(days)
  }

  const months = monthLabels(weeks, keys[0], keys[keys.length - 1])

  const values = [...byDay.values()]
  return {
    weeks,
    months,
    maxGames: Math.max(0, ...values.map((day) => day.games)),
    maxAbsRating: Math.max(0, ...values.map((day) => Math.abs(day.ratingChange))),
  }
}

export { FILES, PIECES }
