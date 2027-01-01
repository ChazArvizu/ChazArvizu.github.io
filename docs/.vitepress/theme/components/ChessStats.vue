<template>
  <div class="chess-stats">
    <div v-if="status === 'loading'" class="status-card" role="status">
      <div class="spinner" aria-hidden="true"></div>
      <p>{{ progress }}</p>
    </div>

    <div v-else-if="status === 'error'" class="status-card error" role="alert">
      <p>Could not load Chess.com games right now.</p>
      <p class="muted">{{ errorMessage }}</p>
      <button type="button" class="retry" @click="reload(true)">Retry</button>
    </div>

    <template v-else-if="payload">
      <section class="stat-grid" aria-label="Ratings and records by time class">
        <article
          v-for="card in ratingCards"
          :key="card.key"
          class="stat-card"
          :class="{ active: timeClass === card.key }"
        >
          <h3>{{ card.label }}</h3>
          <p class="rating">{{ card.current ?? '—' }}</p>
          <p class="muted">Best {{ card.best ?? '—' }}</p>
          <p class="record">{{ card.win }}W / {{ card.loss }}L / {{ card.draw }}D</p>
        </article>
      </section>

      <section class="overall-card">
        <div>
          <p class="muted">Overall record</p>
          <p class="overall-record">
            {{ payload.stats.overall.win }} wins ·
            {{ payload.stats.overall.loss }} losses ·
            {{ payload.stats.overall.draw }} draws
          </p>
        </div>
        <p v-if="accuracy" class="accuracy">
          Average accuracy {{ accuracy.average.toFixed(1) }}
          <span class="muted">({{ accuracy.games }} analyzed games)</span>
        </p>
      </section>

      <div class="filters" role="tablist" aria-label="Time class filter">
        <button
          v-for="option in timeClassOptions"
          :key="option.value"
          type="button"
          role="tab"
          :aria-selected="timeClass === option.value"
          :class="{ active: timeClass === option.value }"
          @click="timeClass = option.value"
        >
          {{ option.label }}
        </button>
      </div>

      <p class="filter-summary muted">
        Showing {{ filteredGames.length }} {{ timeClassLabel }} games.
        Times are shown in Central Time (CT).
      </p>

      <section class="panel">
        <h3>Rating over time</h3>
        <div class="chart-wrap">
          <canvas ref="ratingCanvas" aria-label="Rating over time chart"></canvas>
        </div>
      </section>

      <section class="panel">
        <h3>Games by day</h3>
        <CalendarHeatmap :games="filteredGames" :theme-tick="themeTick" />
      </section>

      <section class="panel">
        <h3>Where pieces land</h3>
        <SquareHeatmap :games="filteredGames" :theme-tick="themeTick" />
      </section>

      <section class="panel">
        <h3>Results by color</h3>
        <div class="chart-wrap short">
          <canvas ref="colorCanvas" aria-label="Results by color chart"></canvas>
        </div>
      </section>

      <section class="panel">
        <h3>Top openings</h3>
        <p v-if="openings.length" class="muted">
          Openings with at least {{ openings[0].minGames }} games, ranked by games played.
        </p>
        <p v-else class="muted">Not enough games in this filter to rank openings.</p>
        <div v-if="openings.length" class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Opening</th>
                <th>Games</th>
                <th>Win rate</th>
                <th>W-L-D</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="opening in openings" :key="opening.name">
                <td class="opening-name">{{ opening.name }}</td>
                <td class="nowrap">{{ opening.games }}</td>
                <td class="nowrap">{{ formatPercent(opening.winRate) }}</td>
                <td class="nowrap">{{ opening.win }}-{{ opening.loss }}-{{ opening.draw }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel-grid">
        <div class="panel">
          <h3>Results by time of day</h3>
          <div class="chart-wrap short">
            <canvas ref="hourCanvas" aria-label="Results by time of day chart"></canvas>
          </div>
        </div>
        <div class="panel">
          <h3>Results by day of week</h3>
          <div class="chart-wrap short">
            <canvas ref="weekdayCanvas" aria-label="Results by day of week chart"></canvas>
          </div>
        </div>
      </section>

      <section class="panel">
        <h3>How games ended</h3>
        <div class="chart-wrap">
          <canvas ref="endingCanvas" aria-label="How games ended chart"></canvas>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  averageAccuracy,
  endingsBreakdown,
  filterGames,
  formatPercent,
  loadChessStats,
  ratingSeries,
  resultsByColor,
  resultsByHour,
  resultsByWeekday,
  topOpenings,
} from '../chessStatsData'
import { formatChicagoAxisDate, formatChicagoDateTime, formatChicagoHour } from '../chessTime'
import CalendarHeatmap from './CalendarHeatmap.vue'
import SquareHeatmap from './SquareHeatmap.vue'

