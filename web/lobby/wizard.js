import { clamp, figureScale, perspective, roomSize } from "./floor.js";
import { artUnit, gaitPose, projectJoint } from "./gait.js";
import { bearing } from "./walk.js";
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
  for (const { foot, view, side, contact, pitch = 0 } of legs) {
    const profile = view === "profile";
    const { x, y, lift } = contact ?? { x: foot.x, y: foot.y + shoe.sole, lift: 0 };
    const height = clamp(1 - lift / 12, 0, 1);
    const center = profile ? (shoe.heel + shoe.toe) / 2 : 0;
    shadow(ctx, x + side * center, y, profile ? 51 : 31, 8, .42 * height);
    if (lift) continue;
    if (profile) {
      // Roll the contact shadow from heel to toe as the shoe tilts.
      const roll = clamp(pitch * 5, -1, 1);
      shadow(ctx, x + side * (shoe.heel + 9), y, 17, 3, .72 * (1 - Math.max(0, roll)));
      shadow(ctx, x + side * (shoe.toe - 13), y, 23, 3, .72 * (1 + Math.min(0, roll)));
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

// Outline the near sleeve, hand and pencil in each profile painting. The
// shoulder stays pinned while the arm counters the leg on that same side.
const profiles = {
  right: {
    shoulder: [242, 335],
    panel: "M194 340 Q188 275 244 275 Q291 278 296 344 L304 483 L327 576 L350 663 L362 780 L262 777 L235 654 L206 545 L197 454 Z",
    outline: "M193 350 Q191 279 241 278 Q289 277 291 347 L291 429 Q298 466 299 490 L316 579 L321 579 L337 636 L327 641 L343 684 Q354 730 330 746 L354 769 L345 768 L323 751 Q276 748 282 713 L279 665 L252 665 L231 606 L236 603 L201 493 L195 411 Z"
  },
  left: {
    shoulder: [308, 333],
    panel: "M252 352 Q267 268 311 273 Q369 277 364 353 L351 460 L335 555 L324 658 L297 763 L209 766 L215 675 L239 544 Z",
    outline: "M259 348 Q267 275 311 276 Q356 275 359 351 L353 441 L347 508 L325 597 L332 601 L314 660 L290 663 L286 707 Q289 741 252 748 Q218 743 224 688 L240 642 L230 632 L242 581 L247 581 L255 505 Q251 487 259 470 Z"
  }
};

function coat(ctx, sheets, facing) {
  const { panel } = profiles[facing], [x] = profiles[facing].shoulder;
  ctx.drawImage(sheets[facing], 0, 0, 594, 869, 0, 0, 594, 869);
  ctx.save();
  ctx.clip(new Path2D(panel));
  // Continue the coat behind the swinging sleeve with the plain wool panel.
  ctx.drawImage(sheets.back, 295, 552, 92, 270, x - 64, 270, 155, 294);
  ctx.drawImage(sheets.back, 277, 548, 136, 282, facing === "right" ? 222 : 195, 556, 148, 285);
  ctx.restore();
}

function upperBody(ctx, sheets, facing, swing) {
  const sheet = sheets[facing], profile = profiles[facing];
  if (!profile || !swing) {
    // Stop in the transparent gap before the next row of the sheet.
    ctx.drawImage(sheet, 0, 0, 216 * 2.75, 316 * 2.75, -96, -236, 216, 316);
    return;
  }
  const [x, y] = profiles[facing].shoulder;
  const sleeve = new Path2D(profile.outline);
  ctx.translate(-96, -236);
  ctx.scale(1 / 2.75, 1 / 2.75);
  const side = facing === "right" ? 1 : -1;
  function arm(rotation, far) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.translate(-x, -y);
    ctx.clip(sleeve);
    const bottom = far ? 747 : 778;
    ctx.drawImage(sheet, 0, 0, 594, bottom, 0, 0, 594, bottom);
    ctx.restore();
  }
  arm(side * (.07 - .36 * swing), true);
  coat(ctx, sheets, facing);
  arm(side * (.07 + .36 * swing), false);
}

// Only the four three-quarter views need the turn sheet. Clip out the
// original boots so every angle wears the same trousers and Oxfords.
function quarterTurn(index) {
  const side = index < 4 ? 1 : -1;
  const back = index === 3 || index === 5;
  const offset = side === 1 ? -5 : 11;
  const gap = back ? -15 : 15;
  const far = offset + gap * side, near = offset - gap * side;
  return [
    leg(back ? "back" : "front", [far, -216], [far, -119], [far - 4 * side, -3], side),
    leg("profile", [near, -216], [near, -119], [near - 4 * side, 0], side)
  ];
}

function stride(w) {
  const pose = gaitPose(w);
  const profile = w.facing === "left" || w.facing === "right";
  const side = w.facing === "left" ? -1 : 1;
  const unit = artUnit * figureScale(w.gait.y);
  if (!profile) pose.legs.sort((a, b) => a.ankle.z - b.ankle.z);
  const legs = pose.legs.map(limb => {
    const { x, y, lift } = pose.feet[limb.index];
    return {
      hip: projectJoint(limb.hip), knee: projectJoint(limb.knee), foot: limb.shoeOrigin,
      view: profile ? "profile" : w.facing, side, size: limb.shoeScale,
      pitch: profile ? limb.pitch : 0, sole: limb.sole, vamp: limb.vamp,
      contact: { x: (x - w.gait.x) / unit, y: (y - w.gait.y) / unit, lift }
    };
  });
  const lean = profile ? side * (.045 * Math.abs(pose.arm) + .01 * Math.abs(pose.weight)) : pose.weight * .003;
  return { legs, pelvis: projectJoint(pose.pelvis), lean, swing: pose.arm };
}

function draw(ctx, sheets, facing, motion) {
  const { legs, pelvis, lean, swing } = motion;
  ctx.save();
  ctx.scale(artUnit, artUnit);
  ground(ctx, legs);
  if (facing === "study") {
    ctx.fillStyle = "#4b2c1e";
    ctx.fill(new Path2D("M-32 -235 H28 L32 -156 H-43Z"));
  }
  dressedLeg(ctx, sheets.back, legs[0], true);
  dressedLeg(ctx, sheets.back, legs[1], false);
  if (typeof facing === "number") {
    ctx.translate(-160, -466);
    ctx.clip(new Path2D("M0 0 H320 V313 Q160 339 0 313Z"));
    ctx.drawImage(sheets.pivot, 4 * 320, Math.floor(facing / 2) * 492, 320, 492, 0, 0, 320, 492);
  } else if (facing !== "study") {
    ctx.translate(pelvis?.x ?? 0, pelvis?.y ?? legs[1].hip.y);
    if (lean) ctx.rotate(lean);
    upperBody(ctx, sheets, facing, swing);
  }
  ctx.restore();
  if (facing === "study") studyCoat(ctx, sheets.study);
}

function paint(canvas, sheets, facing, walker) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.scale(2, 2);
  ctx.translate(288, walker ? 632 : 600);
  const motion = walker?.gait ? stride(walker) : { legs: poses[facing] ?? quarterTurn(facing) };
  draw(ctx, sheets, facing, motion);
  ctx.restore();
}

