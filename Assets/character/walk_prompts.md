# Character B · Walk cycles

[Playable preview](walk_preview.html) · [Four-direction loop](naturalist_walk_preview_v001.gif) · [Turnaround and earlier studies](pose_prompts.md)

The comparison GIF plays the four review sheets over the existing paper background. It synchronizes their two footfalls to a 1.12-second cycle for comparison. The playable preview varies the cadence with distance and stride length.

The built-in ImageGen tool generated the watercolor drawings and their edits on 2026-12-14 using the Waterpaint profile and the supplied `waterpaint-B.png`. The original PNGs retain the `_g_` source names. S05 has a pale background and S10 has an extra feather. Only their corrected versions appear in the walk cycles.

## Frame order

Read each row from left to right, then continue on the second row. Each group below names a source sheet and its one-based frame numbers. The first and second halves of each cycle show the two opposite steps.

| Sheet | Frames | Source order |
| --- | --- | --- |
| [right](final/naturalist_walk_right_sprite_v003.png) | 10 | S01 (1, 2, 3) → S06 (1, 3) → S01 (5, 6, 7) → S11 (1, 3) |
| [left](final/naturalist_walk_left_sprite_v002.png) | 10 | S02 (1, 2, 3) → S11 (6, 7) → S02 (5, 6, 7) → S07 (5, 7) |
| [front](final/naturalist_walk_front_sprite_v003.png) | 8 | S03 (1, 2, 3) → S08 (4) → S09 (1, 2, 3, 4) |
| [back](final/naturalist_walk_back_sprite_v002.png) | 8 | S12 (1, 2, 3, 4, 5, 6, 7, 8) |

Each final sheet packs unscaled 384 × 512 cells with the body centered at x = 192 and the sole baseline at y = 494. Packing only translates the original drawings by whole pixels. The source grids have four columns with a pitch of 384 pixels, except for S09 which uses 352. The following offsets locate each anchor in the source cell, in playback order.

| Direction | Center x | Baseline y |
| --- | --- | --- |
| right | 196 | 492, 490, 490, 485, 485, 492, 491, 489, 489, 487 |
| left | 195 | 482, 481, 482, 481, 481, 482, 481, 482, 480, 480 |
| front | 213 | 491, 489, 491, 480, 484, 482, 482, 480 |
| back | 194, 162, 130, 130, 194, 162, 130, 130 | 485, 485, 485, 484, 480, 481, 481, 485 |

## Generation prompts

### S01 · naturalist_walk_right · v001

[Generated source](source/naturalist_walk_right/v001/naturalist_walk_right_sprite_g_v001.png) · Input artwork — Waterpaint B and the turnaround

