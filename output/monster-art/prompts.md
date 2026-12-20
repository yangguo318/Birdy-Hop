# 五关怪物原画

使用内置 imagegen 生成透明 PNG，参数为 `transparent_background: true`。[原画](monsters-source.png) 为 1024 × 1536，每行一种怪物，左右两列为同一角色的两个姿势。运行 `npm run art:monsters` 可从原画重新生成[游戏图集](../../assets/hazards/monsters.png)。

## 生成提示词

```text
Use case: stylized-concept
Asset type: a single finished production 2D mobile arcade enemy animation sprite sheet PNG, portrait 2:3 ratio with real transparent background. Exactly TEN isolated painted sprites in a strict invisible grid of TWO columns and FIVE rows. Equal height rows. Each row is a pair of poses of the SAME creature. All ten are floating, facing toward the LEFT in a lively slightly three-quarter view. Keep the main head/body center fixed at 25% and 75% canvas width and 10%, 30%, 50%, 70%, 90% height. Give each its own clear space with ample transparent gutters on all sides. Entire wing tips and horns visible, separate from other sprites.
Art direction: original premium hand-inked arcade character art, whimsical mischievous rival critters, impish and adorable but unmistakably enemies. Very bold expressive facial acting and beautifully designed different silhouettes. Playful exaggeration, really big luminous eyes and high-contrast brows, chunky graphic shapes, thick smooth nearly black navy-plum outer contours, clean comic cel shading with a single deep shadow tone, vivid candy colors, crisp highlights and soft reflected light. Strong clear readability at tiny icon scale. The compact head/body is most of the creature, short appendages, no separate torso. Five distinct animal anatomies, not generic circles with the same face. Each row has a distinct palette.
Row 1 top: violet fluffy vampire bat with huge triangular pink inner ears, compact purple scalloped wings with fuchsia membranes, cream ruff and tiny white fangs, golden sly eyes. Left frame wings high, right frame wings swept down.
Row 2: electric mint green single-eyed alien little space squid with a HUGE yellow and black cyclops eye and a tiny crooked mischievous smile, purple underside with 3 short curled tentacles, two short glowing coral tipped antennae. Left frame tentacles curled up, right frame dangling.
Row 3: tangerine gold spiny pufferfish looking LEFT, cream cheeks, bold coral red fins, small sharp chunky spikes, protruding puckered mouth, indignant expression, a large tail fin on the RIGHT. Left frame fins up, right frame fins down.
Row 4: ember red miniature lava imp with a swept-back yellow-orange flame crest, small dark obsidian horns, charcoal face mask with furious yellow eyes, sharp toothy grin, two little floating clenched dark rock fists at its sides. Left frame fists raised, right frame lowered and flame flicked.
Row 5 bottom: snowy white fluffy baby mountain yeti with a shaggy cheek silhouette, deep blue face, icy cyan chunky curled ram horns and a little pair of pointed tusks peeking out, fierce blue eyebrows, little blue paws. Left frame paws up, right frame paws down.
Constraints: exact matching face, body size, markings and colors between the two poses per row. Chunky silhouettes, nothing wispy. No extra characters, no scenery, no detached effects, no particles, no floor, no drop shadows, no glow outside outlines, no white sticker border, no words, no text, no checkerboard, no grid lines, no frames or badges. Alpha transparency everywhere between sprites.
```
