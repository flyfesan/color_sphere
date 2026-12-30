import { useMemo } from "react";
import { useCopyFeedback } from "../../hooks/useCopyFeedback";
import { buildRamp } from "../../lib/color";
import ColorHarmony from "../ColorHarmony/ColorHarmony";
import Sphere from "../Sphere/Sphere";
import "./ColorVisualizer.css";

export interface ColorVisualizerProps {
  /** Picked color; "Back to original" returns the preview to it. */
  pickerColor: string;
  /** Color currently previewed by the sphere, ramp, readout, and harmony. */
  tintColor: string;
  /** Called with a hex value to preview (ramp swatch, harmony color, or reset). */
  onTintSelect: (hex: string) => void;
}

export default function ColorVisualizer({
  pickerColor,
  tintColor,
  onTintSelect,
}: ColorVisualizerProps) {
  // The whole visualizer (sphere, ramp, preview hex, harmony) derives from
  // `tintColor`, so every part stays in sync when a tint, shade, or harmony
  // color is previewed or when the picker resets the visualizer.
  const ramp = useMemo(
    () =>
      buildRamp(tintColor).map((hex, index) => ({
        hex,
        key: `${hex}-${index}`,
      })),
    [tintColor],
  );
  const { copied, copy } = useCopyFeedback(tintColor);

  return (
    <section className="showcase" aria-label="Color visualizer">
      <div className="orb-stage">
        <Sphere color={tintColor} />
        <div className="orb-shadow" aria-hidden="true" />
      </div>

      <div className="ramp-block">
        <div className="ramp-head">
          <span className="ramp-title">Tints &amp; shades</span>
          <span className="ramp-actions">
            <span className="ramp-hint">Click one to preview it</span>
            <button
              type="button"
              className="tint-reset"
              title="Reset the preview to the picked color"
              disabled={tintColor === pickerColor}
              onClick={() => onTintSelect(pickerColor)}
            >
              Back to original
            </button>
          </span>
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset needs a visible legend and form semantics; group is the right role for this swatch toolbar. */}
        <div
          className="ramp"
          role="group"
          aria-label="Tints and shades of the preview color"
        >
          {ramp.map(({ hex, key }) => (
            <button
              key={key}
              type="button"
              className="ramp-swatch"
              style={{ background: hex }}
              aria-label={`Preview ${hex}`}
              aria-pressed={hex === tintColor}
              title={hex}
              onClick={() => onTintSelect(hex)}
            />
          ))}
        </div>

        <div className="tint-readout">
          <span
            className="tint-chip"
            style={{ background: tintColor }}
            aria-hidden="true"
          />
          <span className="tint-meta">
            <span className="tint-label">Preview hex</span>
            <code className="tint-hex">{tintColor}</code>
          </span>
          <button
            type="button"
            className="tint-copy"
            aria-label="Copy tint hex"
            aria-live="polite"
            onClick={() => void copy(tintColor)}
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>

        <ColorHarmony color={tintColor} onSelect={onTintSelect} />
      </div>
    </section>
  );
}
