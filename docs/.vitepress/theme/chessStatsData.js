import { parseGamesInChunks } from './chessHeatmaps'
import { chicagoParts } from './chessTime'

const USERNAME = 'hyperduck18'
const API_BASE = `https://api.chess.com/pub/player/${USERNAME}`
const CACHE_PREFIX = 'chess-stats:v3:'
const CACHE_TTL_MS = 20 * 60 * 1000
const MAX_RETRIES = 4

const DRAW_RESULTS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
])

const TIME_CLASS_KEYS = {
  rapid: 'chess_rapid',
  bullet: 'chess_bullet',
  blitz: 'chess_blitz',
  daily: 'chess_daily',
}

const ENDING_LABELS = {
  checkmated: 'Checkmate',
  resigned: 'Resignation',
  timeout: 'Timeout',
  abandoned: 'Abandoned',
  agreed: 'Draw agreed',
  repetition: 'Repetition',
  stalemate: 'Stalemate',
  insufficient: 'Insufficient material',
  '50move': '50-move rule',
  timevsinsufficient: 'Timeout vs insufficient material',
  win: 'Win',
  lose: 'Loss',
  kingofthehill: 'King of the hill',
  threecheck: 'Three-check',
  bughousepartnerlose: 'Partner lost',
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function cacheGet(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed.t !== 'number') return null
    if (Date.now() - parsed.t > CACHE_TTL_MS) return null
    return parsed.v
  } catch {
    return null
  }
}

function cacheSet(key, value) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ t: Date.now(), v: value }))
  } catch {
    // Ignore quota or private-mode failures; live data still works.
  }
}

async function fetchJson(url, { bypassCache = false, cache = true } = {}) {
  const cacheKey = url
  if (cache && !bypassCache) {
    const cached = cacheGet(cacheKey)
    if (cached) return cached
  }

  let lastError = null
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
      })
      if (response.status === 429) {
        lastError = new Error(`Chess.com rate-limited ${url}`)
        await sleep(1000 * 2 ** attempt)
        continue
      }
      if (!response.ok) {
        throw new Error(`Chess.com returned ${response.status} for ${url}`)
      }
      const data = await response.json()
      if (cache) cacheSet(cacheKey, data)
      return data
    } catch (error) {
      lastError = error
      if (attempt < MAX_RETRIES - 1) {
        await sleep(500 * 2 ** attempt)
      }
    }
  }
  throw lastError || new Error(`Failed to fetch ${url}`)
}

async function fetchArchiveGames(url, { bypassCache = false, onProgress = () => {} } = {}) {
  const cacheKey = `archive:${url}`
  if (!bypassCache) {
    const cached = cacheGet(cacheKey)
    if (cached?.length && cached.every((game) => game.lands)) return cached
  }
  const month = await fetchJson(url, { bypassCache, cache: false })
  const monthGames = Array.isArray(month?.games) ? month.games : []
  const compact = monthGames.map((game) => ({
    ...compactGame(game),
    pgn: game.pgn || '',
  }))
  await parseGamesInChunks(compact, onProgress)
  cacheSet(cacheKey, compact)
  return compact
}

function pgnHeader(pgn, name) {
  if (!pgn) return ''
  const match = pgn.match(new RegExp(`\\[${name} "([^"]*)"\\]`))
  return match ? match[1] : ''
}

function openingFromGame(game) {
  const ecoUrl = game.eco || pgnHeader(game.pgn, 'ECOUrl')
  if (ecoUrl) {
    try {
      const slug = decodeURIComponent(String(ecoUrl).split('/').filter(Boolean).pop() || '')
      if (slug && slug.toLowerCase() !== 'undefined') {
        return slug.replace(/-/g, ' ')
      }
    } catch {
      // Fall through to PGN Opening header.
    }
  }
  return pgnHeader(game.pgn, 'Opening') || 'Unknown opening'
}

function outcomeFromResult(result) {
  if (result === 'win') return 'win'
  if (DRAW_RESULTS.has(result)) return 'draw'
  return 'loss'
}

export function endingLabel(code) {
  return ENDING_LABELS[code] || (code ? code.replace(/_/g, ' ') : 'Unknown')
}

function compactGame(game) {
  const whiteName = String(game.white?.username || '').toLowerCase()
  const isWhite = whiteName === USERNAME
  const me = isWhite ? game.white : game.black
  const opponent = isWhite ? game.black : game.white
  const myResult = me?.result || ''
  const outcome = outcomeFromResult(myResult)
  const ending = outcome === 'win' ? (opponent?.result || 'win') : myResult
  const accuracyValue = game.accuracies
    ? (isWhite ? game.accuracies.white : game.accuracies.black)
    : null

  return {
    timeClass: game.time_class || 'unknown',
    endTime: Number(game.end_time) || 0,
    color: isWhite ? 'white' : 'black',
    outcome,
    rating: typeof me?.rating === 'number' ? me.rating : null,
    opening: openingFromGame(game),
    ending,
    accuracy: typeof accuracyValue === 'number' ? accuracyValue : null,
  }
}

