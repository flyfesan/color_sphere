export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Hue in degrees, saturation and lightness as percentages (0-100). */
export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Accepts "#abc", "abc", "#aabbcc" or "AABBCC" and returns a lowercase
 * 6-digit hex string, or null when the input is not a valid hex color.
 */
export function normalizeHex(input: unknown): string | null {
  if (typeof input !== "string") return null;

  let value = input.trim().replace(/^#/, "");

  if (/^[0-9a-f]{3}$/i.test(value)) {
    value = value
      .split("")
      .map((char) => char + char)
      .join("");
  }

  if (!/^[0-9a-f]{6}$/i.test(value)) return null;

  return `#${value.toLowerCase()}`;
}

export function hexToRgb(hex: string): Rgb {
  const value = normalizeHex(hex) ?? "#000000";
  const int = Number.parseInt(value.slice(1), 16);

  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (channel: number) =>
    Math.round(clamp(channel, 0, 255))
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hue = ((h % 360) + 360) % 360;
  const sn = clamp(s / 100);
  const ln = clamp(l / 100);
  const chroma = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = ln - chroma / 2;

  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (hue < 60) [rn, gn, bn] = [chroma, x, 0];
  else if (hue < 120) [rn, gn, bn] = [x, chroma, 0];
  else if (hue < 180) [rn, gn, bn] = [0, chroma, x];
  else if (hue < 240) [rn, gn, bn] = [0, x, chroma];
  else if (hue < 300) [rn, gn, bn] = [x, 0, chroma];
  else [rn, gn, bn] = [chroma, 0, x];

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

export function hslToHex(hsl: Hsl): string {
  return rgbToHex(hslToRgb(hsl));
}

/** Returns hue in degrees, saturation and lightness in [0, 100]. */
export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));

    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;

    h *= 60;
    if (h < 0) h += 360;
  }

  return { h, s: s * 100, l: l * 100 };
}

/** Mixes two hex colors; `t` = 0 returns `a`, `t` = 1 returns `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const from = hexToRgb(a);
  const to = hexToRgb(b);
  const amount = clamp(t);

  return rgbToHex({
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  });
}

export function formatRgb(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatHsl(hex: string): string {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
}

/**
 * Builds a light-to-dark ramp around a base color.
 * Returns 5 tints, the base color, and 4 shades.
 */
export function buildRamp(
  hex: string,
  tintCount = 4,
  shadeCount = 4,
): string[] {
  const base = normalizeHex(hex) ?? "#000000";
  const tints = Array.from({ length: tintCount }, (_, index) => {
    const t = (tintCount - index) / (tintCount + 1);
    return mixHex(base, "#ffffff", t);
  });
  const shades = Array.from({ length: shadeCount }, (_, index) => {
    const t = (index + 1) / (shadeCount + 1.5);
    return mixHex(base, "#000000", t);
  });

  return [...tints, base, ...shades];
}

export type HarmonyId =
  "complementary" | "analogous" | "triadic" | "split" | "rectangle" | "square";

export type HarmonyShape = "polygon" | "arc";

export interface HarmonyOffset {
  /** Hue rotation in degrees from the base color (0). */
  offset: number;
  /** Role label shown for the swatch. */
  label: string;
}

export interface HarmonyScheme {
  id: HarmonyId;
  name: string;
  blurb: string;
  shape: HarmonyShape;
  colors: readonly HarmonyOffset[];
}

/**
 * Color-theory harmony schemes. `colors` holds each swatch's hue rotation in
 * degrees from the base color (0) together with the label shown for it.
 */
export const HARMONY_SCHEMES = [
  {
    id: "complementary",
    name: "Complementary",
    blurb: "Two opposite hues on the wheel — the strongest contrast.",
    shape: "polygon",
    colors: [
      { offset: 0, label: "Base" },
      { offset: 180, label: "Complement" },
    ],
  },
  {
    id: "analogous",
    name: "Analogous",
    blurb: "Neighbors on the wheel — calm, cohesive combinations.",
    shape: "arc",
    colors: [
      { offset: -30, label: "Analogous" },
      { offset: 0, label: "Base" },
      { offset: 30, label: "Analogous" },
    ],
  },
  {
    id: "triadic",
    name: "Triadic",
    blurb: "Three hues evenly spaced on the wheel — bold and balanced.",
    shape: "polygon",
    colors: [
      { offset: 0, label: "Base" },
      { offset: 120, label: "Triad" },
      { offset: 240, label: "Triad" },
    ],
  },
  {
    id: "split",
    name: "Split complementary",
    blurb: "The two neighbors of the complement — contrast with less tension.",
    shape: "polygon",
    colors: [
      { offset: 0, label: "Base" },
      { offset: 150, label: "Split" },
      { offset: 210, label: "Split" },
    ],
  },
  {
    id: "rectangle",
    name: "Rectangle",
    blurb: "Two complementary pairs — a tetradic scheme with rich variety.",
    shape: "polygon",
    colors: [
      { offset: 0, label: "Base" },
      { offset: 60, label: "Rectangle" },
      { offset: 180, label: "Complement" },
      { offset: 240, label: "Rectangle" },
    ],
  },
  {
    id: "square",
    name: "Square",
    blurb: "Four hues evenly spaced around the wheel — vivid and playful.",
    shape: "polygon",
    colors: [
      { offset: 0, label: "Base" },
      { offset: 90, label: "Square" },
      { offset: 180, label: "Complement" },
      { offset: 270, label: "Square" },
    ],
  },
] as const satisfies readonly HarmonyScheme[];

/** Rotates the hue of a hex color by `degrees`, keeping saturation and lightness. */
export function rotateHue(hex: string, degrees: number): string {
  const { h, s, l } = rgbToHsl(hexToRgb(normalizeHex(hex) ?? "#000000"));
  return hslToHex({ h: h + degrees, s, l });
}

export interface HarmonyColor {
  hex: string;
  label: string;
  offset: number;
  /** Wheel position in degrees [0, 360). */
  hue: number;
}

export interface HarmonyResult {
  scheme: HarmonyScheme;
  colors: HarmonyColor[];
}

/**
 * Returns the harmony for `hex` under a scheme id:
 * `{ scheme, colors: [{ hex, label, offset, hue }] }`
 * where `hue` is the wheel position in degrees [0, 360).
 */
export function getHarmony(hex: string, schemeId: HarmonyId): HarmonyResult {
  const scheme: HarmonyScheme =
    HARMONY_SCHEMES.find((item) => item.id === schemeId) ?? HARMONY_SCHEMES[0];
  const base = normalizeHex(hex) ?? "#000000";
  const baseHue = rgbToHsl(hexToRgb(base)).h;

  const colors = scheme.colors.map(({ offset, label }) => ({
    hex: rotateHue(base, offset),
    label,
    offset,
    hue: (((baseHue + offset) % 360) + 360) % 360,
  }));

  return { scheme, colors };
}
