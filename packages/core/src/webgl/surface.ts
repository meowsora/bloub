import type { AvatarColors, Frame } from "../drawing.js";
import type { Point } from "../geometry/silhouette.js";
import type { StateValue } from "../states/index.js";
import type { Primitives } from "./primitives.js";

/** Pointer relative to the canvas center, in reference radii. */
interface Contact extends Point {
  readonly pressed: boolean;
}

type SurfaceErrorPhase = "create" | "draw" | "release" | "dispose";

/** A material instance belongs to one player. */
interface SurfaceBinding {
  readonly create: SurfaceFactory;
  readonly owner: object;
}

/** Presentation data for a single draw. */
interface SurfaceInput extends SurfaceBinding {
  readonly options: object;
  /** Same optical size as expressionAt, in CSS pixels before device scaling. */
  readonly size: number;
  readonly clock: number;
  readonly state: StateValue;
  readonly still: boolean;
  readonly contact: Contact | null;
  readonly onError: (phase: SurfaceErrorPhase, cause: unknown) => void;
}

interface Surface {
  drawBody(frame: Frame, colors: AvatarColors, pixel: number, input: SurfaceInput): void;
  release?(instance: object): void;
  dispose(): void;
}

type SurfaceFactory = (gl: WebGL2RenderingContext, primitives: Primitives) => Surface;

export type { Contact, Surface, SurfaceBinding, SurfaceErrorPhase, SurfaceFactory, SurfaceInput };