```text
Draw 8 consecutive animation frames, ALL WALKING TO THE RIGHT showing B's right side. All figures in the same clean RIGHT-FACING side view in BOTH rows. Satchel on the visible near side, moving subtly at the hip. Face and gaze locked to SCREEN RIGHT, like image 1. Shorter, softer strides than image 1.
An animator's clean consecutive eight-frame WALK CYCLE for a 2D watercolor adventure. These 8 separate successive drawings read left to right along the top then left to right along the bottom. Same facing for the entire sheet. It is a calm, unhurried ordinary walk with SHORT steps and very low foot clearance. BOTH KNEES ALWAYS BELOW THE COAT HEM. No marching, no high steps, no kicks, no running, no hopping. Tread stays near the floor. One foot always carries the weight while the other rolls off its toe, passes close to the ground and plants its heel. Small arm swing IN OPPOSITION to the stepping leg, only slightly bent elbows and relaxed hands below hips. Distinct progression of foot positions and movement of arms across the frames, no repeating identical legs or rubbery limbs.
TOP ROW, four unique poses of the first half-stride as in an animator's walk cycle:
1 — CONTACT. Feet modestly apart, near foot just ahead landing on heel, far foot behind with toe grounded. The viewer-side arm swings slightly behind the hip.
2 — WEIGHT. Lead foot now flat, back heel lifts with toes still down, knees softly flexing, feet closer. Near arm returning toward seam of coat.
3 — PASSING. Ankle silhouettes overlap under body. Front leg straight under hip taking weight, rear foot passes very low beyond it, arms down.
4 — REACH. Far foot swings a short distance forward, almost touching ground. Near boot pushes back. Near hand comes forward.
BOTTOM ROW: the SECOND half-stride. Opposite arm and leg lead from the top row. 5 — Contact with far heel forward, near boot back and near arm forward. 6 — weighting on far boot, nearer heel peels off floor. 7 — passing, feet almost together below body with near boot just clear of ground. 8 — near boot swinging forward, back boot planted. Near arm swings back ready to loop to 1. Show the alternating near arm very clearly. Aim for a short, smooth rolling step, the stride never wider than the hat.
The only subject is the exact SAME little naturalist B as in the supplied artwork. The first image is the detailed character reference, the second is B's turnaround for proportions and costume placement. Match the wide ochre hat, olive band with a brass buckle and SINGLE rusty feather, ample honey chestnut curls, small dark oval eyes and rosy cheeks, moss green knee-length coat with the tiny pale botanical sprig, gold brooch and warm ochre vest, fitted brown trousers and short cognac lace-up boots. Small tan satchel with folded paper hangs at the character's anatomical RIGHT hip on a single crossbody strap. Keep pose to pose character registration very precise: same centered hips, same size silhouette and scale, same lengths, no change to expression or wardrobe. Let the lower hem and satchel sway by only a few pixels.
Match the design's hand-painted Waterpaint editorial watercolor. Broad transparent washes, warm reserved paper highlights INSIDE the silhouettes, clean large shapes with selective firm and softened edges, sparse dry brush, subtle pigment granulation, earthy muted local colors. No lineart, no gloss.
Composition: one transparent 1536×1024 landscape game sprite sheet. EXACTLY 8 full-length cutout drawings, in a strict invisible uniform 4 columns by 2 rows layout, 384×512 per cell, consistent scale, midpoints at 12.5%, 37.5%, 62.5%, 87.5% across. Match height around 454px in each cell, clear even gutters on all sides. Tops of hats and soles completely in frame. The same imaginary flat ground line for the four figures in each row. Isolated figures on real transparent empty pixels. No cast shadows, scene, floor, aura, glow, gradient, backdrop, spot, vignette, stickers, dividers, grid lines, writing, frame numbering, motion marks, symbols, UI, or text of any kind.
```

### S02 · naturalist_walk_left · v001

[Generated source](source/naturalist_walk_left/v001/naturalist_walk_left_sprite_g_v001.png) · Input artwork — Waterpaint B, the turnaround and S01

