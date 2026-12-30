import { useState, type CSSProperties } from "react";
import ColorPickerCard from "./components/ColorPickerCard/ColorPickerCard";
import ColorVisualizer from "./components/ColorVisualizer/ColorVisualizer";
import { normalizeHex } from "./lib/color";
import { applyTheme, type Theme } from "./lib/theme";
import { MoonIcon, SunIcon } from "./svg";
import "./App.css";

const DEFAULT_COLOR = "#7c3aed";

export interface AppProps {
  /** Theme resolved before first paint (stored preference or OS scheme). */
  initialTheme?: Theme;
}

function App({ initialTheme = "light" }: AppProps) {
  // One-way flow: the color picker owns `pickerColor`; the color visualizer
  // (preview sphere, page glow, tints & shades, harmony) owns `tintColor`.
  // A new pick resets the visualizer, but previewing a tint or harmony color
  // never changes the picker.
  const [pickerColor, setPickerColor] = useState(DEFAULT_COLOR);
  const [tintColor, setTintColor] = useState(DEFAULT_COLOR);
  const [theme, setTheme] = useState<Theme>(initialTheme);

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
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>
      </header>

      <main id="top" className="home">
        <ColorVisualizer
          pickerColor={pickerColor}
          tintColor={tintColor}
          onTintSelect={handleTintSelect}
        />
        <ColorPickerCard color={pickerColor} onChange={handlePickerChange} />
      </main>

      <footer className="site-footer">
        <span>Everything updates live in your browser.</span>
      </footer>
    </div>
  );
}

export default App;
