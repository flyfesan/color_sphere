import { useRef, type CSSProperties } from "react";
import { useMouseFollow } from "../../../hooks/useMouseFollow";
import "./Sphere.css";

export interface SphereProps {
  /** Sphere color as any CSS color value. */
  color?: string;
  /** Make the eyes follow the pointer. */
  followPointer?: boolean;
  /** Accessible name for the sphere. Omit when it is purely decorative. */
  label?: string;
  /** Extra class names for layout or sizing overrides. */
  className?: string;
}

export default function Sphere({
  color = "#7c3aed",
  followPointer = true,
  label,
  className,
}: SphereProps) {
  const sphereRef = useRef<HTMLDivElement>(null);
  const look = useMouseFollow(sphereRef, { enabled: followPointer });

  const style = {
    "--sphere-color": color,
    "--look-x": look.x,
    "--look-y": look.y,
  } as CSSProperties;

  return (
    <div
      ref={sphereRef}
      className={className ? `sphere ${className}` : "sphere"}
      style={style}
      {...(label
        ? { role: "img" as const, "aria-label": label }
        : { "aria-hidden": true })}
    >
      <div className="sphere-eyes" aria-hidden="true">
        <span className="sphere-eye">
          <span className="sphere-pupil" />
        </span>
        <span className="sphere-eye">
          <span className="sphere-pupil" />
        </span>
      </div>
    </div>
  );
}
