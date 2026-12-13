import { dressedLeg, shoe } from "./legs.js";

// Coordinates in the original trouser drawing, measured from the floor.
// The far shoe sits a little higher on the flagstones than the near one.
function leg(view, [hipX, hipY], [kneeX, kneeY], [ankleX, floor], side = 1) {
  return {
    hip: { x: hipX, y: hipY },
    knee: { x: kneeX, y: kneeY },
    foot: { x: ankleX, y: floor - shoe.sole },
    view, side
  };
}

const poses = {
  study: [
    leg("profile", [-2, -228], [-15, -119], [-18, -3], -1),
    leg("front", [54, -228], [49, -119], [37, 0], -1)
  ],
  front: [
    leg("front", [-20, -218], [-22, -115], [-23, -3]),
    leg("front", [31, -218], [29, -114], [31, 0])
  ],
  back: [
    leg("back", [27, -218], [28, -126], [30, -3]),
    leg("back", [-21, -218], [-22, -124], [-23, 0])
  ],
  left: [
    leg("profile", [-9, -218], [1, -120], [17, -5], -1),
    leg("profile", [-9, -216], [-17, -118], [-14, 0], -1)
  ],
  right: [
    leg("profile", [3, -219], [-6, -121], [-23, -5]),
    leg("profile", [3, -217], [12, -119], [9, 0])
  ]
};

function shadow(ctx, x, y, width, height, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, `rgba(44, 24, 12, ${opacity})`);
  shade.addColorStop(1, "rgba(44, 24, 12, 0)");
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function ground(ctx, legs) {
  shadow(ctx, 16, 4, 110, 22, .32);
  for (const { foot, view, side } of legs) {
    const profile = view === "profile";
    const center = profile ? (shoe.heel + shoe.toe) / 2 : 0;
    const x = foot.x + side * center, y = foot.y + shoe.sole;
    shadow(ctx, x, y, profile ? 51 : 31, 8, .42);
    if (profile) {
      // Leave a little light under the arch between the heel and toe.
      shadow(ctx, foot.x + side * (shoe.heel + 9), y, 17, 3, .72);
      shadow(ctx, foot.x + side * (shoe.toe - 13), y, 23, 3, .72);
    } else {
      shadow(ctx, x, y, 21, 3, .72);
    }
  }
}

function studyCoat(ctx, image) {
  // Follow the split hem of the study painting, hiding its old trousers and boots.
  ctx.translate(-320, -588);
  ctx.clip(new Path2D(`M0 0 H576 V365 L443 389 L399 401 L350 419 Q342 361 323 301
    Q311 301 299 287 Q286 330 285 382 L277 387 L272 409 L0 382Z`));
  ctx.drawImage(image, 44, 4, 428, 592);
}

async function watercolor(name) {
  const image = new Image();
  image.src = new URL(`assets/wizard/${name}.webp`, import.meta.url);
  await image.decode();
  return image;
}

// All five poses sample wool, satchel leather and paper grain from this sheet.
const back = watercolor("back");

async function paintWizard(canvas) {
  const pose = canvas.dataset.pose;
  const [far, near] = poses[pose];
  const [fabric, body] = await Promise.all([back, pose === "back" ? back : watercolor(pose)]);

  // Paint once at the native 2× study resolution. CSS scales the entire scene.
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.scale(canvas.width / 480, canvas.height / 640);
  ctx.translate(288, 600);
  ctx.save();
  // The upright drawings and trouser patterns use 76 units per 100 study pixels.
  ctx.scale(1 / .76, 1 / .76);
  ground(ctx, poses[pose]);
  if (pose === "study") {
    ctx.fillStyle = "#4b2c1e";
    ctx.fill(new Path2D("M-32 -235 H28 L32 -156 H-43Z"));
  }
  dressedLeg(ctx, fabric, far, true);
  dressedLeg(ctx, fabric, near, false);
  if (pose !== "study") {
    // Stop in the transparent gap below the hem to keep the next row out
    // of the smoothing filter. The upper bodies were painted at 2.75×.
    ctx.drawImage(body, 0, 0, 216 * 2.75, 316 * 2.75, -96, near.hip.y - 236, 216, 316);
  }
  ctx.restore();
  if (pose === "study") studyCoat(ctx, body);
  ctx.restore();
}

for (const canvas of document.querySelectorAll("canvas[data-pose]")) {
  paintWizard(canvas).catch(error => {
    canvas.hidden = true;
    console.error("Could not paint the wizard", error);
  });
}
