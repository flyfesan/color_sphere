# Color Sphere

A small React + Vite app built around a custom, dependency-free 3D color
picker: a Kolormondo-style color globe rendered on a canvas. Pick a color on
the globe and the preview sphere, page glow, and tint/shade ramp update live.

## Getting started

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build
npm run preview  # preview the production build
npm run lint     # lint with oxlint
```

## Project structure

```
src/
  App.jsx                    Home page (preview sphere, tints & shades, picker card)
  App.css                    Home page layout and styles
  index.css                  Global theme tokens (light + dark via prefers-color-scheme)
  components/
    ColorPicker.jsx          Color picker: globe + hex input, copy, readouts, presets
    ColorPicker.css          Picker controls styles (includes container queries)
    ColorHarmony.jsx         Color-wheel harmony diagram + harmony swatches
    ColorHarmony.css         Harmony panel styles
    ColorSphere.jsx          3D color globe (canvas software renderer, no 3D library)
    ColorSphere.css          Globe styles
  lib/
    color.js                 Hex / RGB / HSL conversions, harmony schemes, ramps
```

## The `ColorPicker` component

```jsx
import { useState } from 'react'
import ColorPicker from './components/ColorPicker.jsx'

function Example() {
  const [color, setColor] = useState('#7c3aed')

  return <ColorPicker color={color} onChange={setColor} />
}
```

| Prop       | Type                      | Default          | Description                                               |
| ---------- | ------------------------- | ---------------- | --------------------------------------------------------- |
| `color`    | `string`                  | –                | Current color as a hex string (`#rgb` or `#rrggbb`).      |
| `onChange` | `(hex: string) => void`   | –                | Called with a normalized lowercase `#rrggbb` value.       |
| `swatches` | `string[]`                | 10 presets       | Preset hex colors shown at the bottom; pass `[]` to hide. |
| `label`    | `string`                  | `'Color picker'` | Accessible name for the component group.                  |

### Color globe (`ColorSphere`)

The globe is rendered on a 2D canvas with a small software 3D pipeline (no
three.js): hue runs around the globe, lightness runs from black at the bottom
pole to white at the top pole, and the surface holds fully saturated tints and
shades of every hue as a mosaic of ~1,700 cells.

- **Drag** to rotate (with inertial spin after a flick); **click** a cell to
  pick its color. The white ring marks the current color's place on the globe.
- Arrow keys rotate the globe, `Enter`/`Space` picks the color at its center,
  and `Home` turns the current color back to the front.
- Changing the color from outside the globe (hex field, presets, tints) spins
  the globe to show that hue.
- Respects `prefers-reduced-motion` (no entrance glide, inertia, or easing).

### Color harmony (`ColorHarmony`)

Below the picker, a color-wheel diagram shows how the current base color
relates to the rest of the wheel for six classic schemes:

| Scheme              | Hues relative to base |
| ------------------- | --------------------- |
| Complementary       | 0°, 180°              |
| Analogous           | −30°, 0°, +30°        |
| Triadic             | 0°, 120°, 240°        |
| Split complementary | 0°, 150°, 210°        |
| Rectangle           | 0°, 60°, 180°, 240°   |
| Square              | 0°, 90°, 180°, 270°   |

Each harmony color keeps the base's saturation and lightness, is plotted on
the wheel with spokes and a connecting outline (polygon, or an arc for
analogous), and listed as a swatch with its hex and hue. Clicking a swatch
makes that color the new base and the whole page — globe included — follows.

### Shared controls

- Hex input with live validation, `#rgb`/`#rrggbb` support, and
  blur/Enter/Escape reset.
- Copy-to-clipboard button with a fallback for insecure origins.
- RGB and HSL readouts and preset swatches.
