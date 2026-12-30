import type { AvatarColors, Frame } from "../frame.js";
import type { Point } from "../geometry/silhouette.js";
import type { StateValue } from "../motion/registry.js";
import type { Primitives } from "./primitives.js";
import type { Program } from "./program.js";

/** Pointer relative to the canvas center, in reference radii. */
interface Contact extends Point {
  readonly pressed: boolean;
}

type SurfaceErrorPhase = "create" | "draw" | "release" | "dispose";

type SurfaceErrorListener = (phase: SurfaceErrorPhase, cause: unknown) => void;

/** Presentation data for a single draw. */
interface SurfaceInput<P extends object = object> {
  readonly frame: Frame;
  readonly colors: AvatarColors;
  readonly options: Readonly<P>;
  /** Identity of the avatar's material instance. */
  readonly instance: object;
  /** Side length in CSS pixels, before device scaling. */
  readonly size: number;
  /** Reference radii per buffer pixel. */
  readonly pixel: number;
  /** Playback time in seconds. */
  readonly time: number;
  /** Selected state ID or original custom state. Transitions expose the target and actions keep it. */
  readonly state: StateValue;
  /** Hold any simulation while true. */
  readonly paused: boolean;
  readonly contact: Contact | null;
}

interface Surface {
  draw(input: SurfaceInput): void;
  release?(instance: object): void;
}

/** The renderer runs every cleanup in reverse order, even if creation fails. */
interface SurfaceContext {
  readonly gl: WebGL2RenderingContext;
  readonly primitives: Primitives;
  onDispose(cleanup: () => void): void;
  /** Compile a program that lives as long as the surface. */
  program(vertex: string, fragment: string): Program;
}

type SurfaceFactory = (context: SurfaceContext) => Surface;

export type {
  Surface,
  SurfaceContext,
  SurfaceErrorListener,
  SurfaceErrorPhase,
  SurfaceFactory,
  SurfaceInput,
};
