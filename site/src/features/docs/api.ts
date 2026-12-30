import type { Chapter } from "./chapters";

interface Section {
  id: Chapter;
  anchor?: string;
  values?: string;
  types?: string;
}

const catalog: Section[] = [
  { id: "define-shape", values: "defineShape", types: "ShapeOptions CustomShape" },
  { id: "define-color", values: "defineColor", types: "ColorOptions CustomColor" },
  {
    id: "define-expression",
    values: "defineExpression",
    types: "ExpressionOptions CustomExpression",
  },
  { id: "define-state", values: "defineState", types: "StateOptions CustomState StatePose" },
  { id: "define-state", anchor: "pose", types: "MotionPose" },
  { id: "define-action", values: "defineAction", types: "ActionOptions CustomAction ActionPose" },
  { id: "shapes", values: "SHAPES DEFAULT_SHAPE", types: "ShapeId ShapeValue" },
  {
    id: "expressions",
    values: "EXPRESSIONS DEFAULT_EXPRESSION",
    types: "ExpressionId ExpressionValue",
  },
  { id: "gaze", types: "View ViewValue" },
  { id: "colors", values: "COLORS DEFAULT_COLOR", types: "ColorId ColorValue" },
  { id: "colors", anchor: "theme", types: "Theme" },
  { id: "states", values: "STATES DEFAULT_STATE", types: "StateId StateValue" },
  { id: "actions", values: "ACTIONS", types: "ActionId ActionValue ActionDirection" },
];

const player: Section[] = [
  { id: "controls", types: "AvatarHandle" },
  { id: "options", types: "AvatarOptions" },
  { id: "level", anchor: "speech", types: "SpeechTiming" },
  { id: "render", types: "RenderStatus" },
  { id: "materials", values: "flat plush sticker matrix", types: "MaterialValue" },
  {
    id: "define-material",
    values: "defineMaterial",
    types: "ConfiguredMaterial MaterialDefinition",
  },
  { id: "define-material", anchor: "create", types: "MaterialContext MaterialRenderer" },
  { id: "define-material", anchor: "drawbody", types: "BodyInput Paint" },
  { id: "define-material", anchor: "errors", types: "MaterialError" },
];

interface PackageGroup {
  names: string[];
  sections: Section[];
}

const components: PackageGroup = {
  names: [
    "@meowsora/bloub-react",
    "@meowsora/bloub-vue",
    "@meowsora/bloub-svelte",
    "@meowsora/bloub-solid",
  ],
  sections: [
    { id: "component", values: "BloubBot" },
    { id: "props", types: "BloubBotProps" },
    ...catalog,
    ...player,
  ],
};

const browser: PackageGroup = {
  names: ["@meowsora/bloub-core/player"],
  sections: [
    { id: "player", values: "mountAvatar", types: "MountedAvatar" },
    { id: "options", anchor: "appearance", values: "DEFAULT_SIZE" },
    ...player,
  ],
};

const engine: PackageGroup = {
  names: ["@meowsora/bloub-core"],
  sections: [
    { id: "engine", values: "createEngine", types: "AvatarEngine" },
    { id: "engine", anchor: "engineoptions", types: "EngineOptions" },
    { id: "engine", anchor: "setlook", types: "Look" },
    { id: "engine", anchor: "setspeech", types: "SpeechTiming" },
    { id: "expression-at", values: "expressionAt" },
    ...catalog,
    { id: "shapes", types: "Shape" },
    { id: "expressions", types: "Expression" },
    { id: "colors", types: "PaletteColor" },
    { id: "define-material", anchor: "drawbody", types: "Rgb AvatarColors" },
    { id: "geometry", anchor: "shapegeometry", types: "ShapeGeometry" },
    { id: "geometry", anchor: "face", types: "Face HeadGaze" },
    { id: "geometry", anchor: "eyeshape", types: "EyeShape" },
    { id: "frame", types: "Point Silhouette Frame RenderedEye Transform" },
  ],
};

const packages = [components, browser, engine];

function packageAnchor(name: string) {
  return name.split("/").slice(1).join("-");
}

export { packages, packageAnchor };