export async function loadArtwork(turns) {
  const names = Object.keys(poses);
  if (turns) names.push("pivot");
  return Object.fromEntries(await Promise.all(names.map(async name => [name, await watercolor(name)])));
}

export function paintStill(canvas, sheets) {
  paint(canvas, sheets, canvas.dataset.pose);
}

const compass = ["front", "right", "back", "left"];

// At the widest crop (12:5) a planted shoe can trail behind the body by
// more than half a tile. Keep room below that shoe until it lifts.
const wideHeight = roomSize.width / 2.4;

function focus(w) {
  const back = .78 + Math.min(0, w.y - 847) * .002;
  const lowest = w.gait ? Math.max(w.gait.feet[0].y, w.gait.feet[1].y) : w.y;
  const front = (lowest + 10 - wideHeight) / (roomSize.height - wideHeight);
  return clamp(Math.max(back, front), 0, 1);
}

export function wizardPainter(canvas, sheets) {
  let lastDrawing;
  return w => {
    const frame = w.gait ?? w;
    // Preserve the original crop at the terrarium. At the extremes of the
    // floor a widescreen frame needs more space for the head or shoes.
    canvas.parentElement.style.setProperty("--focus", focus(w) * 100 + "%");
    const index = bearing(w.heading, 8);
    const facing = w.turn ? compass[index / 2] ?? index : w.facing;
    // The prototype holds both the drawing and its position until the
    // next foot exposure. A new exposure replaces the pair of footprints.
    const drawing = w.gait?.feet ?? facing;
    if (lastDrawing === drawing) return;
    lastDrawing = drawing;
    canvas.style.left = frame.x / roomSize.width * 100 + "%";
    canvas.style.top = frame.y / roomSize.height * 100 + "%";
    canvas.style.setProperty("--perspective", perspective(frame.y));
    paint(canvas, sheets, facing, w);
  };
}
