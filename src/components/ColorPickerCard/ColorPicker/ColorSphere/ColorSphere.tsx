import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  clamp,
  hexToRgb,
  hslToHex,
  hslToRgb,
  normalizeHex,
  rgbToHsl,
} from "../../../../lib/color";
import "./ColorSphere.css";

/**
 * 3D color globe in the spirit of Kolormondo:
 *   - hue runs around the globe (longitude)
 *   - lightness runs from black at the bottom pole to white at the top pole
 *   - the surface holds fully saturated tints and shades of every hue
 *
 * Rendered with a small software 3D pipeline on a 2D canvas: unit-sphere
 * cells are rotated, perspective-projected, depth-sorted and filled as a
 * color mosaic (painter's algorithm, which is exact for a convex sphere).
 * No 3D library is needed.
 */

const DEG = Math.PI / 180;
const TWO_PI = Math.PI * 2;
const PITCH_LIMIT = 85 * DEG;

// Camera distance from the globe center, in globe radii.
const CAMERA_DISTANCE = 3.4;

const LONGITUDE_STEPS = 60;
const LATITUDE_STEPS = 29;

const FILL_ANGLE = 0.8;

const RADIUS_RATIO = 0.42;

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Cell {
  corners: readonly [Vec3, Vec3, Vec3, Vec3];
  center: Vec3;
  fill: string;
}

interface Rotation {
  yaw: number;
  pitch: number;
}

interface View {
  width: number;
  height: number;
  dpr: number;
}

interface DragState {
  pointerId: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  moved: number;
  velocityYaw: number;
  velocityPitch: number;
}

interface Inertia {
  yaw: number;
  pitch: number;
}

type Ease = (t: number) => number;

interface Animation {
  fromYaw: number;
  fromPitch: number;
  toYaw: number;
  toPitch: number;
  start: number;
  duration: number;
  ease: Ease;
}

interface SurfaceHit {
  lat: number;
  lon: number;
}

type Tick = (now: number) => void;

