# Color Sphere

A small React + Vite + TypeScript app built around a custom, dependency-free
3D color picker: a Kolormondo-style color globe rendered on a canvas. Pick a
color on the globe and the preview sphere, page glow, and tint/shade ramp
update live.

## Getting started

```bash
npm install
npm run dev        # start the dev server
npm run build      # type-check, then production build
npm run preview    # preview the production build
npm run typecheck  # type-check with tsc (strict)
npm run lint       # lint JS/TS, CSS, and JSON with Biome
npm run lint:fix   # apply safe Biome fixes
npm run format     # format with Prettier
npm run format:check  # verify formatting without writing
```

The codebase is strict TypeScript (`tsconfig.json`): `vite build` runs
`tsc --noEmit` first, so type errors fail the build.

## Project structure

```
src/
  App.tsx                    Home page shell: state, theme toggle, and two-column layout
  App.css                    Home page shell, header, footer, and layout styles
  main.tsx                   React entry point
  svg.tsx                    Named SVG icon components (SunIcon, MoonIcon, ChevronDownIcon)
  vite-env.d.ts              Vite client types (CSS imports, etc.)
  index.css                  Global theme tokens (data-theme light/dark)
  components/
    ColorPickerCard/
      ColorPickerCard.tsx    Left column card: heading + ColorPicker
      ColorPickerCard.css    Picker card styles
    ColorVisualizer/
      ColorVisualizer.tsx    Right column: Sphere, tints & shades ramp, preview hex, ColorHarmony
      ColorVisualizer.css    Visualizer layout, ramp, and orb stage styles
    ColorPicker/
      ColorPicker.tsx        Color picker: globe + hex input, copy, readouts, presets
      ColorPicker.css        Picker controls styles (includes container queries)
    ColorHarmony/
      ColorHarmony.tsx       Harmony scheme dropdown + harmony color swatches
      ColorHarmony.css       Harmony section styles (inside the tints & shades card)
    ColorSphere/
      ColorSphere.tsx        3D color globe (canvas software renderer, no 3D library)
      ColorSphere.css        Globe styles
    CopyButton/
      CopyButton.tsx         Copy-to-clipboard button with "Copied!" feedback
      CopyButton.css         Shared copy button styles
    Sphere/
      Sphere.tsx             Reusable colored sphere with eyes that follow the pointer
      Sphere.css             Sphere shading, float animation, and eye styles
  hooks/
    useMouseFollow.ts        Tracks the pointer relative to an element (normalized offset)
  lib/
    color.ts                 Hex / RGB / HSL conversions, harmony schemes, ramps
    clipboard.ts             Clipboard helper using navigator.clipboard.writeText()
vite.config.ts               Vite config (React + Cloudflare plugin)
cloudflare.config.ts         Cloudflare Worker / assets config
```

## The `ColorPicker` component

```tsx
import { useState } from "react";
import ColorPicker from "./components/ColorPicker";

function Example() {
  const [color, setColor] = useState("#7c3aed");

  return <ColorPicker color={color} onChange={setColor} />;
}
```

| Prop       | Type                    | Default          | Description                                               |
| ---------- | ----------------------- | ---------------- | --------------------------------------------------------- |
| `color`    | `string`                | –                | Current color as a hex string (`#rgb` or `#rrggbb`).      |
| `onChange` | `(hex: string) => void` | –                | Called with a normalized lowercase `#rrggbb` value.       |
| `swatches` | `readonly string[]`     | 10 presets       | Preset hex colors shown at the bottom; pass `[]` to hide. |
| `label`    | `string`                | `'Color picker'` | Accessible name for the component group.                  |

The prop interfaces (`ColorPickerProps`, `ColorSphereProps`,
`ColorHarmonyProps`) and the color/harmony types (`Rgb`, `Hsl`, `HarmonyId`,
`HarmonyScheme`, `HarmonyResult`, ...) are exported from their modules.

### Page layout components

- `ColorPickerCard` — the left column card. Takes `color` and `onChange`, and
  renders the card heading plus `ColorPicker`.
- `ColorVisualizer` — the right column visualizer. Takes `pickerColor`,
  `tintColor`, and `onTintSelect`, and composes `Sphere`, the tints & shades
  ramp, the preview hex readout (`CopyButton`), and `ColorHarmony`. Everything
  is derived from `tintColor`.

