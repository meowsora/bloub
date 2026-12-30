export type { SpeechTiming } from "../animation/speech.js";
export { DEFAULT_SIZE } from "./options.js";
export { mountAvatar } from "./mount.js";
export type { AvatarHandle, AvatarOptions, MountedAvatar, RenderStatus } from "./types.js";

export { flat } from "../materials/flat/index.js";
export { plush } from "../materials/plush/index.js";
export { sticker } from "../materials/sticker/index.js";
export { matrix } from "../materials/matrix/index.js";
export type { MaterialValue, MaterialError } from "../materials/material.js";
export { defineMaterial } from "../materials/custom.js";
export type {
  ConfiguredMaterial,
  MaterialDefinition,
  MaterialRenderer,
  MaterialContext,
  BodyInput,
} from "../materials/custom.js";
export type { Paint } from "../webgl/paint.js";
