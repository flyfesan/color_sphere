import { useId, useMemo, useState } from "react";
import {
  HARMONY_SCHEMES,
  getHarmony,
  normalizeHex,
  type HarmonyId,
} from "../../lib/color";
import "./ColorHarmony.css";

export interface ColorHarmonyProps {
  /** Base color the harmony is built around (the tint visualizer color). */
  color: string;
  /** Called with the hex of a clicked harmony color. */
  onSelect?: (hex: string) => void;
  /** Scheme selected on first render. */
  defaultScheme?: HarmonyId;
}

export default function ColorHarmony({
  color,
  onSelect,
  defaultScheme = "complementary",
}: ColorHarmonyProps) {
  const headingId = useId();
  const [schemeId, setSchemeId] = useState<HarmonyId>(defaultScheme);
  const { scheme, colors } = useMemo(
    () => getHarmony(color, schemeId),
    [color, schemeId],
  );
  const baseHex = normalizeHex(color) ?? "#000000";

  return (
    <section className="color-harmony" aria-labelledby={headingId}>
      <div className="harmony-head">
        <div className="harmony-heading">
          <h2 id={headingId} className="harmony-title">
            Color harmony
          </h2>
          <p className="harmony-blurb">
            {scheme.blurb} Click a color to preview it.
          </p>
        </div>

        <div className="harmony-select-wrap">
          <select
            className="harmony-select"
            aria-label="Harmony scheme"
            value={schemeId}
            onChange={(event) => setSchemeId(event.target.value as HarmonyId)}
          >
            {HARMONY_SCHEMES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <svg
            className="harmony-select-icon"
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>

      <div className="harmony-swatches">
        {colors.map((entry) => (
          <button
            key={entry.offset}
            type="button"
            className="harmony-swatch"
            aria-pressed={entry.hex === baseHex}
            title={`Preview ${entry.hex}`}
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
                {Math.round(entry.hue)}° hue
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