const timeClassOptions = [
  { value: 'rapid', label: 'Rapid' },
  { value: 'bullet', label: 'Bullet' },
  { value: 'blitz', label: 'Blitz' },
  { value: 'daily', label: 'Daily' },
  { value: 'all', label: 'All' },
]

const status = ref('loading')
const progress = ref('Loading Chess.com games…')
const errorMessage = ref('')
const payload = ref(null)
const timeClass = ref('rapid')
const themeTick = ref(0)

const ratingCanvas = ref(null)
const colorCanvas = ref(null)
const hourCanvas = ref(null)
const weekdayCanvas = ref(null)
const endingCanvas = ref(null)

let Chart = null
let charts = []
let themeObserver = null
let resizeObserver = null

const filteredGames = computed(() => filterGames(payload.value?.games || [], timeClass.value))
const openings = computed(() => topOpenings(filteredGames.value))
const accuracy = computed(() => averageAccuracy(filteredGames.value))
const timeClassLabel = computed(() => {
  const option = timeClassOptions.find((item) => item.value === timeClass.value)
  return option ? option.label.toLowerCase() : 'selected'
})
const ratingCards = computed(() => {
  const byClass = payload.value?.stats?.byClass || {}
  return [
    { key: 'rapid', label: 'Rapid', ...byClass.rapid },
    { key: 'bullet', label: 'Bullet', ...byClass.bullet },
    { key: 'blitz', label: 'Blitz', ...byClass.blitz },
    { key: 'daily', label: 'Daily', ...byClass.daily },
  ]
})

onMounted(async () => {
  const chartModule = await import('chart.js/auto')
  Chart = chartModule.default
  themeObserver = new MutationObserver(() => {
    themeTick.value += 1
    if (payload.value) renderCharts()
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  resizeObserver = new ResizeObserver(() => {
    charts.forEach((chart) => chart.resize())
  })
  await reload(false)
})

onBeforeUnmount(() => {
  destroyCharts()
  if (themeObserver) themeObserver.disconnect()
  if (resizeObserver) resizeObserver.disconnect()
})

watch(timeClass, async () => {
  if (status.value !== 'ready') return
  await nextTick()
  renderCharts()
})

async function reload(bypassCache) {
  status.value = 'loading'
  errorMessage.value = ''
  progress.value = 'Loading Chess.com games…'
  destroyCharts()
  try {
    payload.value = await loadChessStats({
      bypassCache,
      onProgress: (message) => {
        progress.value = message
      },
    })
    status.value = 'ready'
    await nextTick()
    observeChartWraps()
    renderCharts()
  } catch (error) {
    payload.value = null
    status.value = 'error'
    errorMessage.value = error?.message || 'The Chess.com API request failed.'
  }
}

function observeChartWraps() {
  if (!resizeObserver) return
  resizeObserver.disconnect()
  const wraps = document.querySelectorAll('.chess-stats .chart-wrap')
  wraps.forEach((wrap) => resizeObserver.observe(wrap))
}

function cssVar(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function themeColors() {
  const dark = document.documentElement.classList.contains('dark')
  return {
    text: cssVar('--vp-c-text-1', dark ? '#e2e8f0' : '#1f2937'),
    muted: cssVar('--vp-c-text-2', dark ? '#94a3b8' : '#4b5563'),
    grid: cssVar('--vp-c-divider', dark ? '#334155' : '#e5e7eb'),
    tooltipBg: cssVar('--vp-c-bg', dark ? '#1b1b1f' : '#ffffff'),
    brand: cssVar('--vp-c-brand-1', '#3A8DFF'),
    win: dark ? '#4ade80' : '#15803d',
    loss: dark ? '#f87171' : '#b91c1c',
    draw: dark ? '#fbbf24' : '#b45309',
    white: dark ? '#e2e8f0' : '#334155',
    black: dark ? '#818cf8' : '#4338ca',
    series: {
      rapid: cssVar('--vp-c-brand-1', '#3A8DFF'),
      bullet: dark ? '#fb7185' : '#e11d48',
      blitz: dark ? '#fbbf24' : '#d97706',
      daily: dark ? '#34d399' : '#059669',
    },
    doughnut: dark
      ? ['#60a5fa', '#f87171', '#fbbf24', '#34d399', '#c084fc', '#fb7185', '#38bdf8', '#a3e635']
      : ['#2563eb', '#dc2626', '#d97706', '#059669', '#7c3aed', '#e11d48', '#0284c7', '#65a30d'],
  }
}

function destroyCharts() {
  charts.forEach((chart) => chart.destroy())
  charts = []
}

function baseOptions(colors, extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: colors.text, boxWidth: 12 },
      },
      tooltip: {
        titleColor: colors.text,
        bodyColor: colors.text,
        backgroundColor: colors.tooltipBg,
        borderColor: colors.grid,
        borderWidth: 1,
      },
    },
    scales: extra.scales,
    ...extra,
  }
}

