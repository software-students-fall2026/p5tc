---
name: art-style-library
description: "Resolve, apply, and author reusable visual art styles when the user explicitly selects a style or asks to create one."
---

# Art Style Library

Use this global skill only when the user explicitly invokes `$art-style-library` or explicitly asks to create, update, list, or apply a style from this library. It is the authoritative source for reusable visual-language rules; it does not define asset functionality, dimensions, file delivery, or project-specific worldbuilding.

## Resolve a style

Match the user's chosen name or natural-language alias to one entry below. Read only that style's reference before composing a prompt or generating an asset.

| Canonical style ID | Accepted names and aliases | Read |
| --- | --- | --- |
| `lowpoly` | Lowpoly, Low Poly, low-poly paper-cut, 纸片低多边形 | [Lowpoly](references/styles/lowpoly.md) |
| `gibiliart` | GibiliArt, Gibili, Ghibli, 吉卜力水彩, watercolor storybook | [GibiliArt](references/styles/gibiliart.md) |
| `cyberpunk` | Cyberpunk, cyberpunk genre, cyberpunk city, 商业饱和赛博朋克 | [Cyberpunk](references/styles/cyberpunk.md) |
| `lightsteampunk` | Light Steampunk, light steampunk, light fantasy steampunk, 水彩轻蒸汽朋克 | [Light Steampunk](references/styles/lightsteampunk.md) |
| `cozy-village` | Cozy Village, cozy village, cozy life-sim, cozy village life, 温馨村庄, 治愈小镇 | [Cozy Village](references/styles/cozy-village.md) |
| `endfield` | Endfield, endfield, industrial field archive, 工业档案科幻, 近未来调查终端 | [Endfield](references/styles/endfield.md) |
| `waterpaint` | Waterpaint, editorial watercolor, 画册水彩 | [Waterpaint](references/styles/waterpaint.md) |
| `drybrush-gouache` | Drybrush Gouache, dry-brush watercolor, 干刷水彩, 干刷水粉, 大色块水彩, 水粉手绘 | [Drybrush Gouache](references/styles/drybrush-gouache.md) |
| `pencil-riso` | Pencil Riso, pencil risograph, 铅笔Riso, 铅笔 Riso, 线稿套色, 手绘孔版印刷 | [Pencil Riso](references/styles/pencil-riso.md) |

If the user has not selected a style, ask them to choose one or supply a new-style brief. Do not silently mix styles. When the user explicitly requests a blend, identify a primary style and a limited secondary influence before proceeding.

## Apply a style

1. Read the selected style profile.
2. Preserve the subject, composition, technical specification, and functional requirements supplied by the user or project.
3. Apply the profile's core invariants. Explicit user direction may override a profile's defaults; if it conflicts with a core invariant, state that the request intentionally departs from the named style.
4. Use the profile's prompt guidance to form a concise, internally consistent direction for the relevant image or asset workflow.

The precedence order is: safety and technical constraints, project or asset functionality, the user's explicit current direction, the selected style's core invariants, then its defaults.

## Create or update a style

Read [Style authoring](references/style-authoring.md) before creating or materially revising a profile. Keep each style's visual definition in one profile under `references/styles/`; do not duplicate its rules in consuming skills.

For a new style, collect or derive the required fields, draft a profile, and mark inferred material as a default rather than a core invariant. Preserve a style's canonical ID and existing aliases unless the user asks to change them.

### Keep the user catalog current

The user browses [README.md](README.md) and [catalog.html](catalog.html). Style profiles remain the authority for visual rules; these two files are a browsing guide and a generated visual index.

Whenever adding a style, also complete its catalog entry in the same task:

1. Register it in the table above and add a short Chinese title/summary in [references/catalog.json](references/catalog.json). Do not duplicate full visual rules there.
2. Generate the new style's cake sample from the fixed [cake_original.png](assets/catalog/source/cake_original.png), using the new profile. Keep the rectangular layered pastry, one raspberry and plate recognizable. For catalog comparisons, use a portrait 3:4 illustration, similar three-quarter overhead framing and subject scale, with no text or unrelated scenery. These are catalog-only requirements, not invariants for ordinary style use.
3. Save the selected display copy as `assets/catalog/styles/<canonical-id>.png`. Keep display assets self-contained in this skill. Never make the catalog depend on a project's outputs, temporary clipboard files, or remote image URLs. Preserve production/source history through the user's assigned asset workflow when applicable.
4. For an added palette preset, save a display sample under `assets/catalog/palettes/` and record it in the selected profile's preset table. In Pencil Riso, background, ink, and reserve colors are independently overrideable; presets are conveniences, not style invariants.
5. Run `python scripts/build_catalog.py` from this skill folder. It regenerates `catalog.html` and the marked README tables and checks registry/profile/sample consistency. Inspect the page and local links. If generation is unavailable or fails, report the unfinished sample/catalog work; do not claim the new style is fully added.

When materially changing an existing style, update any affected cake sample, summary or palette example and rebuild the catalog. Do not regenerate unrelated samples. The desktop shortcut points to this folder's `catalog.html`; moving the skill folder requires recreating that shortcut, but moving a project does not affect it.

## Boundaries

- A style governs palette, rendering medium, shape language, texture, lighting, detail density, and decorative treatment.
- Asset specifications, UI geometry, output size, transparency, file names, Unity settings, and pipeline delivery belong to the task or production skill, not this library.
- Visual references communicate visual language only. Do not reproduce their subjects, compositions, text, brands, or characters unless the user separately requests them.
- A consuming skill may require this library as a dependency, but it must retain its own functional rules and output requirements.
