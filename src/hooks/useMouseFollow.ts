import { useEffect, useState, type RefObject } from "react";

export interface LookOffset {
  /** Horizontal look direction, clamped to -1 (left) … 1 (right). */
  x: number;
  /** Vertical look direction, clamped to -1 (up) … 1 (down). */
  y: number;
}

export interface MouseFollowOptions {
  /** Turn tracking off without changing the hook call order. */
  enabled?: boolean;
  /**
   * Distance from the target's center (in half-widths) at which the look
   * offset reaches full strength.
   */
  reach?: number;
}

const CENTER: LookOffset = { x: 0, y: 0 };

/**
 * Tracks the pointer relative to a target element and returns a normalized
 * direction pointing from that element toward the pointer. Uses pointer
 * events, so mouse, pen, and touch input all work.
 */
export function useMouseFollow<T extends Element>(
  targetRef: RefObject<T | null>,
  { enabled = true, reach = 1.6 }: MouseFollowOptions = {},
): LookOffset {
  const [offset, setOffset] = useState<LookOffset>(CENTER);

  useEffect(() => {
    const target = targetRef.current;
    if (!enabled || !target) return undefined;

    let frame = 0;
    let nextX = 0;
    let nextY = 0;

    const flush = () => {
      frame = 0;
      setOffset((current) =>
        current.x === nextX && current.y === nextY
          ? current
          : { x: nextX, y: nextY },
      );
    };

    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(flush);
    };

    const handlePointerMove = (event: PointerEvent) => {
      const rect = target.getBoundingClientRect();
      const half = Math.max(rect.width, rect.height) / 2;
      if (half === 0 || reach <= 0) return;

      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(dx, dy);
      const strength = Math.min(1, distance / (half * reach));

      nextX = distance === 0 ? 0 : (dx / distance) * strength;
      nextY = distance === 0 ? 0 : (dy / distance) * strength;
      schedule();
    };

    const resetLook = () => {
      nextX = 0;
      nextY = 0;
      schedule();
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    document.documentElement.addEventListener("pointerleave", resetLook);
    window.addEventListener("blur", resetLook);

    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", resetLook);
      window.removeEventListener("blur", resetLook);
    };
  }, [enabled, reach, targetRef]);

  return enabled ? offset : CENTER;
}
