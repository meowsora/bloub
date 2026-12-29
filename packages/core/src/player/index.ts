export { DEFAULT_SIZE } from "./options.js";
export { mountAvatar } from "./mount.js";
export type { SpeechTiming } from "./speech.js";
export type { AvatarHandle, AvatarOptions, MountedAvatar, RenderStatus } from "./types.js";

export { MATERIALS } from "../material.js";
export type { MaterialId } from "../material.js";
export { DEFAULT_MATERIAL } from "../materials/index.js";
export { defineMaterial } from "../materials/custom.js";
export type {
  MaterialValue,
  CustomMaterial,
  ConfiguredMaterial,
  MaterialDefinition,
  MaterialRenderer,
  MaterialContext,
  MaterialError,
  BodyInput,
} from "../materials/custom.js";
export type { Paint } from "../webgl/paint.js";
export type { PathData, PathStyle } from "../webgl/paint-path.js";