function axisStyle(colors) {
  return {
    ticks: { color: colors.muted, maxRotation: 0, autoSkip: true },
    grid: { color: colors.grid },
  }
}

function makeChart(canvas, config) {
  if (!canvas || !Chart) return
  const chart = new Chart(canvas, config)
  charts.push(chart)
}

function formatChartTime(timestamp) {
  return formatChicagoDateTime(timestamp)
}

function hourLabel(hour) {
  return formatChicagoHour(hour)
}

function stackedBarConfig(labels, buckets, colors) {
  return {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Wins', data: buckets.map((item) => item.win), backgroundColor: colors.win },
        { label: 'Losses', data: buckets.map((item) => item.loss), backgroundColor: colors.loss },
        { label: 'Draws', data: buckets.map((item) => item.draw), backgroundColor: colors.draw },
      ],
    },
    options: {
      ...baseOptions(colors),
      scales: {
        x: { ...axisStyle(colors), stacked: true },
        y: { ...axisStyle(colors), stacked: true, beginAtZero: true, ticks: { ...axisStyle(colors).ticks, precision: 0 } },
      },
    },
  }
}

function renderCharts() {
  if (!Chart || !payload.value) return
  destroyCharts()
  const colors = themeColors()
  const games = filteredGames.value
  const series = ratingSeries(timeClass.value === 'all' ? payload.value.games : games)
  const ratingDatasets = Object.entries(series)
    .filter(([key, points]) => points.length && (timeClass.value === 'all' || key === timeClass.value))
    .map(([key, points]) => ({
      label: key[0].toUpperCase() + key.slice(1),
      data: points,
      borderColor: colors.series[key],
      backgroundColor: colors.series[key],
      pointRadius: points.length > 80 ? 0 : 2,
      pointHoverRadius: 4,
      borderWidth: 2,
      tension: 0.2,
    }))

  makeChart(ratingCanvas.value, {
    type: 'line',
    data: { datasets: ratingDatasets },
    options: {
      ...baseOptions(colors),
      parsing: false,
      plugins: {
        ...baseOptions(colors).plugins,
        tooltip: {
          ...baseOptions(colors).plugins.tooltip,
          callbacks: {
            title(items) {
              const timestamp = items[0]?.parsed?.x
              return timestamp == null ? '' : formatChartTime(timestamp)
            },
          },
        },
      },
      scales: {
        x: {
          type: 'linear',
          ...axisStyle(colors),
          ticks: {
            ...axisStyle(colors).ticks,
            callback: (value) => formatChicagoAxisDate(value),
          },
        },
        y: {
          ...axisStyle(colors),
          ticks: { ...axisStyle(colors).ticks, precision: 0 },
        },
      },
    },
  })

  const byColor = resultsByColor(games)
  makeChart(colorCanvas.value, {
    type: 'bar',
    data: {
      labels: ['White', 'Black'],
      datasets: [
        { label: 'Wins', data: [byColor.white.win, byColor.black.win], backgroundColor: colors.win },
        { label: 'Losses', data: [byColor.white.loss, byColor.black.loss], backgroundColor: colors.loss },
        { label: 'Draws', data: [byColor.white.draw, byColor.black.draw], backgroundColor: colors.draw },
      ],
    },
    options: {
      ...baseOptions(colors),
      scales: {
        x: axisStyle(colors),
        y: { ...axisStyle(colors), beginAtZero: true, ticks: { ...axisStyle(colors).ticks, precision: 0 } },
      },
    },
  })

  const hours = resultsByHour(games)
  makeChart(hourCanvas.value, stackedBarConfig(
    hours.map((item) => hourLabel(item.hour)),
    hours,
    colors,
  ))

  const weekdays = resultsByWeekday(games)
  makeChart(weekdayCanvas.value, stackedBarConfig(
    weekdays.map((item) => item.label),
    weekdays,
    colors,
  ))

  const endings = endingsBreakdown(games)
  makeChart(endingCanvas.value, {
    type: 'doughnut',
    data: {
      labels: endings.map((item) => item.label),
      datasets: [{
        data: endings.map((item) => item.count),
        backgroundColor: endings.map((_, index) => colors.doughnut[index % colors.doughnut.length]),
        borderColor: cssVar('--vp-c-bg', '#ffffff'),
        borderWidth: 2,
      }],
    },
    options: {
      ...baseOptions(colors),
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: colors.text, boxWidth: 12 },
        },
      },
    },
  })
}
</script>