```text
Draw 8 consecutive animation frames of B, ALL WALKING TO THE LEFT showing the other side of B, the LEFT profile. All figures including both rows face screen LEFT like the seventh figure of image 2. B's left arm should be on the near side. The satchel on B's far side is mostly concealed; show the diagonal brown strap and just a glimpse of the bag behind the coat at the rear, NEVER mirror the satchel onto the foreground side. Looking to screen LEFT in every frame. Image 3 is B walking to screen right in the same scale and medium; in your new drawing keep that character's size and scale precisely but facing the OPPOSITE DIRECTION. In columns three and four make sure that the lifted foot passes the planted boot before the next heel strike. Column 4 is a narrow, low reaching stride, make it SHORTER than column 1.
An animator's clean consecutive eight-frame WALK CYCLE for a 2D watercolor adventure. These 8 separate successive drawings read left to right along the top then left to right along the bottom. Same facing for the entire sheet. It is a calm, unhurried ordinary walk with SHORT steps and very low foot clearance. BOTH KNEES ALWAYS BELOW THE COAT HEM. No marching, no high steps, no kicks, no running, no hopping. Tread stays near the floor. One foot always carries the weight while the other rolls off its toe, passes close to the ground and plants its heel. Small arm swing IN OPPOSITION to the stepping leg, only slightly bent elbows and relaxed hands below hips. Distinct progression of foot positions and movement of arms across the frames, no repeating identical legs or rubbery limbs.
TOP ROW, four unique poses of the first half-stride as in an animator's walk cycle:
1 — CONTACT. Feet modestly apart, near foot just ahead landing on heel, far foot behind with toe grounded. The viewer-side arm swings slightly behind the hip.
2 — WEIGHT. Lead foot now flat, back heel lifts with toes still down, knees softly flexing, feet closer. Near arm returning toward seam of coat.
3 — PASSING. Ankle silhouettes overlap under body. Front leg straight under hip taking weight, rear foot passes very low beyond it, arms down.
4 — REACH. Far foot swings a short distance forward, almost touching ground. Near boot pushes back. Near hand comes forward.
BOTTOM ROW: the SECOND half-stride. Opposite arm and leg lead from the top row. 5 — Contact with far heel forward, near boot back and near arm forward. 6 — weighting on far boot, nearer heel peels off floor. 7 — passing, feet almost together below body with near boot just clear of ground. 8 — near boot swinging forward, back boot planted. Near arm swings back ready to loop to 1. Show the alternating near arm very clearly. Aim for a short, smooth rolling step, the stride never wider than the hat.
The only subject is the exact SAME little naturalist B as in the supplied artwork. The first image is the detailed character reference, the second is B's turnaround for proportions and costume placement. Match the wide ochre hat, olive band with a brass buckle and SINGLE rusty feather, ample honey chestnut curls, small dark oval eyes and rosy cheeks, moss green knee-length coat with the tiny pale botanical sprig, gold brooch and warm ochre vest, fitted brown trousers and short cognac lace-up boots. Small tan satchel with folded paper hangs at the character's anatomical RIGHT hip on a single crossbody strap. Keep pose to pose character registration very precise: same centered hips, same size silhouette and scale, same lengths, no change to expression or wardrobe. Let the lower hem and satchel sway by only a few pixels.
Match the design's hand-painted Waterpaint editorial watercolor. Broad transparent washes, warm reserved paper highlights INSIDE the silhouettes, clean large shapes with selective firm and softened edges, sparse dry brush, subtle pigment granulation, earthy muted local colors. No lineart, no gloss.
Composition: one transparent 1536×1024 landscape game sprite sheet. EXACTLY 8 full-length cutout drawings, in a strict invisible uniform 4 columns by 2 rows layout, 384×512 per cell, consistent scale, midpoints at 12.5%, 37.5%, 62.5%, 87.5% across. Match height around 454px in each cell, clear even gutters on all sides. Tops of hats and soles completely in frame. The same imaginary flat ground line for the four figures in each row. Isolated figures on real transparent empty pixels. No cast shadows, scene, floor, aura, glow, gradient, backdrop, spot, vignette, stickers, dividers, grid lines, writing, frame numbering, motion marks, symbols, UI, or text of any kind.
```

### S03 · naturalist_walk_front · v001

[Generated source](source/naturalist_walk_front/v001/naturalist_walk_front_sprite_g_v001.png) · Input artwork — Waterpaint B and the turnaround

