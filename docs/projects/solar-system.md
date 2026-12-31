# Solar System Simulation

<ClientOnly>
  <SolarSystem />
</ClientOnly>

Explore the wonders of our solar system with this interactive simulation.

## Introduction
I have always been fascinated with outer space and its limitless possibilities it provides for our future. To capture some of this fascination, I decided to create an interactive solar system simulation. I followed an excellent tutorial, which can be [found here](https://www.youtube.com/watch?v=pgFnZyL8zEA&t=0). The tutorial provided the necessary JavaScript for the simulation, but additional steps were required to make additional customizations and integrate it into the site.

## Technical Details
Implementing this component required several configurations to ensure it runs smoothly. p5.js relies on browser-specific APIs such as `window` and `document`. These APIs are unavailable during server-side rendering, so the component is loaded only in the browser with `<ClientOnly>`.

### Equations Used
**Gravitational Attraction**: The simulation uses Newton's law of universal gravitation to calculate the forces between the sun and planets.

**Orbital Mechanics**: Planets' initial positions and velocities are set to simulate realistic orbits around the sun.

## Additional Customizations
To enhance this simulation, I made several customizations:
- Adjusting the initial positions and velocities of the planets for a more dynamic simulation.
- Ensuring the colors of the planets are bright neon colors for better visual appeal.
- Expanding the radius of planetary orbits for a more spacious simulation.

<script setup>
import { defineAsyncComponent } from 'vue'

const SolarSystem = defineAsyncComponent(() =>
  import('../.vitepress/theme/components/SolarSystem.vue')
)
</script>
