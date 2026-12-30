import { useState, type ChangeEvent } from "react";
import { useCopyFeedback } from "../../../hooks/useCopyFeedback";
import { formatHsl, formatRgb, normalizeHex } from "../../../lib/color";
import ColorSphere from "./ColorSphere/ColorSphere";
import "./ColorPicker.css";

const DEFAULT_SWATCHES = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#6366f1",
  "#7c3aed",
  "#d946ef",
  "#ec4899",
];

export interface ColorPickerProps {
  /** Current color as a hex string (`#rgb` or `#rrggbb`). */
  color: string;
  /** Called with a normalized lowercase `#rrggbb` value. */
  onChange?: (hex: string) => void;
  /** Preset hex colors shown at the bottom; pass `[]` to hide. */
  swatches?: readonly string[];
  /** Accessible name for the component group. */
  label?: string;
}

export default function ColorPicker({
  color,
  onChange,
  swatches = DEFAULT_SWATCHES,
  label = "Color picker",
}: ColorPickerProps) {
  const hex = normalizeHex(color) ?? "#000000";
  const { copied, copy } = useCopyFeedback(hex);

  const [hexDraft, setHexDraft] = useState(hex);
  const [draftSource, setDraftSource] = useState(hex);

  // When the color changes from outside the hex field (globe, swatches,
  // parent), reset the field to match. Adjusting state during render avoids
  // an extra effect pass; React re-renders immediately before committing.
  if (draftSource !== hex) {
    setDraftSource(hex);
    setHexDraft(hex);
  }

  const handleHexChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setHexDraft(raw);

    const normalized = normalizeHex(raw);
    if (normalized && normalized !== hex) {
      onChange?.(normalized);
    }
  };

  const handleHexBlur = () => {
    setHexDraft(hex);
  };

  const hexIsValid = normalizeHex(hexDraft) !== null;

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset needs a visible legend and form semantics; group is the right role for the picker controls.
    <div className="color-picker" role="group" aria-label={label}>
      <ColorSphere color={hex} onChange={onChange} />

      <div className="cp-controls">
        <span
          className="cp-chip"
          style={{ background: hex }}
          role="img"
          aria-label={`Current color preview: ${hex}`}
        />

        <label className="cp-hex">
          <span className="cp-label">Hex</span>
          <input
            className="cp-hex-input"
            type="text"
            value={hexDraft}
            onChange={handleHexChange}
            onBlur={handleHexBlur}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              } else if (event.key === "Escape") {
                setHexDraft(hex);
                event.currentTarget.blur();
              }
            }}
            placeholder="#7c3aed"
            maxLength={7}
            spellCheck="false"
            autoComplete="off"
            autoCapitalize="off"
            aria-invalid={!hexIsValid}
          />
        </label>

        <button
          type="button"
          className="cp-copy"
          aria-live="polite"
          onClick={() => void copy(hex)}
        >
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>

      <dl className="cp-values">
        <div>
          <dt>RGB</dt>
          <dd>{formatRgb(hex)}</dd>
        </div>
        <div>
          <dt>HSL</dt>
          <dd>{formatHsl(hex)}</dd>
        </div>
      </dl>

      {swatches.length > 0 && (
        <div className="cp-swatches">
          <span className="cp-label">Presets</span>
          <div className="cp-swatch-list">
            {swatches.map((swatch) => {
              const normalized = normalizeHex(swatch);
              if (!normalized) return null;
              const isActive = normalized === hex;

              return (
                <button
                  key={normalized}
                  type="button"
                  className="cp-swatch"
                  style={{ background: normalized }}
                  aria-label={`Use ${normalized}`}
                  aria-pressed={isActive}
                  title={normalized}
                  onClick={() => onChange?.(normalized)}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
