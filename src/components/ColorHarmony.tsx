import { useId, useMemo, useState } from 'react'
import {
  HARMONY_SCHEMES,
  getHarmony,
  normalizeHex,
  type HarmonyId,
} from '../lib/color'
import './ColorHarmony.css'

// Radius of the hue ring's midline inside the 200x200 wheel viewBox.
const WHEEL_RADIUS = 86

/** Position on the wheel for a hue: 0deg is red at the top, clockwise. */
function wheelPoint(hue: number) {
  const radians = (hue * Math.PI) / 180
  return {
    x: 100 + WHEEL_RADIUS * Math.sin(radians),
    y: 100 - WHEEL_RADIUS * Math.cos(radians),
  }
}

export interface ColorHarmonyProps {
  /** Base color the harmony is built around. */
  color: string
  /** Called with the hex of a clicked harmony color. */
  onSelect?: (hex: string) => void
  /** Scheme selected on first render. */
  defaultScheme?: HarmonyId
}

export default function ColorHarmony({
  color,
  onSelect,
  defaultScheme = 'complementary',
}: ColorHarmonyProps) {
  const headingId = useId()
  const [schemeId, setSchemeId] = useState<HarmonyId>(defaultScheme)
  const { scheme, colors } = useMemo(
    () => getHarmony(color, schemeId),
    [color, schemeId],
  )
  const baseHex = normalizeHex(color) ?? '#000000'

  const points = colors.map((entry) => ({ ...entry, ...wheelPoint(entry.hue) }))
  const arcStart = points[0]
  const arcEnd = points[points.length - 1]

  const wheelLabel = `Color wheel showing the ${scheme.name.toLowerCase()} harmony: ${colors
    .map((entry) => `${entry.label} at ${Math.round(entry.hue)} degrees`)
    .join(', ')}.`

  return (
    <section className="color-harmony" aria-labelledby={headingId}>
      <div className="harmony-head">
        <div className="harmony-heading">
          <h2 id={headingId}>Color harmony</h2>
          <p className="harmony-blurb">
            {scheme.blurb} Click a color to make it your base.
          </p>
        </div>

        <div className="harmony-tabs" role="group" aria-label="Harmony scheme">
          {HARMONY_SCHEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="harmony-tab"
              aria-pressed={item.id === scheme.id}
              onClick={() => setSchemeId(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div className="harmony-body">
        <div className="wheel">
          <div className="wheel-ring" aria-hidden="true" />
          <div className="wheel-inner" aria-hidden="true" />
          <svg
            className="wheel-svg"
            viewBox="0 0 200 200"
            role="img"
            aria-label={wheelLabel}
          >
            {points.map((point) => (
              <line
                key={`spoke-${point.offset}`}
                className="wheel-spoke"
                x1="100"
                y1="100"
                x2={point.x}
                y2={point.y}
              />
            ))}

            {scheme.shape === 'arc' ? (
              <path
                className="wheel-outline"
                d={`M ${arcStart.x} ${arcStart.y} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 0 1 ${arcEnd.x} ${arcEnd.y}`}
              />
            ) : (
              <polygon
                className="wheel-outline"
                points={points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}
              />
            )}

            {points.map((point) => (
              <circle
                key={`dot-${point.offset}`}
                className="wheel-dot"
                data-base={point.offset === 0 ? '' : undefined}
                cx={point.x}
                cy={point.y}
                r={point.offset === 0 ? 10 : 7.5}
                fill={point.hex}
              />
            ))}
          </svg>
        </div>

        <div className="harmony-swatches">
          {colors.map((entry) => (
            <button
              key={entry.offset}
              type="button"
              className="harmony-swatch"
              aria-pressed={entry.hex === baseHex}
              title={`Use ${entry.hex}`}
              onClick={() => onSelect?.(entry.hex)}
            >
              <span
                className="harmony-swatch-color"
                style={{ background: entry.hex }}
              />
              <span className="harmony-meta">
                <span className="harmony-role">{entry.label}</span>
                <span className="harmony-code">{entry.hex}</span>
                <span className="harmony-degree">
                  {Math.round(entry.hue)}° on the wheel
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
