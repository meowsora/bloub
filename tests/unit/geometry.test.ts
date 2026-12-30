import { expect, expectTypeOf, test } from "vitest";

import { CONTOURS } from "../../packages/core/src/catalog/contours.js";
import { PATH_POINTS, RADIAL_SAMPLES, VIEW_EXTENT } from "../../packages/core/src/constants.js";
import { parsePath } from "../../packages/core/src/geometry/curves.js";
import { radiusAt, SAMPLE_ANGLES } from "../../packages/core/src/geometry/silhouette.js";
import { createEngine, defineShape, EXPRESSIONS, SHAPES } from "../../packages/core/src/index.js";

test("all preset paths consist of closed cubic segments", () => {
  for (const [id, path] of Object.entries(CONTOURS)) {
    const controls = parsePath(path);
    expect(
      controls.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)),
      id,
    ).toBe(true);
    expect(controls.at(-1), id).toEqual(controls[0]);
    expect(controls.length, id).toBe(1 + 3 * path.split("C").slice(1).length);
  }
});

test("every preset fits the shader buffers without resizing", () => {
  for (const shape of SHAPES) {
    expect(shape.radii, shape.id).toHaveLength(RADIAL_SAMPLES);
    expect(shape.safeRadii, shape.id).toHaveLength(RADIAL_SAMPLES);
    expectTypeOf(shape.travel).toEqualTypeOf<readonly [number, number]>();
  }
  for (const face of EXPRESSIONS) {
    const frame = createEngine({ expression: face }).sample(0, 32);
    expect(frame.eyes, face.id).toHaveLength(2);
    for (const eye of frame.eyes) {
      expect(eye.points, face.id).toHaveLength(PATH_POINTS);
    }
  }
});

test("custom eye travel stays independent of the caller's pair", () => {
  const travel: [number, number] = [0.4, 0.5];
  const shape = defineShape({ radii: [1], travel });

  travel[0] = 0;
  expect(shape.travel).toEqual([0.4, 0.5]);
});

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

test("avatars share the preset outline directly", () => {
  const circle = SHAPES.find((shape) => shape.id === "circle")!;
  const first = createEngine({ shape: circle });
  const second = createEngine({ shape: circle });
  const { radii } = first.sample(0).body;

  expect(radii).toBe(second.sample(0).body.radii);
  expect(radii).toBe(circle.radii);
  expectTypeOf(radii).toEqualTypeOf<readonly number[]>();
});

test("sampling reuses the custom outline and keeps the source samples independent", () => {
  const radii = SAMPLE_ANGLES.map(() => 1);
  const custom = defineShape({ radii });
  const engine = createEngine({ shape: custom });

  expect(engine.sample(0).body.radii).toBe(custom.radii);
  radii[0] = 0;
  expect(custom.radii[0]).toBe(1);
});

test.each([1, SAMPLE_ANGLES.length])(
  "engines sharing raw %i-point geometry expose a stable read-only outline",
  (length) => {
    const radii = Array<number>(length).fill(1);
    const shape = { radii, zoom: 1, shiftY: 0 };
    const first = createEngine({ shape });
    const second = createEngine({ shape });
    const outline = first.sample(0).body.radii;

    expectTypeOf(outline).toEqualTypeOf<readonly number[]>();
    const other = second.sample(0);
    expect(other.body.radii).toBe(outline);
    expect(other.eyes).toHaveLength(2);
    expect(outline).toHaveLength(SAMPLE_ANGLES.length);
    expect(outline[0]).toBe(1);
    expect(radii[0]).toBe(1);
  },
);

test("a radius callback samples the full grid exactly once", () => {
  const angles: number[] = [];
  const shape = defineShape({
    radius(angle) {
      angles.push(angle);
      return 1;
    },
  });
  const engine = createEngine({ shape });
  engine.sample(0);
  engine.sample(1);
  expect(angles).toEqual(SAMPLE_ANGLES);
  expect(shape.radii).toHaveLength(RADIAL_SAMPLES);
});

test("fitting snapshots full-length body and clearance arrays", () => {
  const radii = SAMPLE_ANGLES.map(() => 1);
  const safeRadii = SAMPLE_ANGLES.map(() => 0.8);
  const shape = { radii, safeRadii, zoom: 1, shiftY: 0 };
  const engine = createEngine({ shape });
  const before = engine.sample(0);

  radii.fill(0);
  safeRadii.fill(0);
  expect(before.body.radii[0]).toBe(1);
  expect(before.eyes).toHaveLength(2);
  expect(engine.sample(0)).toEqual(before);
});
