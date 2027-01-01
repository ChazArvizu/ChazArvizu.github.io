<template>
  <div class="calendar-heatmap">
    <div class="filters" role="tablist" aria-label="Calendar metric">
      <button
        type="button"
        :class="{ active: metric === 'games' }"
        @click="metric = 'games'"
      >
        Games played
      </button>
      <button
        type="button"
        :class="{ active: metric === 'rating' }"
        @click="metric = 'rating'"
      >
        Net rating change
      </button>
    </div>

    <div class="scroll">
      <div class="chart" :style="{ '--weeks': calendar.weeks.length }">
        <div class="month-row">
          <span
            v-for="month in calendar.months"
            :key="`${month.label}-${month.week}`"
            class="month-label"
            :style="{ left: `calc(2.2rem + ${month.week * 14}px)` }"
          >
            {{ month.label }}
          </span>
        </div>
        <div class="body">
          <div class="weekdays" aria-hidden="true">
            <span v-for="label in weekdayLabels" :key="label">{{ label }}</span>
          </div>
          <div class="weeks">
            <div v-for="(week, weekIndex) in calendar.weeks" :key="weekIndex" class="week">
              <button
                v-for="day in week"
                :key="day.date"
                type="button"
                class="cell"
                :class="{ empty: !day.inRange }"
                :style="{ background: cellColor(day) }"
                :aria-label="tooltipText(day)"
                :disabled="!day.inRange"
                @mouseenter="activeDay = day"
                @mouseleave="activeDay = pinnedDay"
                @focus="activeDay = day"
                @click="pinnedDay = day; activeDay = day"
              ></button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="legend" aria-hidden="true">
      <template v-if="metric === 'games'">
        <span>Fewer</span>
        <span v-for="step in 5" :key="step" class="swatch" :style="{ background: gamesColor(step / 5) }"></span>
        <span>More</span>
      </template>
      <template v-else>
        <span>Losses</span>
        <span class="swatch" :style="{ background: ratingColor(-1) }"></span>
        <span class="swatch" :style="{ background: 'var(--vp-c-divider)' }"></span>
        <span class="swatch" :style="{ background: ratingColor(1) }"></span>
        <span>Gains</span>
      </template>
    </div>

    <p class="tooltip" role="status">
      {{ activeDay?.inRange ? tooltipText(activeDay) : 'Hover or tap a day for games, record, and rating change.' }}
    </p>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { buildCalendar } from '../chessHeatmaps'

const props = defineProps({
  games: { type: Array, default: () => [] },
  themeTick: { type: Number, default: 0 },
})

const metric = ref('games')
const pinnedDay = ref(null)
const activeDay = ref(null)
const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const calendar = computed(() => buildCalendar(props.games))

function cssVar(name, fallback) {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

function mix(from, to, amount) {
  const parse = (value) => {
    const hex = value.replace('#', '')
    if (!/^[0-9a-fA-F]{3,6}$/.test(hex)) return null
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  }
  const a = parse(from)
  const b = parse(to)
  if (!a || !b) return to
  return `rgb(${a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount)).join(', ')})`
}

function gamesColor(amount) {
  const dark = document.documentElement.classList.contains('dark')
  return mix(
    cssVar('--vp-c-bg', dark ? '#1b1b1f' : '#ffffff'),
    dark ? '#4ade80' : '#15803d',
    Math.max(0.12, amount),
  )
}

function ratingColor(amount) {
  const dark = document.documentElement.classList.contains('dark')
  if (amount === 0) return cssVar('--vp-c-bg-soft', dark ? '#161618' : '#f6f6f7')
  if (amount > 0) return mix(cssVar('--vp-c-bg-soft', '#f6f6f7'), dark ? '#4ade80' : '#15803d', Math.min(1, amount))
  return mix(cssVar('--vp-c-bg-soft', '#f6f6f7'), dark ? '#f87171' : '#b91c1c', Math.min(1, Math.abs(amount)))
}

function cellColor(day) {
  void props.themeTick
  if (!day.inRange) return 'transparent'
  if (metric.value === 'games') {
    if (!day.games) return cssVar('--vp-c-bg-soft', '#f6f6f7')
    return gamesColor(day.games / (calendar.value.maxGames || 1))
  }
  if (!day.games) return cssVar('--vp-c-bg-soft', '#f6f6f7')
  const maxAbs = calendar.value.maxAbsRating || 1
  return ratingColor(day.ratingChange / maxAbs)
}

function tooltipText(day) {
  if (!day?.inRange) return ''
  const date = new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const change = day.ratingChange > 0 ? `+${day.ratingChange}` : `${day.ratingChange}`
  return `${date}: ${day.games} games, ${day.win}W / ${day.loss}L / ${day.draw}D, rating ${change}`
}
</script>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0.4rem 0 0.7rem;
}

.filters button {
  appearance: none;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-radius: 999px;
  padding: 0.3rem 0.7rem;
  cursor: pointer;
}

.filters button.active {
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  color: #fff;
}

.scroll {
  overflow-x: auto;
  padding-bottom: 0.25rem;
}

.chart {
  min-width: max(100%, calc(var(--weeks) * 14px + 2.4rem));
}

.month-row {
  position: relative;
  height: 1.1rem;
  margin-bottom: 0.15rem;
  color: var(--vp-c-text-2);
  font-size: 0.7rem;
}

.month-label {
  position: absolute;
  top: 0;
  white-space: nowrap;
}

.body {
  display: grid;
  grid-template-columns: 2.2rem 1fr;
  gap: 2px;
}

.weekdays {
  display: grid;
  grid-template-rows: repeat(7, 12px);
  gap: 2px;
  color: var(--vp-c-text-2);
  font-size: 0.65rem;
  align-items: center;
}

.weeks {
  display: grid;
  grid-template-columns: repeat(var(--weeks), 12px);
  gap: 2px;
}

.week {
  display: grid;
  grid-template-rows: repeat(7, 12px);
  gap: 2px;
}

.cell {
  appearance: none;
  border: 0;
  padding: 0;
  width: 12px;
  height: 12px;
  border-radius: 2px;
  background: var(--vp-c-bg-soft);
  cursor: pointer;
}

.cell.empty {
  cursor: default;
}

.legend {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.65rem;
  color: var(--vp-c-text-2);
  font-size: 0.8rem;
}

.swatch {
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 2px;
  border: 1px solid var(--vp-c-divider);
}

.tooltip {
  margin: 0.5rem 0 0;
  color: var(--vp-c-text-1);
  font-size: 0.9rem;
}

@media (max-width: 420px) {
  .chart {
    min-width: calc(var(--weeks) * 13px + 2.4rem);
  }
}
</style>
