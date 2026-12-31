import type { ColorOptions, Frame } from "@meowsora/bloub-core";

const extent = 3.05;

function draw(canvas: HTMLCanvasElement, frame: Frame, colors: ColorOptions) {
  const ctx = canvas.getContext("2d")!;
  const { body, transform, eyes } = frame;
  const width = canvas.width;

  ctx.clearRect(0, 0, width, width);
  ctx.save();
  ctx.translate(width / 2, width / 2);
  ctx.scale(width / extent, width / extent);
  ctx.translate(transform.x, transform.y);
  ctx.rotate(transform.roll);
  ctx.scale(transform.scaleX, transform.scaleY);

  ctx.fillStyle = colors.body;
  ctx.beginPath();
  body.radii.forEach((radius, i) => {
    const angle = (i * 2 * Math.PI) / body.radii.length;

    ctx.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
  });
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = colors.eyes;
  for (const eye of eyes) {
    ctx.beginPath();
    for (const p of eye.points) {
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export { draw };
