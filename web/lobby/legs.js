// Extra length ahead of the laces, in the original drawing units.
const toeExtension = 7.0;
export const shoe = { heel: -16, toe: 42 + toeExtension, sole: 21 };

// Sample a wider strip of leather without stretching the grain at the heel.
const profileWidth = 71 + toeExtension;
const textureRatio = profileWidth / 71;

function wash(ctx, x0, y0, x1, y1, colors) {
  const paint = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}

function draw(ctx, path, fill, line, width = .8) {
  const shape = new Path2D(path);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(shape);
  }
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = width;
    ctx.stroke(shape);
  }
  return shape;
}

// Sample the painted flap of the satchel under a dark umber wash. The
// grain stays registered to the shoe at every scale.
function leather(ctx, texture, path, view) {
  const profile = view === "profile";
  const left = profile ? -21 : -18, width = profile ? profileWidth : 36;
  const shape = draw(ctx, path, "#574335", "#49362ba1", .65);
  ctx.save();
  ctx.clip(shape);
  ctx.drawImage(texture, 135, 552, profile ? 46 * textureRatio : 46, 34, left, -8, width, 27);
  ctx.fillStyle = wash(ctx, 0, -2, 0, 17, ["#171c22ed", "#1c232bd4", "#212732c5", "#171c23ea"]);
  ctx.fillRect(left, -8, width, 27);
  if (profile) {
    scuff(ctx, -14, 8, 8);
    scuff(ctx, shoe.toe - 1, 8, 8);
  } else {
    scuff(ctx, -6, 9, 8);
  }
  ctx.globalCompositeOperation = "soft-light";
  // The same paper grain as the coat breaks up the pigment at the edges.
  ctx.drawImage(texture, 285, 573, profile ? 106 * textureRatio : 63, 58, left, -8, width, 27);
  ctx.restore();
}