```text
Produce exactly eight consecutive hand drawn animation cels, all walking TOWARDS us directly. Locked straight front view, both eyes, straight to camera, the exact first figure of image 2. Constant frontal head position and hat, equal shoulders, satchel always on viewer left, feather always viewer left. The leg order MUST alternate by row. Natural light short steps like a quiet museum visitor. Swing comes from heel, toe and ankle; low clearance, boots do not rise more than a quarter of a boot height, NO high-knee march. Looking at them directly from the front, keep toes facing viewer.
TOP ROW, first half: screen-LEFT BOOT IN FRONT and screen-RIGHT HAND forward, then pass. 1. Viewer-left heel planted in front, toe barely tipped, rear boot on toe. 2. Lower left toe and lift right heel, small torso dip, arms swing softly. 3. Passing: viewer-left boot flat, viewer-right ankle just off floor, toes down, hands almost even. 4. Rising: viewer-right boot passing viewer-left low and close, hands changing swing.
BOTTOM ROW, second half: OPPOSITE ACTION, screen-RIGHT BOOT IN FRONT and screen-LEFT HAND forward, then pass. 5. Front heel on right touches down in front, right arm back, left arm ahead. 6. Right shoe planted, left heel lifting, little coat flare. 7. Passing, left ankle close to ground, arms even. 8. Left foot gently forward, reach toward viewer, ready to loop. Opposite pairs vertically, do NOT mirror the coat/hat/satchel. Vary the positions of hands and hem very slightly. No huge sole facing viewer. Maintain straight leg proportions and warm friendly face.
An animator's clean consecutive eight-frame WALK CYCLE for a 2D watercolor adventure. These 8 separate successive drawings read left to right along the top then left to right along the bottom. Same facing for the entire sheet. It is a calm, unhurried ordinary walk with SHORT steps and very low foot clearance. BOTH KNEES ALWAYS BELOW THE COAT HEM. No marching, no high steps, no kicks, no running, no hopping. Tread stays near the floor. One foot always carries the weight while the other rolls off its toe, passes close to the ground and plants its heel. Small arm swing IN OPPOSITION to the stepping leg, only slightly bent elbows and relaxed hands below hips. Distinct progression of foot positions and movement of arms across the frames, no repeating identical legs or rubbery limbs.
The only subject is the exact SAME little naturalist B as in the supplied artwork. The first image is the detailed character reference, the second is B's turnaround for proportions and costume placement. Match the wide ochre hat, olive band with a brass buckle and SINGLE rusty feather, ample honey chestnut curls, small dark oval eyes and rosy cheeks, moss green knee-length coat with the tiny pale botanical sprig, gold brooch and warm ochre vest, fitted brown trousers and short cognac lace-up boots. Small tan satchel with folded paper hangs at the character's anatomical RIGHT hip on a single crossbody strap. Keep pose to pose character registration very precise: same centered hips, same size silhouette and scale, same lengths, no change to expression or wardrobe. Let the lower hem and satchel sway by only a few pixels.
Match the design's hand-painted Waterpaint editorial watercolor. Broad transparent washes, warm reserved paper highlights INSIDE the silhouettes, clean large shapes with selective firm and softened edges, sparse dry brush, subtle pigment granulation, earthy muted local colors. No lineart, no gloss.
Composition: one transparent 1536×1024 landscape game sprite sheet. EXACTLY 8 full-length cutout drawings, in a strict invisible uniform 4 columns by 2 rows layout, 384×512 per cell, consistent scale, midpoints at 12.5%, 37.5%, 62.5%, 87.5% across. Match height around 454px in each cell, clear even gutters on all sides. Tops of hats and soles completely in frame. The same imaginary flat ground line for the four figures in each row. Isolated figures on real transparent empty pixels. No cast shadows, scene, floor, aura, glow, gradient, backdrop, spot, vignette, stickers, dividers, grid lines, writing, frame numbering, motion marks, symbols, UI, or text of any kind.
```

### S04 · naturalist_walk_back · v001

[Generated source](source/naturalist_walk_back/v001/naturalist_walk_back_sprite_g_v001.png) · Input artwork — Waterpaint B and the turnaround

