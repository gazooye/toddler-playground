# Toddler Playground — handoff

A single-file web toy (`index.html`) for a 1-year-old: a phone-sized "box" of marbles and coins on green felt that reacts to tilting and shaking the phone. Goal: calm, tactile, short sessions — not a screen-time hook.

Everything lives in **one self-contained `index.html`** (no build, no libraries). Current version: **v32**.

**Live at https://gazooye.github.io/toddler-playground/** (GitHub Pages, main / root). The user asked: end every update with this URL and the version to check in ⚙. The version shows at the bottom of the ⚙ menu (`APP_VERSION` / `APP_DATE` near the top of the script): **bump them with every change** so it's easy to check which build a device is running.

## Hosting

- Must be served over **https** (or `http://localhost`) — motion sensors are blocked otherwise, and blocked inside Claude artifact previews.
- Plan: **GitHub Pages** from this repo (Settings › Pages › Deploy from branch `main` / root). File must be named `index.html`.
- Netlify was tried (site `papaya-gaufre-822110`); its free plan's credits ran out, so it's being dropped.
- Android lock-down for the child: Android **App pinning** + Do Not Disturb; the game's Full screen button also locks rotation.

## Features (as built)

**Rendering**
- 3 stacked canvases: `bg` (2D felt table + hole, redrawn only when dirty), `gl` (WebGL toys), `fx` (2D fireworks, hold rings; receives input).
- One WebGL program, per-toy quads. Fragment shader modes: 0 unused, 1 opaque veined swirl, 2 aventurine (sparkle flakes), 3 pearl, 4 cat's eye (ray-marched glass vanes), 5 clear swirl with gold flecks, 6 coin (ray-cast thin cylinder: heads = flower, tails = star, reeded edge), 7 felt shadow pass.
- **Ray-traced shadows**: felt pixels and toy surfaces trace toward the light against all toys (spheres + tilted discs), soft penumbra, glass casts lighter shadows; felt gets contact darkening (AO).
- **Light comes from "up" = opposite of gravity** (rain-like), smoothed.
- **Per-pixel depth** (`EXT_frag_depth`): every toy pixel writes its real distance into the box, so overlaps are always right whatever the draw order (fixes coins flipping in front of / behind each other). Toys are still drawn far-to-near by center depth with a little hysteresis, only so soft edges blend nicely. Falls back to plain sorting if the extension is missing.
- **Adaptive resolution**: WebGL canvas pixel density follows frame drops (learns refresh rate, steps 0.85× down / 1.07× up, remembers failed ceiling). Readout in menu.
- Toys: 8 marbles (2 cat's eye, 1 clear swirl, 2 aventurine, 1 veined swirl, 1 pearl, 1 larger "shooter") + 3 coins (gold, silver, copper).
- Aventurine has two flavours via `style`: 0 = **sparkly** blue (two layers of randomly angled mirror flakes, crisp flashes + slow twinkle from `uTime`), 1 = **rough** green (grainy mottled interior with dark veins, grain-tilted diffuse shading, dull mica).

**Physics** (`step()`, 240 Hz substeps)
- Coordinates: x right, y down, **z into the screen**; felt at `z = D`, screen glass at `z = 0`. `D` = box depth.
- Two modes (menu): **Realistic 3D** (default) — full 3D, toys stack/overlap, marbles roll with real friction, coins are free rigid discs that can tilt/roll/flip; **Planar** — every toy pinned to the felt, rotation only about the screen normal, 2D circle contacts.
- Sequential-impulse solver (`SOLVER_ITERS` 10) with speculative contacts (`MARGIN`), Coulomb friction, **rolling + twisting friction** at marble contacts (`rollFriction`, solved with sliding friction: Felt grip on the felt, Marble grip against toys/walls/glass; not for held toys), restitution, then positional projection that never adds energy, plus a **sleep** system (jiggling toys freeze, wake when pushes stop cancelling; a toy barely moving but turning in place < 16 px/s also sleeps, since that's solver jitter).
- Coins: rim sample points (12 per rim) + a **separating-axis test** (`coinSAT`) per coin pair. Face-to-face stacks push through the face (`faceOnly`). The SAT push acts through centers for parallel coins / during impacts, and at the real touching point (`discSupportPoint`) when coins rest tilted against each other — this is what makes tilted coins fall flat.
- **Hole** in the felt (draggable, position saved; default near the top, size = % of coin width, default 88%): rim-edge contacts, tube walls, toys fully below the felt are removed (`fallen`), with a sinking fade. A coin larger than the hole physically cannot pass — that's expected.
- Long-press on empty felt → a fallen toy pops back there (fill ring, repeats every 0.45 s).
- Sensors: `devicemotion` split into slow tilt (low-pass) + fast shake (high-pass, boosted, dead-zone). **Shake force is independent of the Gravity setting** (`SHAKE_REF` × Shake slider), and any real shake wakes sleeping toys (a back-and-forth push never woke them before). Axis sign auto-detected (iOS reports inverted values vs Android). iOS needs `DeviceMotionEvent.requestPermission()` from a tap — single request, status shown in the HUD; iPad was still refusing (Safari caches denials; untested since).
- Fallback: drag the felt to tilt when sensors are unavailable.

**Interaction**
- Tap empty felt → firework. Drag toys (multi-touch).
- **Coins are grabbed at the touched point**, lifted near the glass, and hang by a damped spring: 3 zones — within 25% of radius → flat, beyond 75% → vertical, in between → proportional angle. Grip stops spin about the coin's own axis.
- **Marbles**: grabbed near the middle → lifted and carried; grabbed > 45% of radius while on the felt → rolled along the felt, kept down on it and pushing others aside (drops in if rolled over the hole).
- Dragged toys push others with finite extra mass (no explosions).

**Sound** (Web Audio, all soft/low-passed): marble/coin/cushion knocks, felt drop thud, glass tap, rolling rumble + coin slide hush (continuous, speed-driven), falling whistle + distant bump, pop-back bloop, fireworks. Voice limiter. Light haptics.

**Menu (⚙, saved in localStorage `toddlerPlayground.v10`; drag it by its title bar)**: Mode, Size (100% = 2× the original), Gravity (default 25%), Shake strength (220%), Box depth (2.2 marble widths), Hole size, Felt grip (40, 0 = frictionless), Coin grip (27 → coin/felt friction 0.27, 0 = ice), Marble grip (150), Tilt direction flips (← → / ↑ ↓), Rendering readout, Full screen toggle.

**Viewport**: canvases sized to `visualViewport` in px (not `100vh`, which hid the bottom under Chrome's toolbar).

## Tuning constants (top of script, `CFG`, `MU`, `BOUNCE`)

`SHAKE_DEADZONE`, `SHAKE_REF` (0.5), `GRAVITY_FOLLOW`, `MAX_SPEED`, felt/marble rolling friction are menu settings `S.feltGrip` (40 → 0.04; start-rolling threshold = 1.25×) and `S.toyGrip` (150 → 0.15), `COIN_STATIC/KINETIC` (planar), `DRAG_STIFFNESS`, `ROLL_GRAB` (0.45), `HELD_MASS_FACTOR`, `COIN_FLAT_ZONE` (0.25), `COIN_EDGE_ZONE` (0.75), `HANG_STIFF` (150), `HANG_DAMP` (17), friction pairs `MU` (incl. `lip` for the hole edge), restitution `BOUNCE`.

## How it was tested

Headless Chrome via Playwright with SwiftShader WebGL (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`). A debug hook `window.__toy` exposes `bodies`, `fallen`, `hole`, `S` (settings), `RES`, `setGrav(x,y,z)`, `setMode(planar)`, `grav`, `motion`, `D`. Tests placed toys directly (careful: never overlap toys in setup — that caused false alarms) and/or drove the mouse, then checked positions, tilt (`acos(|ax.z|)`), fallen counts, frame rate. Scenarios covered: coin stacking (flat/tilted/hard drops, 3-coin tower), coins over the hole (no snapping), marbles into the hole, hang angles per grab zone, wobble damping, rolling marbles, drag-ramming into piles, shaking, adaptive resolution, iOS sign flip.

## Open ideas / not done

- Coin slot (piggy-bank style) instead of / in addition to the round hole, so coins can drop in edge-first.
- Clear glass marbles show plain felt through them (no refraction of other toys).
- Keyboard Lock in full screen for Chromebook.
- PWA manifest (`display: fullscreen`, `orientation: portrait`) for home-screen install.
- Auto fade-out after N minutes to keep sessions short.
- iPad motion permission still unverified on a real device.

## v25 additions
- **Two-finger bubble**: two touches on the empty felt make a circle whose diameter is the line between the fingers (`bubble`, `updateBubble`, `inBubble`). Toys whose center is inside float weightless (no gravity/shake/felt, drift up to mid-box), bounce springily off the edge (`BUBBLE_BOUNCE` 0.95, contact type `bubble`). Lifting either finger pops it. Overfilling it (squeezing smaller than the toys can fit) leaves some poking through the edge.
- **Long-press menu** (Save image / Inspect) blocked: `contextmenu`, `selectstart`, `dragstart` prevented.
- **Convertible fold detection** (non-iOS): z averaged over ~1 s; sustained gravity pointing out of the screen (< -5 m/s², hysteresis back above 3) = folded back into tablet mode → up/down and depth reversed. No web API exposes the hinge state. Manual `S.flipX` / `S.flipY` apply on top.

## v26 additions
- **Dice** (kind `die`, shader mode 8): two rounded cubes (yellow, light pink; black dimpled pips, opposite faces add to 7). Shape = core cube of half-size `h - rr` grown by `rr = 0.3 h`; `b.r` is the bounding sphere, `rad2D(b)` the size seen from above (picking, bubble, planar). Contacts: `diePlanes` (8 corner spheres vs walls/felt/glass, hole edge, hole tube), `dieSphere` (exact), `dieCoin` (coin rim points vs die + die corners/edge middles vs coin), `dieDie` (corners + edge middles + inner ball, both ways). Isotropic inertia. Extra solver passes for dice contacts (`DIE_EXTRA_ITERS`). Let go of a die and it gets a tumbling spin. Felt grip for dice follows the Coin/dice grip slider (×1.2). Shadows: rounded-box SDF sampled along the light ray (quaternion in uObjC, hc/rr in uObjB.zw).
- **Bubble pull**: toys within `max(70, 0.6 r)` + their size outside the bubble are pulled in (`BUBBLE_PULL` 0.6 g, stronger closer) and lifted a little; the edge's positional push is soft (w 0.25) so a toy pulled in eases inside.
- **Fold detection**: slow average (~3 s) + hysteresis (< -6 to fold, > 2 to unfold); a brief turn-over doesn't trigger it. `S.autoFold`: pressing a Flip switches it off, keeping whatever Auto was doing (baked into the manual flips) so only the pressed direction changes; the Auto button turns it back on and resets the flips. Depth (z) always self-corrects.
- **Border bounce** slider (`S.wallBounce`, 0-100 → `BOUNCE.wall`).
- **Menu**: sliders paired two per row.
- **Keyboard Lock**: in full screen, Esc is captured (`navigator.keyboard.lock(['Escape'])`): leaving takes holding Esc. Edge swipes on ChromeOS can't be blocked by a web page (only managed kiosk mode does that).

## v27
- App icon: the orange/yellow cat's eye marble on felt, rendered by the game's own shader (120 glass steps instead of 24, light from the upper left). Files in icons/ (512, 192, apple-touch 180, favicon 48); manifest.webmanifest (display: fullscreen, maskable 512: the marble sits inside the safe zone). Render scripts were in /home/claude/icon/ (render3.py + hq.html).

## v28
- Offline copy (sw.js, registered on https/localhost only): network first with a 4 s timeout, saving every live page load (under one key, with an x-saved-at header) plus manifest/icons. When the network fails, the saved page is served with `window.__offlineCopy = { savedAt }` injected after <head>: the page then shows a badge ("📦 Offline copy · vNN · saved …") and the menu's version line says "offline copy" instead of "live" ("local file" for file://). Tested with a local server stopped and restarted.
- Sticky full screen: after Play! (or the menu's Full screen), leaving full screen by a swipe is undone on the next finger lift on the game or key press; the menu's "Leave full screen" turns it off.

## v29
- iPad/iPhone home-screen apps have no full-screen feature (they already fill the screen). v28's sticky full screen retried on every tap there and showed "Full screen isn't available" each time. Now: HAS_FS / isInstalledApp(); the hint is shown at most once and never in an installed app; sticky retry only when the feature exists; the menu button reads "Full screen (already, as an app)" and is disabled.

## v30
- **Blocks**: dice code generalized to rounded rectangular solids (he = half-sizes, rr = edge rounding, hc = core). Full inertia tensor (b.Ib, used in invI). dieCorners samples edges at spacing max(10, 0.9·min(he)) and dedups flat cores (a card has 4 corners). isBlock(b), hangs(b) (coin, card, cardbox: picked up by a spot and hang from it).
- **Card box + one card** (kinds cardbox / card, shader mode 9: sdCard rounded rectangle, ace of hearts front (-z face), blue lattice back, red tuck box with cream frame, oval and heart). Mini-sized (card ≈ 2 marble widths long). Lifted with the coin's three zones generalized to rectangles (edge = where the line from the middle through the finger leaves the rectangle). Felt grip = Coin/dice grip × b.grip (card 0.9, box 1.2). A card left standing on its edge topples (CARD_TOPPLE). Shadows: kind 3 in uObjB = [3, hx, hy, hz], slab test in the block frame (keep the kind 3 branch out of the dice branch: ob.x > 1.5 && < 2.5).
- **Cushions**: a marble hitting a side (contact type wall, hits) leaves it rolling the way it bounced (spin reversed, like a billiard cushion whose nose is above the ball's middle). Measured at Border bounce 100%: rebound 97% and keeps rolling, vs v29 losing about a third to the felt right after the bounce. Default Border bounce 70 (saved settings keep theirs).
- **Settings**: sticky title bar with a × close button.

## v31
- Fast toys landed dead on walls/felt (no bounce at any setting; e.g. phone upright, a marble falling onto the bottom border at ~2600 px/s). Cause: contacts were only looked for within MARGIN = 2 px, so a toy moving more than that per step reached the wall with no contact in place; project() then pushed it out and the "pushed against our motion" rule dropped its speed. Fix: MARGIN = 2 + min(fastest speed × h × 1.2, 60) for the solver's contact pass. Measured: 70% → 68% rebound, 100% → back to the starting height.

## v32
- **Translucent marble** (shader mode 10, shadeJelly): 16 steps along the view ray through the sphere; at each, light arrives through the material toward the light (analytic sphere distance), absorbed per channel by (1 - colour) x 5 per radius, so colour deepens with depth; uB = colour of denser inner clouds (fbm). Shadow opacity 0.75. Mode dispatch in main() now uses exact ranges.
- **Toys menu** (Settings > Toys in the box): kinds = BUILTIN_KINDS (fixed) + your variants (copies with name, 1-2 colours per TYPE_INFO, size 60-140%), each with a count. Saved in localStorage toddlerPlayground.toys ({variants, counts}). makeToy(kind) builds a toy (b.variant = kind id); syncToys() makes the box match the counts (extra toys leave: fallen first, never a held one; new ones pop in at freeSpot via popBack); refreshKind() restyles toys of an edited kind in place. Reset = one of each built-in, variants kept at 0.
- **MAX_TOYS = 24** (shader arrays uObj/uObjB/uObjC[24]; loops stop at uCount).
- Test layout note: t19 SETUP now has 9 marble spots.
