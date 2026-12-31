# Lorenz Attractor

<ClientOnly>
  <LorenzAttractor />
</ClientOnly>

"The flapping of the wings of a butterfly can be felt on the other side of the world."

## Introduction
I was inspired to create this animation by a YouTuber named Veritasium, as seen in his video about [chaos theory](https://www.youtube.com/watch?v=fDek6cYijxI). The video sparked my curiosity about how small changes in the inputs of an equation can drastically alter the system's output. This behavior is evident in our daily lives, influencing our decisions, whether big or small. Chaotic equations offer a unique way of mapping such behavior.

## Technical Details
To create this animation in JavaScript, I followed the steps in the video [found here](https://www.youtube.com/watch?v=AwlOq242GgI&t). I made some adjustments to the code to integrate it with the site template, and for correct styling and size ratios.

The original VuePress page registered `LorenzAttractor.vue` as a client component and drew the attractor on a canvas. This VitePress page keeps that same canvas animation, loaded only in the browser.

### Challenges
- **Compatibility**: The Vue component had to be registered for the old VuePress site.
- **Styling Adjustments**: The animation needed CSS and layout tweaks so it fit the page.

## Source Code
The simulation code was adapted from the video [found here](https://www.youtube.com/watch?v=AwlOq242GgI&t). The current component lives in `docs/.vitepress/theme/components/LorenzAttractor.vue`.

<script setup>
import LorenzAttractor from '../.vitepress/theme/components/LorenzAttractor.vue'
</script>
