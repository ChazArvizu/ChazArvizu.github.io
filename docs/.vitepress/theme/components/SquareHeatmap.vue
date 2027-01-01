<template>
  <div class="square-heatmap">
    <div class="toggle-row">
      <div class="filters" role="tablist" aria-label="Piece filter">
        <button
          v-for="option in pieceOptions"
          :key="option.value"
          type="button"
          :class="{ active: piece === option.value }"
          @click="piece = option.value"
        >
          {{ option.label }}
        </button>
      </div>
      <div class="filters" role="tablist" aria-label="Color filter">
        <button
          v-for="option in colorOptions"
          :key="option.value"
          type="button"
          :class="{ active: color === option.value }"
          @click="color = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <p class="muted">
      Destination squares of HyperDuck18's own moves
      <span v-if="aggregate.total"> · {{ aggregate.total }} landings</span>
    </p>

    <div class="board-wrap">
      <div class="rank-labels" aria-hidden="true">
        <span v-for="rank in board.ranks" :key="`rank-${rank}`">{{ rank }}</span>
      </div>
      <div class="board" role="grid" aria-label="Piece destination heatmap">
        <button
          v-for="cell in board.squares"
          :key="cell.square"
          type="button"
          class="sq"
          :class="{ dark: cell.dark }"
          :style="{ background: squareColor(cell.square) }"
          :aria-label="tooltipText(cell.square)"
          @mouseenter="hoverSquare = cell.square"
          @mouseleave="hoverSquare = ''"
          @focus="hoverSquare = cell.square"
          @blur="hoverSquare = ''"
          @click="pinnedSquare = pinnedSquare === cell.square ? '' : cell.square"
        >
        </button>
      </div>
      <div class="file-labels" aria-hidden="true">
        <span v-for="file in board.files" :key="`file-${file}`">{{ file }}</span>
      </div>
    </div>

    <div class="legend" aria-hidden="true">
      <span>Fewer</span>
      <span class="swatch" v-for="step in 5" :key="step" :style="{ background: legendColor(step) }"></span>
      <span>More</span>
    </div>

    <p class="tooltip" role="status">
      {{ activeSquare ? tooltipText(activeSquare) : 'Hover or tap a square for the landing count.' }}
    </p>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { aggregateSquareCounts, boardSquares } from '../chessHeatmaps'

const props = defineProps({
  games: { type: Array, default: () => [] },
  themeTick: { type: Number, default: 0 },
})

const pieceOptions = [
  { value: 'all', label: 'All' },
  { value: 'p', label: 'Pawn' },
  { value: 'n', label: 'Knight' },
  { value: 'b', label: 'Bishop' },
  { value: 'r', label: 'Rook' },
  { value: 'q', label: 'Queen' },
  { value: 'k', label: 'King' },
]

const colorOptions = [
  { value: 'white', label: 'As White' },
  { value: 'black', label: 'As Black' },
  { value: 'both', label: 'Both' },
]

const piece = ref('all')
const color = ref('both')
const hoverSquare = ref('')
const pinnedSquare = ref('')

const flipped = computed(() => color.value === 'black')
const board = computed(() => boardSquares({ flipped: flipped.value }))
const aggregate = computed(() => aggregateSquareCounts(props.games, {
  piece: piece.value,
  color: color.value,
}))
const activeSquare = computed(() => pinnedSquare.value || hoverSquare.value)

function countFor(square) {
  const fileIndex = square.charCodeAt(0) - 97
  const rankIndex = Number(square[1]) - 1
  return aggregate.value.counts[rankIndex * 8 + fileIndex] || 0
}

function parseColor(value) {
  const hex = value.replace('#', '')
  if (/^[0-9a-fA-F]{3}$/.test(hex) || /^[0-9a-fA-F]{6}$/.test(hex)) {
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  }
  const rgb = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null
}

function mix(from, to, amount) {
  const a = parseColor(from)
  const b = parseColor(to)
  if (!a || !b) return to
  return `rgb(${a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount)).join(', ')})`
}

function cssVar(name, fallback) {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

function heatColor(amount) {
  const dark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  const from = cssVar('--vp-c-bg-soft', dark ? '#1e293b' : '#f6f6f7')
  const to = cssVar('--vp-c-brand-1', '#3A8DFF')
  return mix(from, to, Math.max(0.08, amount))
}

function squareColor(square) {
  void props.themeTick
  const max = aggregate.value.max || 1
  const amount = countFor(square) / max
  return heatColor(amount)
}

function legendColor(step) {
  void props.themeTick
  return heatColor(step / 5)
}

function tooltipText(square) {
  return `${square}: ${countFor(square)} landing${countFor(square) === 1 ? '' : 's'}`
}
</script>

<style scoped>
.square-heatmap {
  margin-top: 0.5rem;
}

.toggle-row {
  display: grid;
  gap: 0.5rem;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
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

.muted {
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
}

.board-wrap {
  width: min(100%, 420px);
  margin: 0.75rem auto 0;
  display: grid;
  grid-template-columns: 1.1rem 1fr;
  grid-template-rows: 1fr 1.1rem;
  gap: 0.2rem;
}

.rank-labels,
.file-labels,
.board {
  display: grid;
}

.rank-labels {
  position: static;
  grid-column: 1;
  grid-row: 1;
  display: grid;
  grid-template-rows: repeat(8, 1fr);
  align-items: center;
  justify-items: center;
  color: var(--vp-c-text-2);
  font-size: 0.75rem;
}

.board {
  grid-column: 2;
  grid-row: 1;
  grid-template-columns: repeat(8, 1fr);
  border: 1px solid var(--vp-c-divider);
  aspect-ratio: 1;
}

.file-labels {
  grid-column: 2;
  grid-row: 2;
  grid-template-columns: repeat(8, 1fr);
  color: var(--vp-c-text-2);
  font-size: 0.75rem;
  text-align: center;
}

.sq {
  appearance: none;
  border: 0;
  padding: 0;
  min-width: 0;
  color: var(--vp-c-text-1);
  cursor: pointer;
  position: relative;
}

.legend {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  margin-top: 0.7rem;
  color: var(--vp-c-text-2);
  font-size: 0.8rem;
}

.swatch {
  width: 0.9rem;
  height: 0.9rem;
  border-radius: 3px;
  border: 1px solid var(--vp-c-divider);
}

.tooltip {
  margin: 0.55rem 0 0;
  text-align: center;
  color: var(--vp-c-text-1);
}

.sq:hover,
.sq:focus {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: -2px;
}
</style>
