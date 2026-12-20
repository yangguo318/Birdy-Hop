# 五关场景原画

原画均使用内置 imagegen 生成。运行 `npm run art:landscapes` 会输出[五张竖版背景、云层图集和滚动景物图集](../../assets/landscapes/)。云端草原使用第二次生成的 [cloud-tower.png](cloud-tower.png)，风车叶片由游戏单独绘制和旋转。

## [parallax.png](parallax.png)

透明原画分五行两列，每行对应一关。在[游戏图集](../../assets/landscapes/parallax.png)中，每块景物占 272 × 112 像素。图片按实际飞行距离滚动。

```text
Use case: stylized-concept.
Asset type: a single SQUARE transparent game art SPRITE SHEET. Exactly TEN isolated environment cutouts in TWO columns and FIVE rows. Invisible grid of ten equal cells, precise centers at x=25% and 75%, y=10%,30%,50%,70%,90%. Give each sprite transparent margins on ALL sides so the shapes never touch. Each motif a horizontal landscape cluster roughly 2.5 to 3 times wider than tall. Fill most of the width of each cell. The shapes taper naturally at left and right, everything connected to a base. All ten must fit including the bottom row.
Art direction: polished colorful hand-painted 2D side-scrolling arcade game scenery for a whimsical flying game. Crisp graphic silhouettes, beautifully sculpted forms with luminous colored rim lights and atmospheric depth. Chunky stylized graphic color planes, painterly cel shading like a feature animation background, no cartoon outlines. Each cluster designed for great readability when small. These landscape cutouts will scroll in parallax near the bottom of a screen. From the front like a landscape, NOT isometric. The two sprites in each row have different silhouettes and sizes of features.
Row 1 (top): TWO small floating grassy sky islands, dark cool blue-violet tapered faceted rock bottoms, lush vivid spring green turf, warm sunlit round trees and bushes, a few pink flowers. One long low island with two windswept trees, the other with a cluster of tall pointy conifers and a tiny ivory cottage with a red roof. No mountains behind them, no clouds, no waterfall.
Row 2: TWO outcrops of jagged alien moon rocks. Dark indigo and deep navy rugged meteor boulder silhouettes, irregular groups of angular rocks with brilliant thin turquoise blue light along upper edges and subtle violet reflections. One has a natural rocky bridge, the other has a tall cluster of purple crystals on dark rocks. No stars, no planets.
Row 3: TWO tropical coral reefs. A rocky dark teal seabed base with big scarlet and coral-pink branching fan corals, glowing aqua and indigo plants, tube sponges. On the right cluster, tall curling turquoise seaweed leaves and lilac coral. No bubbles or fish.
Row 4: TWO dramatic volcanic outcrops, jagged obsidian basalt spires in deep purple with glowing orange and gold rim light from behind and bright thin molten lava cracks, different profiles, one taller on its left, other taller on its right. No smoke or sky.
Row 5 (bottom): TWO snowy banks in luminous arctic moonlight with groups of deep blue snow-laden evergreen trees and large light blue icy crystals jutting out of the ground. One mostly snowy pine forest silhouette, the other mostly turquoise ice crystals and a small pine. Cool periwinkle shadows, cyan glints.
Important: ONLY the ten separated painted cutouts. Transparent alpha everywhere outside the opaque shapes. No gradients fading out the shapes. No framing, no border, no background, no canvas texture, no separated particles, no ground shadows, no white outline, no text, no numbers, no grid lines, no characters.
```

## [clouds.png](clouds.png)

本图使用透明背景，五关底图使用不透明背景。