```text
Produce exactly eight consecutive hand drawn animation cels for character B walking directly AWAY from us, facing the wall in the distance. Eight full back views. Never any faces, no cheeks, only backs. Locked straight REAR view like the fifth figure of image 2. Constant centered hat with the feather at viewer's RIGHT, back view of chestnut curls, diagonal strap across moss coat back, satchel and folded paper always on viewer's RIGHT HIP. Subtle swaying of coat as the weight shifts, tiny shifts of the satchel. Natural short steps. Let heel action carry movement.
Top row shows the first step: screen LEFT boot peels off, passes, settles down. From our view: 1. screen-left heel slightly lifted and boot tipped, showing a little sole, other shoe flat ahead. 2. left boot higher with some tread visible, right boot straight planted. 3. left ankle passes right, closer together, left toes down and nearly touching ground, arms near vertical. 4. left foot reaches ahead, right heel just rises, arms switching.
Bottom row SECOND STEP WITH OPPOSITE LEG, clearly change which boot is raised. From our view: 5. screen RIGHT heel peeling off with some sole visible, LEFT boot flat ahead. 6. RIGHT boot higher and some tread visible to us. LEFT shoe flat and planted. 7. RIGHT ankle passing left foot, arms vertically even at sides, feet nearly together. 8. RIGHT foot steps ahead. Satchel still on the RIGHT, do not flip character. Swing the arm on the same side as the lifted rear heel toward the front of the body, opposite hand swings back visible alongside the coat. No high feet, boot never as high as the hem.
An animator's clean consecutive eight-frame WALK CYCLE for a 2D watercolor adventure. These 8 separate successive drawings read left to right along the top then left to right along the bottom. Same facing for the entire sheet. It is a calm, unhurried ordinary walk with SHORT steps and very low foot clearance. BOTH KNEES ALWAYS BELOW THE COAT HEM. No marching, no high steps, no kicks, no running, no hopping. Tread stays near the floor. One foot always carries the weight while the other rolls off its toe, passes close to the ground and plants its heel. Small arm swing IN OPPOSITION to the stepping leg, only slightly bent elbows and relaxed hands below hips. Distinct progression of foot positions and movement of arms across the frames, no repeating identical legs or rubbery limbs.
The only subject is the exact SAME little naturalist B as in the supplied artwork. The first image is the detailed character reference, the second is B's turnaround for proportions and costume placement. Match the wide ochre hat, olive band with a brass buckle and SINGLE rusty feather, ample honey chestnut curls, small dark oval eyes and rosy cheeks, moss green knee-length coat with the tiny pale botanical sprig, gold brooch and warm ochre vest, fitted brown trousers and short cognac lace-up boots. Small tan satchel with folded paper hangs at the character's anatomical RIGHT hip on a single crossbody strap. Keep pose to pose character registration very precise: same centered hips, same size silhouette and scale, same lengths, no change to expression or wardrobe. Let the lower hem and satchel sway by only a few pixels.
Match the design's hand-painted Waterpaint editorial watercolor. Broad transparent washes, warm reserved paper highlights INSIDE the silhouettes, clean large shapes with selective firm and softened edges, sparse dry brush, subtle pigment granulation, earthy muted local colors. No lineart, no gloss.
Composition: one transparent 1536×1024 landscape game sprite sheet. EXACTLY 8 full-length cutout drawings, in a strict invisible uniform 4 columns by 2 rows layout, 384×512 per cell, consistent scale, midpoints at 12.5%, 37.5%, 62.5%, 87.5% across. Match height around 454px in each cell, clear even gutters on all sides. Tops of hats and soles completely in frame. The same imaginary flat ground line for the four figures in each row. Isolated figures on real transparent empty pixels. No cast shadows, scene, floor, aura, glow, gradient, backdrop, spot, vignette, stickers, dividers, grid lines, writing, frame numbering, motion marks, symbols, UI, or text of any kind.
```

### S05 · naturalist_walk_right · v002

[Generated source](source/naturalist_walk_right/v002/naturalist_walk_right_sprite_g_v002.png) · Input artwork — S01

