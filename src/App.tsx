import { useMemo, useState, type CSSProperties } from "react";
import ColorHarmony from "./components/ColorHarmony";
import ColorPicker from "./components/ColorPicker";
import { buildRamp, normalizeHex } from "./lib/color";
import "./App.css";

const DEFAULT_COLOR = "#7c3aed";

function App() {
  const [color, setColor] = useState(DEFAULT_COLOR);
  const ramp = useMemo(() => buildRamp(color), [color]);

  const handleColorChange = (next: string) => {
    const normalized = normalizeHex(next);
    if (normalized) setColor(normalized);
  };

  return (
    <div className="page" style={{ "--color": color } as CSSProperties}>
      <header className="site-header">
        <a className="brand" href="#top">
          <span className="brand-orb" aria-hidden="true" />
          Color Sphere
        </a>
      </header>

      <main id="top" className="home">
        <section className="showcase" aria-labelledby="page-title">
          <h1 id="page-title" className="title">
            Pick a color.
          </h1>

          <div className="orb-stage">
            <div className="orb" aria-hidden="true" />
            <div className="orb-shadow" aria-hidden="true" />
          </div>

          <div className="ramp-block">
            <div className="ramp-head">
              <span className="ramp-title">Tints &amp; shades</span>
              <span className="ramp-hint">Click one to set it as base</span>
            </div>
            <div
              className="ramp"
              role="group"
              aria-label="Tints and shades of the current color"
            >
              {ramp.map((hex, index) => (
                <button
                  key={`${hex}-${index}`}
                  type="button"
                  className="ramp-swatch"
                  style={{ background: hex }}
                  aria-label={`Use ${hex}`}
                  aria-pressed={hex === color}
                  title={hex}
                  onClick={() => handleColorChange(hex)}
                />
              ))}
            </div>
          </div>
        </section>

        <section className="picker-panel" aria-labelledby="picker-title">
          <div className="panel-head">
            <h2 id="picker-title">Color picker</h2>
            <p>Drag the globe to spin it, then click a color to pick it.</p>
          </div>
          <ColorPicker color={color} onChange={handleColorChange} />
        </section>

        <ColorHarmony color={color} onSelect={handleColorChange} />
      </main>

      <footer className="site-footer">
        <span>Everything updates live in your browser.</span>
      </footer>
    </div>
  );
}

export default App;
