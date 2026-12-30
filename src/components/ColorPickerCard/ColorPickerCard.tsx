import ColorPicker from "../ColorPicker/ColorPicker";
import "./ColorPickerCard.css";

export interface ColorPickerCardProps {
  /** Current picked color as a hex string. */
  color: string;
  /** Called with a normalized lowercase `#rrggbb` value when the picker changes. */
  onChange: (hex: string) => void;
}

export default function ColorPickerCard({
  color,
  onChange,
}: ColorPickerCardProps) {
  return (
    <section className="picker-panel" aria-labelledby="picker-title">
      <div className="panel-head">
        <h2 id="picker-title">Color picker</h2>
        <p>Drag the globe to spin it, then click a color to pick it.</p>
      </div>
      <ColorPicker color={color} onChange={onChange} />
    </section>
  );
}