### Color globe (`ColorSphere`)

The globe is rendered on a 2D canvas with a small software 3D pipeline (no
three.js): hue runs around the globe, lightness runs from black at the bottom
pole to white at the top pole, and the surface holds fully saturated tints and
shades of every hue as a mosaic of ~1,700 cells.

- **Drag** to rotate (with inertial spin after a flick); **click** a cell to
  pick its color. The white ring marks the current color's place on the globe.
- Arrow keys rotate the globe, `Enter`/`Space` picks the color at its center,
  and `Home` turns the current color back to the front.
- Changing the color from outside the globe (hex field, presets) spins the
  globe to show that hue. Previewing a tint or harmony color leaves it alone.
- Respects `prefers-reduced-motion` (no entrance glide, inertia, or easing).

### Color harmony (`ColorHarmony`)

Inside the tints & shades card, a harmony section shows how the current
**tint visualizer color** relates to the rest of the hue wheel. A dropdown picks
one of six classic schemes:

| Scheme              | Hues relative to base |
| ------------------- | --------------------- |
| Complementary       | 0°, 180°              |
| Analogous           | −30°, 0°, +30°        |
| Triadic             | 0°, 120°, 240°        |
| Split complementary | 0°, 150°, 210°        |
| Rectangle           | 0°, 60°, 180°, 240°   |
| Square              | 0°, 90°, 180°, 270°   |

Each harmony color keeps the base's saturation and lightness and is listed as a
swatch with its role, hex, and hue; the base swatch is marked active. The
harmony and the tints & shades ramp are both derived from the tint visualizer
color, so previewing a tint, shade, or harmony color recomputes both around it.
None of these change the picker color, globe, or hex field, so the whole flow
stays one-way: picker → visualizer.

### Preview sphere (`Sphere`)

A reusable colored sphere with a pair of simple eyes that look toward the
pointer, driven by the `useMouseFollow` hook (`src/hooks/useMouseFollow.ts`).
Pass any CSS color as `color`; omit `label` for decorative use.

| Prop            | Type      | Default   | Description                                             |
| --------------- | --------- | --------- | ------------------------------------------------------- |
| `color`         | `string`  | `#7c3aed` | Sphere color as any CSS color value.                    |
| `followPointer` | `boolean` | `true`    | Whether the eyes track the pointer.                     |
| `label`         | `string`  | –         | Accessible name; when omitted the sphere is decorative. |
| `className`     | `string`  | –         | Extra classes for layout or sizing overrides.           |

`useMouseFollow(ref, { enabled, reach })` returns a normalized `{ x, y }`
offset (-1…1 per axis) pointing from the element's center toward the pointer,
listening to pointer events (mouse, pen, and touch) and resetting when the
pointer leaves the window.

### Tint visualizer (preview sphere & ramp)

The app keeps two separate pieces of state:

- **Picker color** — owned by the color globe, hex field, and presets. Any
  change here also resets the tint visualizer to that color.
- **Tint color** — owned by the preview sphere, page glow, tints & shades
  ramp, its hex readout, and the color harmony section. Clicking a tint, shade,
  or harmony swatch only previews it; it never changes the picker color, globe,
  or hex field. Tints & shades and harmony are both derived from the preview
  color, so they always stay in sync with each other (the selected tint/shade
  or harmony color becomes the new base at the center of the ramp).

The ramp block ends with a **Preview hex** readout for the current tint color
(swatch chip, hex code, and a Copy button) so the previewed tint can be copied
without affecting the picker's hex. A **Back to original** button in the ramp
header resets the preview to the picked color (and is disabled while the
preview already matches it). Flow is one-way: picker → visualizer.

### Theme

The page starts in the OS-preferred color scheme (light or dark) and can be
toggled with the round button at the top right of the header: a moon switches
to the dark theme and a sun switches back to light. The choice is saved in
`localStorage` (`color-sphere-theme`) and applied before first paint so reloads
keep the selected theme without a flash. Theme tokens live in
`src/index.css`, keyed off `data-theme` on `<html>`.

### Shared controls

- Hex input with live validation, `#rgb`/`#rrggbb` support, and
  blur/Enter/Escape reset.
- Copy-to-clipboard button backed by `navigator.clipboard.writeText()`.
- RGB and HSL readouts and preset swatches.
