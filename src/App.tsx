import { useMemo, useState, type CSSProperties } from "react";
import ColorHarmony from "./components/ColorHarmony";
import ColorPicker from "./components/ColorPicker";
import CopyButton from "./components/CopyButton";
import { buildRamp, normalizeHex } from "./lib/color";
import "./App.css";

const DEFAULT_COLOR = "#7c3aed";

function App() {
  // One-way flow: the color picker owns `pickerColor`; the tint visualizer
  // (preview sphere, page glow, tints & shades, harmony) owns `tintColor`.
  // A new pick resets the visualizer, but previewing a tint or harmony color
  // never changes the picker.
  const [pickerColor, setPickerColor] = useState(DEFAULT_COLOR);
  const [tintColor, setTintColor] = useState(DEFAULT_COLOR);
  // The whole tint visualizer (orb, glow, tints & shades, harmony) is derived
  // from `tintColor`, so every part stays in sync when a tint, shade, or
  // harmony color is previewed or when the picker resets the visualizer.
  const ramp = useMemo(() => buildRamp(tintColor), [tintColor]);

  const handlePickerChange = (next: string) => {
    const normalized = normalizeHex(next);
    if (!normalized) return;
    setPickerColor(normalized);
    setTintColor(normalized);
  };

  const handleTintSelect = (next: string) => {
    const normalized = normalizeHex(next);
    if (normalized) setTintColor(normalized);
  };

  return (
    <div className="page" style={{ "--color": tintColor } as CSSProperties}>
      <header className="site-header">
        <a className="brand" href="#top">
          <span className="brand-orb" aria-hidden="true" />
          Color Sphere
        </a>
      </header>

      <main id="top" className="home">
        <section className="showcase" aria-labelledby="page-title">
          <div className="orb-stage">
            <div className="orb" aria-hidden="true" />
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
                  onClick={() => handleTintSelect(pickerColor)}
                >
                  Back to original
                </button>
              </span>
            </div>
            <div
              className="ramp"
              role="group"
              aria-label="Tints and shades of the preview color"
            >
              {ramp.map((hex, index) => (
                <button
                  key={`${hex}-${index}`}
                  type="button"
                  className="ramp-swatch"
                  style={{ background: hex }}
                  aria-label={`Preview ${hex}`}
                  aria-pressed={hex === tintColor}
                  title={hex}
                  onClick={() => handleTintSelect(hex)}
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
              <CopyButton
                text={tintColor}
                className="tint-copy"
                ariaLabel="Copy tint hex"
              />
            </div>

            <ColorHarmony color={tintColor} onSelect={handleTintSelect} />
          </div>
        </section>

        <section className="picker-panel" aria-labelledby="picker-title">
          <div className="panel-head">
            <h2 id="picker-title">Color picker</h2>
            <p>Drag the globe to spin it, then click a color to pick it.</p>
          </div>
          <ColorPicker color={pickerColor} onChange={handlePickerChange} />
        </section>
      </main>

      <footer className="site-footer">
        <span>Everything updates live in your browser.</span>
      </footer>
    </div>
  );
}

export default App;