function summarizeStats(stats) {
  const classes = ['rapid', 'bullet', 'blitz', 'daily']
  const byClass = {}
  const overall = { win: 0, loss: 0, draw: 0 }

  for (const timeClass of classes) {
    const block = stats?.[TIME_CLASS_KEYS[timeClass]]
    const record = block?.record || {}
    const win = Number(record.win) || 0
    const loss = Number(record.loss) || 0
    const draw = Number(record.draw) || 0
    overall.win += win
    overall.loss += loss
    overall.draw += draw
    byClass[timeClass] = {
      current: block?.last?.rating ?? null,
      best: block?.best?.rating ?? block?.last?.rating ?? null,
      win,
      loss,
      draw,
    }
  }

  return { byClass, overall }
}

export async function loadChessStats({
  bypassCache = false,
  onProgress = () => {},
} = {}) {
  onProgress('Loading player stats…')
  const stats = await fetchJson(`${API_BASE}/stats`, { bypassCache })

  onProgress('Loading game archives…')
  const archiveList = await fetchJson(`${API_BASE}/games/archives`, { bypassCache })
  const archives = Array.isArray(archiveList?.archives) ? archiveList.archives : []

  const games = []
  for (let i = 0; i < archives.length; i++) {
    onProgress(`Loading archive ${i + 1} of ${archives.length}…`)
    const monthGames = await fetchArchiveGames(archives[i], {
      bypassCache,
      onProgress: (message) => onProgress(`${message} Archive ${i + 1} of ${archives.length}.`),
    })
    games.push(...monthGames)
  }

  games.sort((a, b) => a.endTime - b.endTime)

  return {
    stats: summarizeStats(stats),
    games,
    archiveCount: archives.length,
    fetchedAt: Date.now(),
  }
}

export function filterGames(games, timeClass) {
  if (!timeClass || timeClass === 'all') return games
  return games.filter((game) => game.timeClass === timeClass)
}

export function recordFromGames(games) {
  const record = { win: 0, loss: 0, draw: 0, games: games.length }
  for (const game of games) {
    record[game.outcome] += 1
  }
  return record
}

export function resultsByColor(games) {
  const empty = () => ({ win: 0, loss: 0, draw: 0, games: 0 })
  const byColor = { white: empty(), black: empty() }
  for (const game of games) {
    const bucket = byColor[game.color]
    if (!bucket) continue
    bucket[game.outcome] += 1
    bucket.games += 1
  }
  return byColor
}

export function ratingSeries(games) {
  const series = {
    rapid: [],
    bullet: [],
    blitz: [],
    daily: [],
  }
  for (const game of games) {
    if (game.rating == null || !game.endTime) continue
    const point = { x: game.endTime * 1000, y: game.rating }
    if (series[game.timeClass]) series[game.timeClass].push(point)
  }
  return series
}

export function topOpenings(games, { limit = 10 } = {}) {
  const minGames = games.length < 20 ? 1 : 5
  const counts = new Map()
  for (const game of games) {
    const name = game.opening || 'Unknown opening'
    const entry = counts.get(name) || { name, games: 0, win: 0, loss: 0, draw: 0 }
    entry.games += 1
    entry[game.outcome] += 1
    counts.set(name, entry)
  }

  return [...counts.values()]
    .filter((entry) => entry.games >= minGames)
    .sort((a, b) => b.games - a.games || b.win / b.games - a.win / a.games)
    .slice(0, limit)
    .map((entry) => ({
      ...entry,
      winRate: entry.games ? entry.win / entry.games : 0,
      minGames,
    }))
}

export function resultsByHour(games) {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    win: 0,
    loss: 0,
    draw: 0,
    games: 0,
  }))
  for (const game of games) {
    if (!game.endTime) continue
    const hour = chicagoParts(game.endTime * 1000).hour
    buckets[hour][game.outcome] += 1
    buckets[hour].games += 1
  }
  return buckets
}

export function resultsByWeekday(games) {
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const buckets = labels.map((label) => ({
    label,
    win: 0,
    loss: 0,
    draw: 0,
    games: 0,
  }))
  for (const game of games) {
    if (!game.endTime) continue
    const day = chicagoParts(game.endTime * 1000).weekdayIndex
    buckets[day][game.outcome] += 1
    buckets[day].games += 1
  }
  return buckets
}

export function endingsBreakdown(games) {
  const counts = new Map()
  for (const game of games) {
    const label = endingLabel(game.ending)
    counts.set(label, (counts.get(label) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
}

export function averageAccuracy(games) {
  const values = games
    .map((game) => game.accuracy)
    .filter((value) => typeof value === 'number')
  if (!values.length) return null
  const sum = values.reduce((total, value) => total + value, 0)
  return {
    average: sum / values.length,
    games: values.length,
  }
}

export function formatPercent(value) {
  return `${Math.round(value * 1000) / 10}%`
}

export { USERNAME }
