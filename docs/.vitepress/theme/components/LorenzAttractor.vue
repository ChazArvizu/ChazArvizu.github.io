<template>
  <canvas ref="canvasEl" class="lorenz-canvas"></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const canvasEl = ref(null)
let timerId = null
let running = false
let resizeObserver = null

onMounted(() => {
  DrawLorenz()
})

onBeforeUnmount(() => {
  running = false
  if (timerId) {
    clearTimeout(timerId)
    timerId = null
  }
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
})

function DrawLorenz() {
  const canvas = canvasEl.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')

  const dt = 0.01
  const sigma = 10
  const rho = 28
  const beta = 8 / 3

  function resizeCanvas() {
    const width = Math.max(1, Math.floor(canvas.clientWidth || 600))
    const height = Math.max(240, Math.round(width * 0.55))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
  }

  function integrate({ x, y, z }) {
    x += (sigma * (y - x)) * dt
    y += (x * (rho - z) - y) * dt
    z += (x * y - beta * z) * dt
    return { x, y, z }
  }

  function extendPath(path, steps) {
    ;[...Array(steps)].forEach(() => {
      const lastP = path[path.length - 1]
      const p = integrate(lastP)
      path.push(p)
    })
    return path
  }

  function scale(points, width, height) {
    const mx = Math.min(...points.map(({ x }) => x))
    const Mx = Math.max(...points.map(({ x }) => x))
    const my = Math.min(...points.map(({ y }) => y))
    const My = Math.max(...points.map(({ y }) => y))
    const mz = Math.min(...points.map(({ z }) => z))
    const Mz = Math.max(...points.map(({ z }) => z))

    const padX = width * 0.12
    const padY = height * 0.12
    const spanX = Math.max(1, width - padX * 2)
    const spanY = Math.max(1, height - padY * 2)
    const sx = (v, mv, Mv) => padX + spanX * (v - mv) / (Mv - mv || 1)
    const sy = (v, mv, Mv) => padY + spanY * (v - mv) / (Mv - mv || 1)
    return points.map(({ x, y, z }) => {
      x = sx(x, mx, Mx)
      y = sy(y, my, My)
      z = sy(z, mz, Mz)
      return { x, y, z }
    })
  }

  let q = 0
  function draw(path) {
    q += 0.01
    const rotationCenterX = canvas.width / 2
    const rotationCenterY = canvas.height / 2

    const map = ({ x, y, z }) => {
      const xx = (x - rotationCenterX) * Math.cos(q) - (y - rotationCenterY) * Math.sin(q) + rotationCenterX
      const yy = canvas.height / 9 + z

      const xClipped = Math.max(0, Math.min(canvas.width, xx))
      const yClipped = Math.max(0, Math.min(canvas.height, yy))

      return [xClipped, yClipped]
    }

    ctx.strokeStyle = 'blue'
    ctx.lineWidth = 1
    ctx.beginPath()
    path.map(map).forEach((p) => ctx.lineTo(p[0], p[1]))
    ctx.stroke()
  }

  const path = [{ x: 1, y: 1, z: 1 }]
  function step() {
    if (!running) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    extendPath(path, 10)
    const scaled = scale(path, canvas.width, canvas.height)
    draw(scaled)
    while (path.length > 1600) path.shift()
    timerId = setTimeout(step, 1000 / 60)
  }

  resizeCanvas()
  resizeObserver = new ResizeObserver(() => {
    resizeCanvas()
  })
  resizeObserver.observe(canvas)

  running = true
  step()
}
</script>

<style scoped>
.lorenz-canvas {
  display: block;
  border: 1px solid #ccc;
  width: 100%;
  max-width: 100%;
  height: auto;
  background: #fff;
}
</style>