```text
Use case: stylized-concept
Asset type: a production transparent sprite sheet for a high-end hand-painted mobile game. A SQUARE canvas with THREE separate elongated floating clouds, stacked vertically in THREE equally tall rows. One full wide cloud in each row, all three completely isolated and surrounded by fully transparent space. Generous empty transparent gap between rows. Each cloud shape approximately 4 times wider than tall. All soft feathered ends fit inside the image, no cropping.
Art direction: richly painted soft cel-shaded stylized cumulus clouds for a magical side-scrolling summer sky. Big clean rounded billows and smooth luminous colorful gradient shading, sculpted shape, gently painterly edges, dreamy golden sunlight from the upper left. Enchanting animated fantasy film landscape. No outline or line art.
TOP row: a small asymmetric group of very bright ivory and white puffy soft clouds with fresh sky-blue shadows underneath, little horizontal wispy tails to the left, highest peak toward the right.
MIDDLE row: a long and low opalescent cloud with a fluffy main form towards the left, two tiny puffs toward the right, brilliant white with subtle pale turquoise and lilac shadows and thin horizontal wisps.
BOTTOM row: a plush substantial bank of sunrise clouds with creamy yellow rim light, warm peachy pink and lavender shadows near the base, rounded cottony, a rolling mound.
Only these three distinct free-floating shapes. No sky, absolutely transparent background, no scenery, no text, no ground, no lines separating the rows, no glows or shadows outside the clouds, no checkerboard.
```

## [cloud.png](cloud.png)

```text
Use case: stylized-concept
Asset type: a SINGLE full bleed vertical 9:16 portrait game environment painting. Finished high-end 2D cartoon side-scrolling mobile arcade BACKGROUND, original art for a whimsical flying game. The world fills the full canvas to the edges. No poster, no framing, no logo, no writing, no watermark, absolutely no UI, no foreground gameplay elements, no figures, no coins, no enemies, no birds or mascots.
Art direction: enchanting and exuberant, meticulous hand-painted stylization, appealing big graphic shapes with elegantly carved silhouettes, gently rounded edges, clean soft cel shading, gorgeous luminous color gradients and cinematic rim lighting. Distant scenery has soft edges and beautiful atmospheric perspective. Strong sense of scale and layered depth, polished animated fantasy film color key. Crisp and designed, no realism, no photographic texture, no grain, no thick black outlines.
GAME COMPOSITION IS ESSENTIAL: side-on panorama in portrait orientation. Leave very generous breathing room. The uppermost 15% is a simple mid-dark value area for a later score overlay. The entire middle band from 32% to 68% height must be OPEN atmospheric negative space across the full width in a beautiful soft gradient, quiet and softly lit for flying through. Confine dense detail and the main landscape to the BOTTOM quarter. Avoid any centered busy object. Keep important landmarks inside the middle 76% width as screen sides will crop on narrow phones.
Environment: SUNLIT WINDMILL CLOUDLAND. An open, uplifting luminous azure sky smoothly graduating into turquoise, then pale apricot haze at the low horizon. Dreamy cottony white cumulus cloud banks with warm cream-pink edges at the very sides and bottom, very faint sunbeams from upper left. Far down below in the lower quarter, a delightful little red-roofed ivory windmill and tiny houses with terracotta roofs nestled among emerald treetops on a lush floating grassy island to the right, a small white and red lighthouse on a farther island to the left. Tiny waterfalls spill from their faceted blue stone underbellies into a soft ocean of clouds. Multiple layers of distant, blue-green rounded mountain spires fading into warm mist. The clouds, islands and landscape occupy only the lower part, maximally spacious sky with no large clouds across the central passage. No hot air balloons (they will be animated separately).
```

## [space.png](space.png)

```text
Use case: stylized-concept
Asset type: a SINGLE full bleed vertical 9:16 portrait game environment painting. Finished high-end 2D cartoon side-scrolling mobile arcade BACKGROUND, original art for a whimsical flying game. The world fills the full canvas to the edges. No poster, no framing, no logo, no writing, no watermark, absolutely no UI, no foreground gameplay elements, no figures, no coins, no enemies, no birds or mascots.
Art direction: enchanting and exuberant, meticulous hand-painted stylization, appealing big graphic shapes with elegantly carved silhouettes, gently rounded edges, clean soft cel shading, gorgeous luminous color gradients and cinematic rim lighting. Distant scenery has soft edges and beautiful atmospheric perspective. Strong sense of scale and layered depth, polished animated fantasy film color key. Crisp and designed, no realism, no photographic texture, no grain, no thick black outlines.
GAME COMPOSITION IS ESSENTIAL: side-on panorama in portrait orientation. Leave very generous breathing room. The uppermost 15% is a simple mid-dark value area for a later score overlay. The entire middle band from 32% to 68% height must be OPEN atmospheric negative space across the full width in a beautiful soft gradient, quiet and softly lit for flying through. Confine dense detail and the main landscape to the BOTTOM quarter. Avoid any centered busy object. Keep important landmarks inside the middle 76% width as screen sides will crop on narrow phones.
Environment: THE VIOLET RING NEBULA. A magical outer space sky, rich deep blue and ultramarine with subtle sweeping wisps of orchid and magenta stardust along the left and right borders, very fine sparse pinprick stars. A single beautiful peach and rose-colored planet with oblique thin, ice-gold luminous rings floating high to the RIGHT centered near 72% x, 24% y, diameter 21% of image width. Gorgeous soft bands of color and a shaded violet night side. Its rings must be visible. A small faraway moon. The vast central space is soft indigo, quiet and unoccupied. A huge curving planetary horizon in the bottom fifth, an electric cyan atmospheric rim, land, swirling white clouds and a sunrise gilding one edge of a distant cobalt planet. Ecstatic jewel colors, expansive sense of wonder. Absolutely no asteroids, no meteors, no rockets, no big star flares in center, no busy galaxies.
```