export interface ColorSphereProps {
  /** Current color as a hex string (`#rgb` or `#rrggbb`). */
  color: string;
  /** Called with a normalized lowercase `#rrggbb` value when the globe picks a color. */
  onChange?: (hex: string) => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Unit vector for a latitude/longitude. y points down (canvas), +z is front. */
function spherePoint(lat: number, lon: number): Vec3 {
  const cosLat = Math.cos(lat);
  return {
    x: cosLat * Math.sin(lon),
    y: -Math.sin(lat),
    z: cosLat * Math.cos(lon),
  };
}

/** Surface color at a latitude/longitude: hue from longitude, HSL lightness from latitude. */
function surfaceColor(lat: number, lon: number): string {
  const hue = (((lon / DEG) % 360) + 360) % 360;
  const lightness = (0.5 + 0.5 * Math.sin(lat)) * 100;
  return hslToHex({ h: hue, s: 100, l: lightness });
}

/** Orientation that brings the surface projection of `hex` to the front. */
function orientationFor(hex: string): Rotation {
  const { h, l } = rgbToHsl(hexToRgb(hex));
  const lat = Math.asin(clamp((2 * l) / 100 - 1, -1, 1));

  return {
    yaw: -(h * DEG),
    // Light colors live near the top pole, so tilt them toward the viewer,
    // but never past a comfortable viewing angle.
    pitch: clamp(-lat, -52 * DEG, 40 * DEG),
  };
}

/** Shortest yaw rotation from `from` to an angle equal to `to` (mod 360). */
function nearestYaw(from: number, to: number): number {
  const delta = ((((to - from) % TWO_PI) + Math.PI * 3) % TWO_PI) - Math.PI;
  return from + delta;
}

function buildCells(): Cell[] {
  const cells: Cell[] = [];
  const dLon = TWO_PI / LONGITUDE_STEPS;
  const dLat = Math.PI / LATITUDE_STEPS;

  for (let row = 0; row < LATITUDE_STEPS; row += 1) {
    // Odd row count => the middle row is centered exactly on the equator,
    // which puts the pure hues (HSL lightness 50%) on the globe.
    const latC = -Math.PI / 2 + (row + 0.5) * dLat;
    const lat0 = latC - dLat / 2;
    const lat1 = latC + dLat / 2;
    const lightness = (0.5 + 0.5 * Math.sin(latC)) * 100;

    for (let col = 0; col < LONGITUDE_STEPS; col += 1) {
      // Columns are centered on hue multiples of 360 / LONGITUDE_STEPS.
      const lonC = col * dLon;
      const lon0 = lonC - dLon / 2;
      const lon1 = lonC + dLon / 2;
      const hue = lonC / DEG;
      const { r, g, b } = hslToRgb({ h: hue, s: 100, l: lightness });

      cells.push({
        corners: [
          spherePoint(lat0, lon0),
          spherePoint(lat0, lon1),
          spherePoint(lat1, lon1),
          spherePoint(lat1, lon0),
        ],
        center: spherePoint(latC, lonC),
        fill: `rgb(${r}, ${g}, ${b})`,
      });
    }
  }

  return cells;
}

const CELLS = buildCells();
const CELL_COUNT = CELLS.length;
const ORDER = new Uint16Array(CELL_COUNT);
for (let i = 0; i < CELL_COUNT; i += 1) ORDER[i] = i;

// Scratch buffers shared by all draws (drawing is synchronous).
const POINTS = new Float32Array(CELL_COUNT * 8);
const DEPTHS = new Float32Array(CELL_COUNT);

// A cell can only be visible when its center is at most one cell diagonal
// behind the visibility horizon of the (perspective) camera.
const HORIZON = 1 / CAMERA_DISTANCE;
const CULL_Z = HORIZON - 0.16;

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * Casts a ray from the camera through a canvas point and returns the
 * latitude/longitude where it hits the front of the globe, or null on a miss.
 * `px`/`py` are offsets from the canvas center in CSS pixels.
 */
function pickSurface(
  px: number,
  py: number,
  radius: number,
  yaw: number,
  pitch: number,
): SurfaceHit | null {
  const camera = radius * CAMERA_DISTANCE;
  const a = px * px + py * py + camera * camera;
  const b = -2 * camera * camera;
  const c = camera * camera - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const t = (-b - Math.sqrt(disc)) / (2 * a);
  const vx = (t * px) / radius;
  const vy = (t * py) / radius;
  const vz = (camera * (1 - t)) / radius;

  // Undo pitch (around X), then yaw (around Y).
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  const y1 = vy * cosPitch + vz * sinPitch;
  const z1 = -vy * sinPitch + vz * cosPitch;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const x = vx * cosYaw - z1 * sinYaw;
  const z = vx * sinYaw + z1 * cosYaw;

  return {
    lat: Math.asin(clamp(-y1, -1, 1)),
    lon: Math.atan2(x, z),
  };
}

export default function ColorSphere({ color, onChange }: ColorSphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hintId = useId();

  const initialHex = normalizeHex(color) ?? "#000000";

  const viewRef = useRef<View>({ width: 0, height: 0, dpr: 1 });
  const colorRef = useRef(initialHex);
  // Color most recently emitted by this component, so the color-change
  // effect can tell a globe pick from an external change (hex, presets...).
  const emittedRef = useRef<string | null>(initialHex);
  // Current globe orientation. Initialized from the starting color on mount.
  const rotRef = useRef<Rotation>({ yaw: 0, pitch: 0 });

  const dragRef = useRef<DragState | null>(null);
  const inertiaRef = useRef<Inertia | null>(null);
  const animRef = useRef<Animation | null>(null);
  const rafRef = useRef(0);
  const lastFrameRef = useRef(0);
  const tickRef = useRef<Tick | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { width: w, height: h, dpr } = viewRef.current;
    if (!w || !h) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { yaw, pitch } = rotRef.current;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);

    const radius = Math.min(w, h) * RADIUS_RATIO;
    const camera = radius * CAMERA_DISTANCE;
    const cx = w / 2;
    const cy = h / 2;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. Rotate + perspective-project every cell, remembering its depth.
    for (let i = 0; i < CELL_COUNT; i += 1) {
      const cell = CELLS[i];
      const center = cell.center;
      const z1c = -center.x * sinYaw + center.z * cosYaw;
      const z2c = center.y * sinPitch + z1c * cosPitch;
      DEPTHS[i] = z2c;

      if (z2c < CULL_Z) continue;

      const corners = cell.corners;
      for (let k = 0; k < 4; k += 1) {
        const p = corners[k];
        const x1 = p.x * cosYaw + p.z * sinYaw;
        const z1 = -p.x * sinYaw + p.z * cosYaw;
        const y2 = p.y * cosPitch - z1 * sinPitch;
        const z2 = p.y * sinPitch + z1 * cosPitch;
        const scale = (radius * camera) / (camera - z2 * radius);
        const o = i * 8 + k * 2;
        POINTS[o] = cx + x1 * scale;
        POINTS[o + 1] = cy + y2 * scale;
      }
    }

