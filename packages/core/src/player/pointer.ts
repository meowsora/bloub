import { VIEW_EXTENT } from "../constants.js";
import type { Point } from "../geometry/silhouette.js";
import type { MaterialValue } from "../materials/material.js";

/** Scales pointer offsets from the center to ±SENSITIVITY / 2 at the canvas edges. */
const SENSITIVITY = 1.7;

interface PointerPosition extends Point {
  pressed: boolean;
}

/** Read layout once for gaze and contact, which use different coordinate scales. */
function trackPointer(canvas: HTMLCanvasElement) {
  let tracking: AbortController | undefined;
  let contact: MaterialValue["contact"] = false;
  let ownsTouchAction = false;
  let gaze: Point | null = null;
  let position: PointerPosition | null = null;
  let tap: PointerPosition | null = null;

  function updatePosition(event: PointerEvent) {
    const x = event.clientX;
    const y = event.clientY;
    const touch = event.pointerType === "touch";
    if (!touch && (event.type === "pointerenter" || event.type === "pointermove")) {
      gaze = { x, y };
    }
    if (!contact || !event.isPrimary) {
      return;
    }

    const pressed = (event.buttons & 1) !== 0;
    position = touch && !pressed ? null : { x, y, pressed };
    // Keep short clicks between animation frames.
    if (event.type === "pointerdown") {
      tap = position;
    }
  }

  function onLeave(event: PointerEvent) {
    if (event.pointerType !== "touch") {
      gaze = null;
    }
    if (event.isPrimary) {
      position = null;
      if (event.type === "pointercancel") {
        tap = null;
      }
    }
  }

  /** Reserve one-finger drags while respecting the host's touch policy. */
  function setContact(next: MaterialValue["contact"]) {
    if (next === contact) {
      return;
    }
    contact = next;
    if (!contact) {
      position = null;
      tap = null;
    }

    const { style } = canvas;
    if (ownsTouchAction && style.touchAction === "pinch-zoom") {
      style.touchAction = "";
    }
    ownsTouchAction =
      contact === "drag" && !style.touchAction && getComputedStyle(canvas).touchAction === "auto";
    if (ownsTouchAction) {
      style.touchAction = "pinch-zoom";
    }
  }

  function start(mode: MaterialValue["contact"]) {
    setContact(mode);
    if (tracking) {
      return;
    }

    tracking = new AbortController();
    const { signal } = tracking;
    for (const event of ["pointerenter", "pointermove", "pointerdown", "pointerup"] as const) {
      canvas.addEventListener(event, updatePosition, { signal });
    }
    canvas.addEventListener("pointerleave", onLeave, { signal });
    canvas.addEventListener("pointercancel", onLeave, { signal });
  }

  function stop() {
    tracking?.abort();
    tracking = undefined;
    setContact(false);
    gaze = null;
  }

  function read({ follow }: { follow: boolean }) {
    const target = follow ? gaze : null;
    const point = position?.pressed ? position : (tap ?? position);
    tap = null;
    if (!target && !point) {
      return { gaze: null, contact: null };
    }
    const { left, top, right, bottom, width, height } = canvas.getBoundingClientRect();

    function inside({ x, y }: Point) {
      return x >= left && x < right && y >= top && y < bottom;
    }
    const scale = VIEW_EXTENT / Math.min(width, height);
    return {
      gaze:
        target && inside(target)
          ? {
              x: ((target.x - left) / width - 0.5) * SENSITIVITY,
              y: ((target.y - top) / height - 0.5) * SENSITIVITY,
            }
          : null,
      contact:
        point && inside(point)
          ? {
              x: (point.x - left - width / 2) * scale,
              y: (point.y - top - height / 2) * scale,
              pressed: point.pressed,
            }
          : null,
    };
  }

  return { start, stop, read };
}

export { trackPointer };
