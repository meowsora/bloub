import { demoSize } from "@/constants";

const setup = `import { mountAvatar, flat } from "@meowsora/bloub-core/player";

const canvas = document.createElement("canvas");
document.body.append(canvas);`;

const vanilla = {
  level: `${setup}

const options = { material: flat, state: "speak", size: 96 };
const bot = mountAvatar(canvas, options);

export function setLevel(level) {
  bot.update({ ...options, level });
}`,
  speech: `${setup}

const accents = [2.29, 3.94, 6.46];
const secondSentence = 3.12;
const bot = mountAvatar(canvas, { material: flat, state: "speak" });

export function syncReply(time, level, ended) {
  bot.update({
    material: flat,
    state: "speak",
    expression: time < secondSentence ? "concern" : "smile",
    level,
    speech: { time, accents, ended },
  });
}`,
  controls: `${setup}

const bot = mountAvatar(canvas, { material: flat, state: "think" });
let paused = false;

function button(label, action) {
  const element = document.createElement("button");

  element.textContent = label;
  element.onclick = action;
  document.body.append(element);

  return element;
}

const wink = button("Wink", () => bot.play("wink"));
const pause = button("Pause", () => setPaused(!paused));

function setPaused(value) {
  paused = value;
  wink.disabled = value;
  pause.textContent = value ? "Resume" : "Pause";
  bot.update({ material: flat, state: "think", paused });
}`,
  render: `${setup}

const message = document.createElement("span");
canvas.after(message);

const bot = mountAvatar(canvas, {
  material: flat,
  size: 80,
  onRenderStatus(status) {
    if (status === "unavailable" || status === "error") {
      bot.destroy();
      canvas.remove();
      message.textContent = "Preview unavailable";
    } else {
      message.textContent = status === "lost" ? "Recovering…" : "";
    }
  },
});`,
  shapes: `${setup}

const bot = mountAvatar(canvas, { material: flat });

export function setShape(id) {
  bot.update({ material: flat, shape: id, expression: "smile" });
}

setShape("cloud");`,
  colors: `${setup}

const rose = {
  light: { body: "#E87493", eyes: "#302D34" },
  dark: { body: "#923854", eyes: "#FFFFFF" },
};

const options = { material: flat, shape: "cloud", size: 96 };
const bot = mountAvatar(canvas, { ...options, color: rose.light });

export function setTheme(theme) {
  bot.update({ ...options, color: rose[theme] });
}

setTheme("dark");`,
  custom: `import { mountAvatar } from "@meowsora/bloub-core/player";

import { aurora, float, mellow, petal, shy } from "./character.js";

const canvas = document.createElement("canvas");
const button = document.createElement("button");
document.body.append(canvas, button);

const bot = mountAvatar(canvas, {
  size: ${demoSize},
  shape: petal,
  expression: mellow,
  state: float,
  follow: true,
  material: aurora.with({ strength: 0.7 }),
});

button.textContent = "Bow left";
button.onclick = () => bot.play(shy, "left");`,
};

export { vanilla };