## [ocean.png](ocean.png)

```text
Use case: stylized-concept
Asset type: a SINGLE full bleed vertical 9:16 portrait game environment painting. Finished high-end 2D cartoon side-scrolling mobile arcade BACKGROUND, original art for a whimsical flying game. The world fills the full canvas to the edges. No poster, no framing, no logo, no writing, no watermark, absolutely no UI, no foreground gameplay elements, no figures, no coins, no enemies, no birds or mascots.
Art direction: enchanting and exuberant, meticulous hand-painted stylization, appealing big graphic shapes with elegantly carved silhouettes, gently rounded edges, clean soft cel shading, gorgeous luminous color gradients and cinematic rim lighting. Distant scenery has soft edges and beautiful atmospheric perspective. Strong sense of scale and layered depth, polished animated fantasy film color key. Crisp and designed, no realism, no photographic texture, no grain, no thick black outlines.
GAME COMPOSITION IS ESSENTIAL: side-on panorama in portrait orientation. Leave very generous breathing room. The uppermost 15% is a simple mid-dark value area for a later score overlay. The entire middle band from 32% to 68% height must be OPEN atmospheric negative space across the full width in a beautiful soft gradient, quiet and softly lit for flying through. Confine dense detail and the main landscape to the BOTTOM quarter. Avoid any centered busy object. Keep important landmarks inside the middle 76% width as screen sides will crop on narrow phones.
Environment: THE SUNKEN CORAL GARDEN. Underwater completely submerged. View inside a magical clear tropical ocean lagoon. Bright, rippling wavy water surface seen from below at the very top, broken pools of filtered light and broad translucent beams slanting down from high on the left. Luminous turquoise to peacock blue to rich deep ocean cobalt, open quiet midwater, mostly pure blue. In the lowest quarter, soft silhouettes of a lost ancient stone arch and marble pillars overgrown with reef life, set in a distant teal canyon beneath the sea. Beautifully drawn clusters of pink sea fans, vermilion branching corals, aquamarine anemones, tube sponges and violet seaweed naturally frame only the lower two corners. Layered dark navy reef foreground in the bottom edge, glowing aqua reflected light and lilac accents. No fish, bubbles, jellyfish or animals (added as moving layers later).
```

## [lava.png](lava.png)

