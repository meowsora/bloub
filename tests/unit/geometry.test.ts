import { expect, test } from "vitest";

import { VIEW_EXTENT } from "../../packages/core/src/constants.js";
import { radiusAt, SAMPLE_ANGLES } from "../../packages/core/src/geometry/silhouette.js";
import { createEngine, defineShape, SHAPES } from "../../packages/core/src/index.js";

test("the last radius interpolates back to the first across the angular seam", () => {
  const profile = [1, 2, 3, 4];
  expect(radiusAt(profile, -Math.PI / 4)).toBeCloseTo(2.5);
  expect(radiusAt(profile, (7 * Math.PI) / 4)).toBeCloseTo(2.5);
  expect(radiusAt(profile, 2 * Math.PI)).toBe(1);
});

test("every preset keeps both eye outlines inside the clearance profile at extreme gaze", () => {
  for (const shape of SHAPES) {
    const avatar = createEngine({ shape });
    for (const yaw of [-65, 65]) {
      avatar.setLook({ yaw, pitch: 35, mix: 1, wander: 0 });
      const { eyes } = avatar.sample(0, 32);
      expect(eyes, shape.id).toHaveLength(2);
      for (const eye of eyes) {
        const overflow = eye.points.map(({ x, y }) => {
          const angle = Math.atan2(y, x);
          const limit = Math.min(radiusAt(shape.radii, angle), radiusAt(shape.safeRadii, angle));
          return Math.hypot(x, y) - limit;
        });
        expect(Math.max(...overflow), shape.id).toBeLessThanOrEqual(1e-9);
      }
    }
  }
});

test("an outline without any eye clearance omits both eyes", () => {
  const shape = defineShape({ radii: [1], safeRadii: [0] });
  expect(createEngine({ shape }).sample(0).eyes).toEqual([]);
});

test("an oversized, shifted outline still fits the canvas after rotation", () => {
  const shape = defineShape({ radii: [1, 0.5, 1.2, 0.9], zoom: 4, shiftY: 3 });
  const { transform, body } = createEngine({ shape, state: "think" }).sample(0);
  const cos = Math.cos(transform.roll);
  const sin = Math.sin(transform.roll);
  const extents = SAMPLE_ANGLES.map((angle, i) => {
    const x = body.radii[i]! * Math.cos(angle) * transform.scaleX;
    const y = body.radii[i]! * Math.sin(angle) * transform.scaleY;
    return Math.max(
      Math.abs(transform.x + x * cos - y * sin),
      Math.abs(transform.y + x * sin + y * cos),
    );
  });

  expect(Math.max(...extents)).toBeLessThanOrEqual(VIEW_EXTENT / 2);
});

test("optical sizing enlarges the eyes of small avatars without changing the body", () => {
  const avatar = createEngine();
  const icon = avatar.sample(0, 32);
  const full = avatar.sample(0, 320);
  expect(icon.transform).toEqual(full.transform);
  expect(icon.eyes[0]!.width).toBeGreaterThan(full.eyes[0]!.width);
});