```text
Edit the supplied R-facing eight-pose walk sprite sheet to produce new IN-BETWEEN frames. Lock every face, hat, costume, hand-painted technique, pose height, torso size, feet ground line and cell location to the reference. All faces looking screen RIGHT. In every cell the feet should now be CLOSE to each other, mid step: fill the gap between the feet overlapping in column 3 and the heels wide apart in column 4 of the reference. New small-step action. Keep the camera and framing unchanged.
Critical change from reference for BOTH rows: the BACK (screen LEFT) boot is now FLAT SOLE FULLY ON THE FLOOR slightly behind the centerline of the body, bearing the weight, and the FRONT (screen RIGHT) boot is gently swinging forwards just off the floor, its toe now pointing right. Ankles much closer than before, knees below coat. No stretched body, no leaping, no lifted heels behind the body, no knee up. With each drawing move the boot a tiny bit farther right.
First column ankles nearly overlap with rightmost foot passing. Second column a quarter boot-length between ankles, front knee gently flexed. Third column a half boot-length of space between ankles, heel 4px above the floor. Fourth column ankles one boot-length apart, incoming heel about to land, toe slightly up.
TOP ROW: near arm is in front (screen right) and near boot planted behind; satchel visible at hip. BOTTOM ROW: near arm is BEHIND (screen left) and near boot stepping forward; satchel at hip. Gently vary the swing of the near sleeve and coat tails. Very subtle natural motion.
Use the same muted Waterpaint editorial washes, grain and light. Frame registration must stay as in the input: transparent 1536 x 1024 landscape PNG, 4 by 2 invisible equal grid, all 8 full drawings separate with hats and soles completely in view, feather and satchel on the visible side. True transparent alpha between characters. No background tone, ground, shadows, letters, captions, numbering, or other graphics.
```

### S06 · naturalist_walk_right · v003

[Generated source](source/naturalist_walk_right/v003/naturalist_walk_right_sprite_g_v003.png) · Input artwork — S05

```text
Strict background extraction. Convert the pale white background of this sprite sheet to entirely EMPTY true transparent alpha zero. Precise watercolor cutouts, transparency everywhere outside the figures including the gaps between boots and arms. Remove the white fog and ground. No white matte or outline, no drop shadows or color glow. Keep all eight complete right-facing naturalist drawings intact in their identical positions. Keep scale, face, wardrobe, legs, footwear and spacing EXACTLY. One subtle correction to just the lower row: let their near hand swing back to the viewer's left and behind the satchel as they bring the near foot forward in the first three cells of the lower row. Keep existing upright posture and low steps. Original Waterpaint editorial watercolor transparent washes, subtle granulation with reserved light inside figures. No lettering, lines or UI. 1536 by 1024 transparent PNG.
```

### S07 · naturalist_walk_left · v002

[Generated source](source/naturalist_walk_left/v002/naturalist_walk_left_sprite_g_v002.png) · Input artwork — S02

```text
Edit this LEFTWARD sheet into eight NEW mid-step BETWEEN drawings of the SAME character B still walking towards screen LEFT. Keep the faces, size, lighting, costume, and placement precisely as in input. All eight drawings facing LEFT, single dark eye, visible brown strap over green coat, satchel hidden on other side. The purpose is to soften the transition from an overlapping stance to a wide stride. Highest priority: only small steps in these 8 poses. In each pose the boot to viewer RIGHT is FLAT ON GROUND directly under the body or slightly behind, while the boot to viewer LEFT moves gently forward almost grazing ground, toe pointing LEFT. Keep the feet below the hem and arms loose, avoid lifted knees, never running, both arms and both boots visible.
Top row: viewer-side hand swings forward (toward screen LEFT) in all four poses, from near vertical to diagonally forward.
Lower row: viewer-side hand swings BACK toward screen RIGHT in all four poses, from relaxed to a moderate backswing. The other hand should be forward to LEFT. Exactly two arms and two legs.
Both rows same foot progression as follows: column one shows ankles briefly touching in passing, column two a small stride with ankles half a boot length apart, left boot only an inch above ground, column three slightly longer stride and toe barely lifted, column four almost in contact (one boot length between ankles, heel about to touch on the left). Avoid stretched legs; relaxed, grounded everyday walking.
Preserve muted Waterpaint editorial washes, fine grain, reserved light. Transparent PNG 1536×1024, 4x2 isolated cutouts, same feather, hat, stance height, boot baseline and character center as the input. Keep transparent empty gutters between drawings, no backdrop, no shadows, absolutely no background color, no labels or UI.
```