```text
Use case: stylized-concept
Asset type: a SINGLE full bleed vertical 9:16 portrait game environment painting. Finished high-end 2D cartoon side-scrolling mobile arcade BACKGROUND, original art for a whimsical flying game. The world fills the full canvas to the edges. No poster, no framing, no logo, no writing, no watermark, absolutely no UI, no foreground gameplay elements, no figures, no coins, no enemies, no birds or mascots.
Art direction: enchanting and exuberant, meticulous hand-painted stylization, appealing big graphic shapes with elegantly carved silhouettes, gently rounded edges, clean soft cel shading, gorgeous luminous color gradients and cinematic rim lighting. Distant scenery has soft edges and beautiful atmospheric perspective. Strong sense of scale and layered depth, polished animated fantasy film color key. Crisp and designed, no realism, no photographic texture, no grain, no thick black outlines.
GAME COMPOSITION IS ESSENTIAL: side-on panorama in portrait orientation. Leave very generous breathing room. The uppermost 15% is a simple mid-dark value area for a later score overlay. The entire middle band from 32% to 68% height must be OPEN atmospheric negative space across the full width in a beautiful soft gradient, quiet and softly lit for flying through. Confine dense detail and the main landscape to the BOTTOM quarter. Avoid any centered busy object. Keep important landmarks inside the middle 76% width as screen sides will crop on narrow phones.
Environment: SUNSET EMBER CALDERA. A breathtaking volcanic landscape at glowing sunset. Sweeping indigo-plum clouds, stylized, curling like Japanese woodblock clouds at the TOP, shading into rich raspberry and luminous coral orange haze. A soft pale tangerine sun behind thin clouds in the upper left at 22% height. A very large expanse of smooth warm open sky fills the middle. At the low horizon, a dramatic imposing active volcano, its glowing crater near x=68%, y=74%, with trails of molten orange flowing down its faceted dark violet slopes. Smoky lavender silhouettes of distant volcanoes fade into sunset. At the very bottom, a twisting incandescent golden lava river winding between chunky, beautifully stylized jagged obsidian and basalt columns. Ember-lit bevels, rich purples, bold contrast between cool rock and liquid fire. No sparks or fireworks, no huge eruption, smoke stays very low, nothing flies in sky.
```

## [ice.png](ice.png)

```text
Use case: stylized-concept
Asset type: a SINGLE full bleed vertical 9:16 portrait game environment painting. Finished high-end 2D cartoon side-scrolling mobile arcade BACKGROUND, original art for a whimsical flying game. The world fills the full canvas to the edges. No poster, no framing, no logo, no writing, no watermark, absolutely no UI, no foreground gameplay elements, no figures, no coins, no enemies, no birds or mascots.
Art direction: enchanting and exuberant, meticulous hand-painted stylization, appealing big graphic shapes with elegantly carved silhouettes, gently rounded edges, clean soft cel shading, gorgeous luminous color gradients and cinematic rim lighting. Distant scenery has soft edges and beautiful atmospheric perspective. Strong sense of scale and layered depth, polished animated fantasy film color key. Crisp and designed, no realism, no photographic texture, no grain, no thick black outlines.
GAME COMPOSITION IS ESSENTIAL: side-on panorama in portrait orientation. Leave very generous breathing room. The uppermost 15% is a simple mid-dark value area for a later score overlay. The entire middle band from 32% to 68% height must be OPEN atmospheric negative space across the full width in a beautiful soft gradient, quiet and softly lit for flying through. Confine dense detail and the main landscape to the BOTTOM quarter. Avoid any centered busy object. Keep important landmarks inside the middle 76% width as screen sides will crop on narrow phones.
Environment: AURORA CRYSTAL FJORD. An enchanted arctic night of beautiful blues, a deep sapphire and midnight blue upper sky. A sweeping delicate aurora borealis ribbon of mint, emerald and lilac, graceful draped folds across the upper 20-30% of the sky, pale silver crescent moon to the upper left. A few delicate pinprick stars. Fade into soft luminous dusky periwinkle-blue atmosphere and a hint of pastel pink at the low horizon. Vast clear open sky at center. At the very bottom quarter, majestic serrated, snow-covered blue peaks in luminous lavender shadow and a glassy glacial fjord reflecting the aurora. A tiny cozy lantern-lit timber village along the distant shoreline below the peaks, warm golden window lights. Snow-laden pine silhouettes and faceted luminous blue ice crystal outcrops frame just the lowest corners. No falling snow (it will be animated separately).
```

## [cloud-tower.png](cloud-tower.png)

编辑底图为 [cloud.png](cloud.png)。

```text
Use case: precise-object-edit. Edit target is the provided original vertical game background. Change ONLY the windmill blades. Remove all FOUR external canvas sails and the four thin wooden spokes of the windmill on the lower RIGHT floating island, including their support struts, and seamlessly reconstruct the sky, grass, trees and red roof directly behind the blades. Leave the small central round wooden wheel hub high on the windmill tower just under the red roof. This is an animation background plate. The rotating blades will be added in code. Keep the same windmill tower with its red conical roof, the white walls, location and size, do not remove the tower. Preserve the exact portrait crop, art style, the clear blue sky, light, clouds, islands, waterfall, lighthouse and all the other details and colors of this image unchanged. No other edits, no additional objects, no text. Single 9:16 full bleed portrait.
```
