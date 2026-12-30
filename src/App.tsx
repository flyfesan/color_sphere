import { useMemo, useState, type CSSProperties } from "react";
import ColorHarmony from "./components/ColorHarmony/ColorHarmony";
import ColorPicker from "./components/ColorPicker/ColorPicker";
import CopyButton from "./components/CopyButton/CopyButton";
import Sphere from "./components/Sphere/Sphere";
import { buildRamp, normalizeHex } from "./lib/color";
import { applyTheme, type Theme } from "./lib/theme";
import "./App.css";

const DEFAULT_COLOR = "#7c3aed";

export interface AppProps {
  /** Theme resolved before first paint (stored preference or OS scheme). */
  initialTheme?: Theme;
}

function App({ initialTheme = "light" }: AppProps) {
  // One-way flow: the color picker owns `pickerColor`; the tint visualizer
  // (preview sphere, page glow, tints & shades, harmony) owns `tintColor`.
  // A new pick resets the visualizer, but previewing a tint or harmony color
  // never changes the picker.
  const [pickerColor, setPickerColor] = useState(DEFAULT_COLOR);
  const [tintColor, setTintColor] = useState(DEFAULT_COLOR);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  // The whole tint visualizer (orb, glow, tints & shades, harmony) is derived
  // from `tintColor`, so every part stays in sync when a tint, shade, or
  // harmony color is previewed or when the picker resets the visualizer.
  const ramp = useMemo(
    () =>
      buildRamp(tintColor).map((hex, index) => ({
        hex,
        key: `${hex}-${index}`,
      })),
    [tintColor],
  );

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

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  };

  const themeLabel =
    theme === "dark" ? "Switch to light theme" : "Switch to dark theme";

  return (
    <div className="page" style={{ "--color": tintColor } as CSSProperties}>
      <header className="site-header">
        <a className="brand" href="#top">
          <span className="brand-orb" aria-hidden="true" />
          Color Sphere
        </a>
        <button
          type="button"
          className="theme-toggle"
          aria-label={themeLabel}
          title={themeLabel}
          onClick={toggleTheme}
        >
          {theme === "dark" ? (
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
            </svg>
          )}
        </button>
      </header>

      <main id="top" className="home">
        <section className="showcase" aria-labelledby="page-title">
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
                  onClick={() => handleTintSelect(pickerColor)}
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