### S08 · naturalist_walk_front · v002

[Generated source](source/naturalist_walk_front/v002/naturalist_walk_front_sprite_g_v002.png) · Input artwork — S03

```text
Edit the transparent eight-cell B character sheet with only the opposite foot and hand lead. ALL eight remain FRONT facing. Preserve exactly the same expressions, hats, hip and ankle height, silhouette, scale, registration, feather and satchel on VIEWER LEFT at all times, Waterpaint editorial watercolor brushwork. Do NOT swap over the costume.
The BOOT ON THE RIGHT SIDE OF THE IMAGE must now be DOWN flat on floor bearing weight, the LEG ON THE LEFT SIDE OF IMAGE must now be a little BEHIND. The ARM ON THE LEFT SIDE OF THE IMAGE swings FORWARD, gently in front of the satchel. The arm on the right side of image drifts BACK so the right hand is small and just peeking out from behind the coat. This is the opposite arm action from the reference. Draw changing leg action just below the hem; retain length of legs, knees should stay very low. STRAIGHT TOWARD US. Each row 4 steps of this same exact right-foot-bearing part of a calm walk.
Column 1: viewer's RIGHT heel forward, LEFT arm forward with softly closed hand above the bag buckle. Column 2: right foot flat, left foot trailing, heel up, knee nearly straight, toe down. Column 3: Right boot planted, LEFT foot in midpass hanging about one inch above floor beside it. Column 4: left foot comes level with right boot, heels side by side, hands at sides. Vary stride delicately. Same warm face, round hat, olive coat and golden buttons throughout. Do not draw the left boot in front of right.
Cutouts transparent alpha with generous gutters as input. No text or graphics, no ground or shadows or brown background. Keep original 4 columns, 2 rows, 1536x1024.
```

### S09 · naturalist_walk_front · v003

[Generated source](source/naturalist_walk_front/v003/naturalist_walk_front_sprite_g_v003.png) · Input artwork — S08

```text
Correct leg position ONLY in columns two and three of the 4 column by 2 row sprite sheet. In every middle character the wrong boot is forward: swap both legs. MIRROR ONLY THE TROUSERS AND SHOES in the middle two columns below the coat, so that instead of the boot on the viewer's right up and the boot on the viewer's left down, it is reversed. The boot on the SAME SIDE AS THE SATCHEL must be lifted, the boot on the side AWAY FROM THE SATCHEL supporting the weight, down flat. In the 2nd column the lifted boot is just behind the body, in the 3rd the lifted boot is passing the standing ankle. Keep both below the coat, a small low-clearance stride, legs straight under center of mass. Move the characters' near hands in these middle two columns gently toward rest beside their jackets. No other changes. All 8 cutouts same scale and facing us directly, exact same watercolor artwork, tiny glints in ochre buttons and textured Waterpaint washes. Maintain alpha transparent background only, no shadows of any kind, no colored haze, no boxes, no writing or lettering.
```

### S10 · naturalist_walk_pass · v001

[Generated source](source/naturalist_walk_pass/v001/naturalist_walk_pass_sprite_g_v001.png) · Input artwork — S01 and S02