<style scoped>
.chess-stats {
  margin: 1rem 0 2rem;
  max-width: 100%;
  overflow-x: hidden;
}

.status-card,
.stat-card,
.overall-card,
.panel {
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  border-radius: 12px;
}

.status-card {
  display: grid;
  justify-items: center;
  gap: 0.75rem;
  padding: 2rem 1rem;
  text-align: center;
}

.status-card.error {
  border-color: var(--vp-c-danger-1, #b91c1c);
}

.spinner {
  width: 2rem;
  height: 2rem;
  border: 3px solid var(--vp-c-divider);
  border-top-color: var(--vp-c-brand-1);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.retry,
.filters button {
  appearance: none;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-radius: 999px;
  padding: 0.4rem 0.9rem;
  cursor: pointer;
}

.retry {
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  color: #fff;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.stat-card,
.overall-card,
.panel {
  padding: 0.9rem 1rem;
}

.stat-card.active {
  border-color: var(--vp-c-brand-1);
}

.stat-card h3,
.panel h3 {
  margin: 0 0 0.35rem;
  font-size: 0.95rem;
}

.rating {
  margin: 0;
  font-size: 1.7rem;
  font-weight: 700;
  line-height: 1.1;
}

.record,
.overall-record,
.accuracy,
.filter-summary,
.muted {
  margin: 0.25rem 0 0;
}

.record {
  font-size: 0.82rem;
  white-space: nowrap;
}

.muted {
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
}

.overall-card {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: center;
  margin-top: 0.75rem;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 1rem 0 0.5rem;
}

.filters button.active {
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  color: #fff;
}

.panel,
.panel-grid {
  margin-top: 0.9rem;
}

.panel,
.panel-grid,
.panel-grid > *,
.chart-wrap {
  min-width: 0;
  max-width: 100%;
}

.panel-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.9rem;
}

.chart-wrap {
  position: relative;
  width: 100%;
  height: 280px;
  margin-top: 0.5rem;
}

.chart-wrap canvas {
  max-width: 100%;
}

.chart-wrap.short {
  height: 240px;
}

.table-wrap {
  overflow-x: auto;
  margin-top: 0.6rem;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
}

th,
td {
  text-align: left;
  padding: 0.45rem 0.4rem;
  border-bottom: 1px solid var(--vp-c-divider);
}

th {
  color: var(--vp-c-text-2);
  font-weight: 600;
}

.opening-name {
  width: 100%;
}

.nowrap {
  white-space: nowrap;
}

@media (max-width: 720px) {
  .stat-grid,
  .panel-grid {
    grid-template-columns: 1fr 1fr;
  }

  .overall-card {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 640px) {
  .panel-grid {
    grid-template-columns: 1fr;
  }

  table {
    font-size: 0.8rem;
  }

  th,
  td {
    padding: 0.32rem 0.28rem;
  }
}

@media (max-width: 420px) {
  .stat-grid {
    grid-template-columns: 1fr;
  }

  .chart-wrap,
  .chart-wrap.short {
    height: 220px;
  }
}
</style>