function scuff(ctx, x, y, radius) {
  const worn = ctx.createRadialGradient(x, y, 0, x, y, radius);
  worn.addColorStop(0, "#d9bca058");
  worn.addColorStop(1, "#d7b08500");
  ctx.fillStyle = worn;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const seam = "#38261da6", rub = "#dfbd9073";

function welt(ctx, texture, path, width = 71) {
  const sole = wash(ctx, 0, 13, 0, shoe.sole, ["#1d1d1f", "#3b3837", "#27282d", "#1c1e21"]);
  const shape = draw(ctx, path, sole, seam, .6);
  ctx.save();
  ctx.clip(shape);
  ctx.globalCompositeOperation = "soft-light";
  ctx.drawImage(texture, 294, 701, 113 * width / 71, 22, -21, 12, width, 10);
  ctx.restore();
}

// A cap-toe Oxford with a worn welt and a stacked leather heel.
function oxford(ctx, texture, view, soleDepth, vamp) {
  ctx.lineJoin = ctx.lineCap = "round";

  if (view === "profile") {
    const tip = shoe.toe + 6.5;
    leather(ctx, texture, `M-19 15 Q-20 8 -15 -5 Q-3 -2 12 -7 Q17 -7 25 2
      C33 5 ${tip - 1.5} 2 ${tip - .5} 13 Q${tip - 11.5} 18 15 16Z`, view);
    draw(ctx, "M-18 4 Q-5 4 -2 14 M7 0 Q9 7 18 10 Q22 9 26 4", null, seam, .65);
    draw(ctx, "M-17 5 Q-10 5 -7 8 M-15 8 l1.5 -.3 M10 5 Q13 8 18 9", null, rub, .55);
    draw(ctx, "M23 10 L26 6 M27 11 L29 7", null, "#3f2c235c", .6);
    for (let i = 0; i < 4; i++) {
      const x = 12 + i * 2.8, y = -1 + i * 2;
      draw(ctx, `M${x} ${y} q1 -2 4 -3`, null, "#352922d9", 1.35);
      draw(ctx, `M${x} ${y} l.6 -.5`, null, "#d7b37eac", .9);
    }
    welt(ctx, texture, `M-20 13 Q-8 12 9 14.5 Q33 18 ${tip} 12 Q${tip} 14.5 ${shoe.toe} ${shoe.sole}
      H28 Q18 21 3 17 L2 21 H${shoe.heel} Q-20 19.6 -20 18Z`, profileWidth);
    draw(ctx, `M-17 15 Q-6 14 7 16 M14 16.5 Q29 19 ${shoe.toe + 2} 15 M-15 18 L-5 18.3`, null, rub, .5);

    // Move the toe cap's stitching and wear together, leaving the instep fixed.
    ctx.save();
    ctx.translate(toeExtension, 0);
    draw(ctx, "M30 4 Q36 8 35 15", null, seam, .65);
    draw(ctx, "M31 5 L34 8 M39 7 Q42 7 45 9 M40 10 l1.3 -.7 M37 12 l.5 -.6", null, rub, .55);
    draw(ctx, "M41 11 l2 -1", null, "#3f2c235c", .6);
    draw(ctx, "M38 19 l2 -.4 M42 18 l1 -.3", null, rub, .5);
    ctx.restore();
    return;
  }

  const back = view === "back", edge = back ? 15 : 17;
  if (soleDepth > 0) {
    const bottom = shoe.sole + soleDepth;
    draw(ctx, `M-15 13 Q-11 22 -13 ${bottom-5} Q0 ${bottom+5} 13 ${bottom-5} Q11 22 15 13Z`,
      wash(ctx, -13, 0, 13, 0, ["#342b24","#675140","#44362c"]), seam);
    if (soleDepth > 18) {
      draw(ctx, "M-11 24 Q0 28 11 24 M-10 26 Q0 30 10 26", null, seam);
    }
    draw(ctx, `M-9 ${bottom-6} Q0 ${bottom-3} 8 ${bottom-6}`, null, rub, .6);
  }
  if (vamp) {
    draw(ctx, `M-13 -2 H13 L15 ${vamp+12} H-15Z`, "#49372e", seam);
    ctx.translate(0, vamp);
  }
  leather(ctx, texture, `M-15 14 Q-13 -8 0 -7 Q13 -8 ${edge} 14 Q1 21 -15 14Z`, view);
  welt(ctx, texture, `M-16 13 Q0 18 ${edge} 13 L${edge} 18 Q0 24 -16 18Z`);
  draw(ctx, "M-12 15 Q-4 18 3 17.5 M7 17 L12 16", null, rub, .55);
  if (back) {
    draw(ctx, "M0 0 L.4 14 M-13 8 Q0 4 14 8", null, seam, .7);
    draw(ctx, "M-10 8 Q-7 7 -3 7 M1 7 V11", null, rub, .5);
  } else {
    draw(ctx, "M-14 9 Q0 5 15 9 M-6 0 Q0 1 6 5 M6 0 Q1 1 -6 5", null, seam, 1);
    draw(ctx, "M-9 12 l1.8 -.7 M4 10 l1.4 -.4", null, rub, .55);
    draw(ctx, "M-5 1 L-2 2 M5 1 L-4 5 M-7 10 Q-3 9 0 9", null, rub, .65);
  }
}

// Rotate each trouser panel along its own bone. The outline follows the
// projected endpoints. The grain is always painted at the same density.
function panel(ctx, texture, from, to, calf, far) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const n = Math.hypot(dx, dy);
  if (n < 1) return;
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(-dx, dy));
  // In depth views the projected calf can fold almost out of sight.
  const outline = calf && n < 48 ?
    `M-18 0 Q0 -12 18 0 L16 ${n} Q0 ${n+4} -16 ${n}Z` : calf ?
    `M-18 2 Q-9 6 2 8 Q15 6 18 0 L18 8 L17 13 Q20 21 17 30 L18 ${n*.53} L15 ${n-21} L17 ${n-16} L15 ${n-13}
     L17 ${n-9} L15 ${n-7} L16 ${n-1} Q0 ${n+4} -16 ${n} L-15 ${n-7}
     L-18 ${n-10} L-16 ${n-15} L-18 ${n-22} Q-20 ${n*.45} -19 25 L-17 18 L-19 13 L-18 8Z` :
    `M-24 -6 H24 Q26 ${n*.5} 19 ${n-10} L20 ${n-6} L18 ${n+1}
     Q17 ${n+17} 0 ${n+17} Q-19 ${n+17} -19 ${n} L-18 ${n-8} Q-23 ${n*.5} -24 -6Z`;
  const shape = draw(ctx, outline, "#866148");
  ctx.clip(shape);
  // Reuse the original trouser washes without pulling the fabric across
  // the joint. The calf overlaps the thigh at the crease behind the knee.
  if (calf) {
    ctx.drawImage(texture, 275, 1087, 109, 145, -22, -16, 44, 73);
    ctx.drawImage(texture, 271, 1285, 117, 155, -21, n-51, 42, 51);
  } else {
    ctx.drawImage(texture, 275, 1070, 109, 162, -25, -16, 50, 145);
    // Shade the fold under the coat and let the light return at the knee.
    ctx.fillStyle = wash(ctx, 0, 0, 0, n, ["#2c170eb0", "#35170844", "#35170800"]);
    ctx.fillRect(-26, -6, 52, n + 23);
  }
  ctx.fillStyle = wash(ctx, -21, 0, 21, 0, ["#2b191197", "#633d2c62", "#914f334a", "#69452c4f", "#2d1c1694"]);
  ctx.fillRect(-27, -20, 54, n + 42);
  draw(ctx, `M-10 9 Q-12 ${n*.5} -10 ${n}`, null, "#34201156");
  draw(ctx, `M-9 9 Q-11 ${n*.5} -9 ${n}`, null, "#ffd79352");
  if (calf) {
    draw(ctx, "M-20 5 L2 10 L-12 9 L-3 16 L-20 9 M19 -1 L9 5 L20 3", "#3a1f1660");
    draw(ctx, "M-17 4 L4 10 M-16 11 L-3 16 M10 5 L17 3", null, "#e7be8d69");
    ctx.translate(0, n);
    draw(ctx, "M-19 -15 Q-4 -8 17 -17 L3 -9 L17 -7 L-17 -6 L-11 -10Z", "#40241472");
    draw(ctx, "M-17 -16 Q-4 -9 13 -16 M-16 -7 L-3 -8", null, "#f1c18894");
    draw(ctx, "M-16 -6 Q0 -4 15 -7 M-16 -1 Q-3 3 16 -2", null, "#261913bc", 1.4);
    draw(ctx, "M-16 -5 Q-1 -3 15 -6", null, "#efc4908c");
    ctx.translate(0, -n);
  }
  if (far) {
    ctx.fillStyle = "#311c1859";
    ctx.fillRect(-26, -20, 52, n + 42);
  }
  ctx.restore();
}

// Draw the cuff last so that it covers the opening of the shoe.
export function dressedLeg(ctx, texture, leg, far) {
  const { hip, knee, foot, view, side, size = 1, pitch = 0, sole = 0, vamp = 0 } = leg;
  ctx.save();
  ctx.translate(foot.x, foot.y);
  ctx.scale(side * size, size);
  ctx.rotate(pitch);
  oxford(ctx, texture, view, sole, vamp);
  ctx.restore();
  panel(ctx, texture, hip, knee, false, far);
  panel(ctx, texture, knee, foot, true, far);
}
