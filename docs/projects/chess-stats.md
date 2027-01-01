# Chess.com Stats

This page charts my public Chess.com games for [HyperDuck18](https://www.chess.com/member/hyperduck18). Ratings, results, openings, game endings, daily activity, and piece-landing squares are loaded live in the browser from Chess.com's Published-Data API, so the numbers stay current without storing a snapshot in this repo.

<ClientOnly>
  <ChessStats />
</ClientOnly>

<script setup>
import { defineAsyncComponent } from 'vue'

const ChessStats = defineAsyncComponent(() =>
  import('../.vitepress/theme/components/ChessStats.vue')
)
</script>
