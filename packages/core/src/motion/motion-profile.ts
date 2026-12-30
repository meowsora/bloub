import { styleOf } from "../catalog/expressions.js";
import type { ExpressionId } from "../catalog/expressions.js";
import type { Face } from "../geometry/face.js";

/** Travel and time multipliers for a restrained performance. */
const SOFT_GAIN = 0.68;
const SOFT_TIME = 1.08;

/** Adapt a clip to the style of a face. Loops keep their period and only soften their travel. */
function resolveMotionProfile(
  face: Face,
  { softFor, loop, adapt }: { softFor: readonly ExpressionId[]; loop: boolean; adapt: boolean },
) {
  const { preset, lid, blink, amplitude, durationScale } = styleOf(face);
  const soft = softFor.includes(preset);
  return {
    expression: preset,
    lid,
    blink,
    gain: !adapt ? 1 : (loop ? 1 : amplitude) * (soft ? SOFT_GAIN : 1),
    time: loop || !adapt ? 1 : durationScale * (soft ? SOFT_TIME : 1),
  };
}

export { resolveMotionProfile };