    // 2. Painter's algorithm: farthest cells first, nearest cells last.
    ORDER.sort((a, b) => DEPTHS[a] - DEPTHS[b]);

    ctx.lineJoin = "round";
    ctx.lineWidth = FILL_ANGLE;

    for (let n = 0; n < CELL_COUNT; n += 1) {
      const i = ORDER[n];
      if (DEPTHS[i] < CULL_Z) continue;

      const o = i * 8;
      ctx.beginPath();
      ctx.moveTo(POINTS[o], POINTS[o + 1]);
      ctx.lineTo(POINTS[o + 2], POINTS[o + 3]);
      ctx.lineTo(POINTS[o + 4], POINTS[o + 5]);
      ctx.lineTo(POINTS[o + 6], POINTS[o + 7]);
      ctx.closePath();
      const fill = CELLS[i].fill;
      ctx.fillStyle = fill;
      ctx.fill();
      // Stroking with the fill color hides anti-aliasing seams between cells.
      ctx.strokeStyle = fill;
      ctx.stroke();
    }

    // 3. Soft matte shading (limb darkening + key light) for volume.
    const silhouette = radius / Math.sqrt(1 - HORIZON * HORIZON);
    const box = silhouette * 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, silhouette, 0, TWO_PI);
    ctx.clip();

    const limb = ctx.createRadialGradient(
      cx,
      cy,
      silhouette * 0.6,
      cx,
      cy,
      silhouette,
    );
    limb.addColorStop(0, "rgba(0, 0, 0, 0)");
    limb.addColorStop(0.78, "rgba(0, 0, 0, 0.05)");
    limb.addColorStop(1, "rgba(0, 0, 0, 0.3)");
    ctx.fillStyle = limb;
    ctx.fillRect(cx - silhouette, cy - silhouette, box, box);

    const lx = cx - silhouette * 0.34;
    const ly = cy - silhouette * 0.38;
    const shine = ctx.createRadialGradient(lx, ly, 0, lx, ly, silhouette * 0.8);
    shine.addColorStop(0, "rgba(255, 255, 255, 0.2)");
    shine.addColorStop(0.42, "rgba(255, 255, 255, 0.05)");
    shine.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = shine;
    ctx.fillRect(cx - silhouette, cy - silhouette, box, box);
    ctx.restore();

    // 4. Marker at the selected color's position on the globe.
    const hex = colorRef.current;
    const hsl = rgbToHsl(hexToRgb(hex));
    const lat = Math.asin(clamp((2 * hsl.l) / 100 - 1, -1, 1));
    const marker = spherePoint(lat, hsl.h * DEG);

    const mx1 = marker.x * cosYaw + marker.z * sinYaw;
    const mz1 = -marker.x * sinYaw + marker.z * cosYaw;
    const my2 = marker.y * cosPitch - mz1 * sinPitch;
    const mz2 = marker.y * sinPitch + mz1 * cosPitch;

    if (mz2 > HORIZON + 0.03) {
      const mScale = (radius * camera) / (camera - mz2 * radius);
      const sx = cx + mx1 * mScale;
      const sy = cy + my2 * mScale;

      ctx.beginPath();
      ctx.arc(sx, sy, 12.5, 0, TWO_PI);
      ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, TWO_PI);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, sy, 7.5, 0, TWO_PI);
      ctx.fillStyle = hex;
      ctx.fill();
    }
  }, []);

  const schedule = useCallback(() => {
    if (rafRef.current !== 0) return;
    rafRef.current = requestAnimationFrame((now) => tickRef.current?.(now));
  }, []);

  const tick: Tick = (now) => {
    rafRef.current = 0;
    const rot = rotRef.current;
    let animating = false;

    const dt = clamp(now - (lastFrameRef.current || now), 0, 40);
    lastFrameRef.current = now;

    const inertia = inertiaRef.current;
    if (inertia) {
      rot.yaw += inertia.yaw * dt;
      const nextPitch = rot.pitch + inertia.pitch * dt;
      const clampedPitch = clamp(nextPitch, -PITCH_LIMIT, PITCH_LIMIT);
      if (clampedPitch !== nextPitch) inertia.pitch = 0;
      rot.pitch = clampedPitch;

      const decay = Math.exp(-dt / 150);
      inertia.yaw *= decay;
      inertia.pitch *= decay;

      if (
        Math.abs(inertia.yaw) < 0.000015 &&
        Math.abs(inertia.pitch) < 0.000015
      ) {
        inertiaRef.current = null;
      } else {
        animating = true;
      }
    }

    const anim = animRef.current;
    if (anim) {
      const progress = clamp((now - anim.start) / anim.duration);
      const eased = anim.ease(progress);
      rot.yaw = anim.fromYaw + (anim.toYaw - anim.fromYaw) * eased;
      rot.pitch = anim.fromPitch + (anim.toPitch - anim.fromPitch) * eased;

      if (progress >= 1) animRef.current = null;
      else animating = true;
    }

    draw();

    if (animating) schedule();
  };

  useEffect(() => {
    tickRef.current = tick;
  });

  const animateTo = useCallback(
    (toYaw: number, toPitch: number, duration: number, ease: Ease) => {
      const rot = rotRef.current;
      inertiaRef.current = null;

      if (duration <= 0 || prefersReducedMotion()) {
        rot.yaw = toYaw;
        rot.pitch = toPitch;
        animRef.current = null;
        schedule();
        return;
      }

      animRef.current = {
        fromYaw: rot.yaw,
        fromPitch: rot.pitch,
        toYaw,
        toPitch,
        start: performance.now(),
        duration,
        ease,
      };
      schedule();
    },
    [schedule],
  );

  const emit = useCallback(
    (nextHex: string) => {
      const normalized = normalizeHex(nextHex);
      if (!normalized || normalized === colorRef.current) return;
      emittedRef.current = normalized;
      onChange?.(normalized);
    },
    [onChange],
  );

  const pickAt = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const { width, height } = viewRef.current;
      const radius = Math.min(width, height) * RADIUS_RATIO;
      const px = clientX - rect.left - width / 2;
      const py = clientY - rect.top - height / 2;

      const hit = pickSurface(
        px,
        py,
        radius,
        rotRef.current.yaw,
        rotRef.current.pitch,
      );
      if (!hit) return;
      emit(surfaceColor(hit.lat, hit.lon));
    },
    [emit],
  );

  // Mount: observe canvas size + play the entrance glide.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const width = entry.contentRect.width;
      const height = entry.contentRect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      viewRef.current = { width, height, dpr };
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      schedule();
    });
    observer.observe(canvas);

    // Start oriented toward the current color, gliding in from a slight
    // offset unless the user prefers reduced motion.
    const home = orientationFor(colorRef.current);
    const rot = rotRef.current;
    if (prefersReducedMotion()) {
      rot.yaw = home.yaw;
      rot.pitch = home.pitch;
      animRef.current = null;
    } else {
      rot.yaw = home.yaw - 1.15;
      rot.pitch = clamp(home.pitch + 0.22, -PITCH_LIMIT, PITCH_LIMIT);
      animRef.current = {
        fromYaw: rot.yaw,
        fromPitch: rot.pitch,
        toYaw: home.yaw,
        toPitch: home.pitch,
        start: performance.now(),
        duration: 700,
        ease: easeOutCubic,
      };
    }
    schedule();

    return () => {
      observer.disconnect();
      if (rafRef.current !== 0) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      dragRef.current = null;
      inertiaRef.current = null;
      animRef.current = null;
    };
  }, [schedule]);

  // Color changes: a globe pick only moves the marker; any other change
  // (hex input, presets, tints...) rotates the globe to show that color.
  useEffect(() => {
    const normalized = normalizeHex(color) ?? "#000000";
    colorRef.current = normalized;

    if (emittedRef.current === normalized) {
      emittedRef.current = null;
      schedule();
      return;
    }

    const rot = rotRef.current;
    const target = orientationFor(normalized);
    const toYaw = nearestYaw(rot.yaw, target.yaw);
    const distance =
      Math.abs(toYaw - rot.yaw) + Math.abs(target.pitch - rot.pitch);
    const duration = clamp(260 + distance * 260, 260, 760);

    animateTo(toYaw, target.pitch, duration, easeInOutCubic);
  }, [color, animateTo, schedule]);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const canvas = event.currentTarget;
    const { width } = viewRef.current;
    if (!width) return;

    event.preventDefault();
    canvas.setPointerCapture?.(event.pointerId);
    canvas.focus?.({ preventScroll: true });

    animRef.current = null;
    inertiaRef.current = null;
    dragRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
      moved: 0,
      velocityYaw: 0,
      velocityPitch: 0,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const view = viewRef.current;
    const now = performance.now();
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    const dt = Math.max(1, now - drag.lastTime);

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    drag.moved += Math.abs(dx) + Math.abs(dy);

    // Dragging the front of the globe follows the pointer, with a little
    // extra sensitivity so a full turn is comfortable.
    const radiansPerPixel =
      1.5 / Math.max(60, Math.min(view.width, view.height) * RADIUS_RATIO);
    const stepYaw = dx * radiansPerPixel;
    const stepPitch = -dy * radiansPerPixel;

    const rot = rotRef.current;
    rot.yaw += stepYaw;
    rot.pitch = clamp(rot.pitch + stepPitch, -PITCH_LIMIT, PITCH_LIMIT);

    drag.velocityYaw = drag.velocityYaw * 0.65 + (stepYaw / dt) * 0.35;
    drag.velocityPitch = drag.velocityPitch * 0.65 + (stepPitch / dt) * 0.35;

    schedule();
  };

  const finishDrag = (
    event: PointerEvent<HTMLCanvasElement>,
    cancelled: boolean,
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);

    if (cancelled) {
      schedule();
      return;
    }

    // A press without real movement is a click: pick the color under the pointer.
    if (drag.moved < 6) {
      pickAt(event.clientX, event.clientY);
      schedule();
      return;
    }

    const speed = Math.hypot(drag.velocityYaw, drag.velocityPitch);
    const idle = performance.now() - drag.lastTime > 80;
    if (!idle && speed > 0.0002 && !prefersReducedMotion()) {
      const maxSpeed = 0.0045; // radians per millisecond
      const scale = speed > maxSpeed ? maxSpeed / speed : 1;
      inertiaRef.current = {
        yaw: drag.velocityYaw * scale,
        // Tilt settles faster than spin so quick flicks don't slam into a pole.
        pitch: drag.velocityPitch * scale * 0.6,
      };
      lastFrameRef.current = performance.now();
    }
    schedule();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    const step = (event.shiftKey ? 15 : 5) * DEG;
    let handled = true;

    switch (event.key) {
      case "ArrowLeft":
        rot.yaw -= step;
        break;
      case "ArrowRight":
        rot.yaw += step;
        break;
      case "ArrowUp":
        rot.pitch = clamp(rot.pitch + step, -PITCH_LIMIT, PITCH_LIMIT);
        break;
      case "ArrowDown":
        rot.pitch = clamp(rot.pitch - step, -PITCH_LIMIT, PITCH_LIMIT);
        break;
      case "Enter":
      case " ":
        // Pick the color at the center of the visible globe.
        emit(surfaceColor(-rot.pitch, -rot.yaw));
        break;
      case "Home": {
        const target = orientationFor(colorRef.current);
        animateTo(
          nearestYaw(rot.yaw, target.yaw),
          target.pitch,
          480,
          easeInOutCubic,
        );
        event.preventDefault();
        return;
      }
      default:
        handled = false;
    }

    if (!handled) return;
    event.preventDefault();

    if (event.key !== "Enter" && event.key !== " ") {
      animRef.current = null;
      inertiaRef.current = null;
    }
    schedule();
  };

  return (
    <div
      className="cp-globe"
      style={{ "--cp-color": initialHex } as CSSProperties}
    >
      {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: the canvas implements its own keyboard interaction, so role="application" passes arrow keys through to it. */}
      <canvas
        ref={canvasRef}
        className="cp-globe-canvas"
        tabIndex={0}
        role="application"
        aria-roledescription="3D color globe"
        aria-label="Color globe"
        aria-describedby={hintId}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishDrag(event, false)}
        onPointerCancel={(event) => finishDrag(event, true)}
        onKeyDown={handleKeyDown}
        onContextMenu={(event) => event.preventDefault()}
      />
      <p id={hintId} className="cp-sr-only">
        Drag or use the arrow keys to rotate the globe. Click a color, or press
        Enter, to pick the color under the pointer or at the center.
      </p>
    </div>
  );
}