```text
Two rows of four small-step animation poses of the same naturalist, all isolated full-body cutouts. Image 1 is the exact right-facing design; image 2 is the exact left-facing design. Produce matching low mid-stride passing drawings: a deliberate NEW leg position. Top row all FOUR figures face screen RIGHT, one visible brown eye, satchel on the near side. Lower row all FOUR figures face screen LEFT, at the same scale, satchel on far side like image 2. Both hands must be present and swinging IN OPPOSITE directions on each figure. Near leg swings gently forward and near arm swings back, opposite far arm forward. No high knees, both boots very very close to ground.
TOP row: B faces to the RIGHT in each frame, right-facing near arm hanging over the bag then gently swinging backward toward screen LEFT behind bag. Back (left on screen) foot flat sturdy on the floor bearing weight, front (right on screen) boot swings slightly forward above floor. Cell 1 boot toes almost side by side. Cell 2 one toe just ahead. Cell 3 front foot about 1/2 boot length forward. Cell 4 reaches 1 boot length forward with toe tipping up. Keep knees close under coat. Show the near hand BEHIND the bag at the end of this swing.
BOTTOM row: B faces LEFT in each cell, near arm hanging down at first, then that hand swings forward to LEFT. Do not mirror the bag, which is now hidden behind B in this left-facing row. Far hand is behind the body to the right. RIGHT side rear boot planted flat and LEFT side front boot moving gradually forward. First cell ankles overlapping under hips. Second cell short reach. Third cell ankles half a boot length apart. Fourth cell ankles one boot length apart. Retain same eye placement, scale, ear, clothing and proportions.
Exact same Waterpaint editorial soft transparent watercolor washes, granulated edges and reserved lights in hat, coat and boots. Same pose registration in 4 equal columns by 2 equal rows, 1536×1024 PNG, baseline 95% of each row. Transparent empty canvas, feather and toes never cropped, no floor shadows, no background or haze, no letters or added objects.
```

### S11 · naturalist_walk_pass · v002

[Generated source](source/naturalist_walk_pass/v002/naturalist_walk_pass_sprite_g_v002.png) · Input artwork — S10 and S02

```text
Edit image 1. Correct only the left-facing figures in the lower row: they should each have ONE feather, like image 2, not two. Remove the mistaken orange plume sticking out over the left/front of the hat brim above their noses, leave that edge of the hat clean ochre. Keep ONLY the feather pointing to the viewer's right behind the head. Image 2 is the correct LEFT facing design and placement of the single feather above the back of the hat, match it exactly. Keep the existing animated steps, hands, face, tilt of the body, height and pose registration and exact boot positions from image 1, preserve the four RIGHT facing figures above untouched. Maintain the 4×2 landscape evenly spaced sheet. Match original Waterpaint watercolor and fine translucent brush marks, preserve the clear alpha background, no opaque white backdrop, no cast shadows or glow, no text.
```

### S12 · naturalist_walk_back · v002

[Generated source](source/naturalist_walk_back/v002/naturalist_walk_back_sprite_g_v002.png) · Input artwork — S04 and the turnaround

```text
Edit this sheet of eight B figures facing AWAY. Keep the original exact height, 4 by 2 spacing, hat, curls, gently moving hem and brown satchel at the viewer's right hip. Keep the original character and Waterpaint editorial watercolor with subtle pigment granulation. Correct the arm swing in the first half of the stride, so the two arms alternate naturally. For the FIRST THREE drawings on the top row where viewer-left leg is back, swing the arm on the viewer's LEFT side FORWARD away from the camera (the left hand disappears ahead of the body, just a bent sleeve showing); swing the arm on the viewer's RIGHT side BACK towards the camera, its hand quite visible over the satchel. The left foot is in the air, on the opposite side of the visible right hand. First left heel gently lifts a little, then a little more in the second, passes foot in third and plants in fourth. A relaxed quiet small walk, toes barely clear of the floor. Both boots always well below the hem. Bring the arms to rest on fourth pose. Bottom row leave the right boot lifting and left arm swinging back as in original.
Remove the tiny cream leaf motif from the BACK of the coat, just as in image 2 (rear view lower left). The second reference is for the design of B's coat from behind only. No front-facing or side views. Keep all 8 facing directly AWAY. True transparent empty background, no ground, no background paint, no cast shadow, no lettering. 1536x1024 PNG.
```
