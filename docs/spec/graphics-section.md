## Art Direction, Fixed Camera Plan, Asset Sources (Graphics & Atmosphere)
*Updated to Luke's answers and Narrative's rework (Nov 27): Dagon's temple at Ashdod during a storm surge, the Champion of Gath, Drowned Priests, Temple Guard and Diviners. Names are (PH) until Luke approves the rework.*

**Style (locked by Luke):** flat-shaded, mid-to-low poly, bold colors. Use `MeshLambertMaterial` with `flatShading: true` (Standard only on the hero and boss on High), vertex colors plus one shared palette texture, and no detail textures for now. A later pass moves to more polygons with simple painted textures, and the palette stays the same so nothing has to be relit.

**Palette and readability:**
- **Korrath and the Ember Glaive** have the only warm color: ember orange (#ff7a1a) on the glaive head, its flare, the trail and the trim. The hero always pops.
- **Enemy side (locked):** Dagon's sea-green (#3fbf9a) on eyes, wind-ups, the Diviners' casts and the Champion's wounds. Drowned Priests have wet, sagging silhouettes, the Temple Guard are broad and shielded, and the Diviners are thin with a glowing hand. Reverence rule: no holy objects as props, and nothing angelic is coded as an enemy.
- **Dagon's temple at Ashdod:** dark wet stone, fish-scale relief carvings, shallow teal-black floodwater, storm light with occasional lightning flashes (a hemi pulse of at most 1 per 6 s, off when reduced motion is set). Bold, simple shapes keep the silhouettes readable from fixed-camera distance.

**Lighting (60 fps target):** one cool `DirectionalLight` key with shadows only on Korrath and the boss (a 1024 map on High, blob decals on Medium and Low) and one `HemisphereLight` fill. Use at most 2 `PointLight`s per camera zone (ember braziers), and on Low bake them into vertex colors. Linear `Fog` matches the background. No post-processing on Low or Medium. High gets cheap bloom on ember effects only.

**Attack-weight environment effects (new, Luke #11):** these are temporary, pooled and fade on a timer, with no persistent destruction. A shared `ImpactFX` pool is called by attack weight.
| Weight | Who | Effects | Life |
|---|---|---|---|
| Light | Korrath's light hits | a small spark burst (8 sprites) and a tiny water splash | 0.3 s |
| Heavy | Korrath's heavy hits and enders | a ground crack decal, 6 debris chunks (instanced), a dust or splash ring | 1.5 s |
| Ember Wrath | special | a radial shockwave ring (a scaling torus with additive ember color), a scorch decal, a brief light pulse, 0.15 s camera shake | 2 s |
| Boss slam | boss attacks | a big crack decal, 10 debris chunks, a water ripple ring that also shows the hazard radius, a stronger shake | 2.5 s |
| Environmental kill | boss finisher | a one-off: a large debris burst, a dust or spray column and a camera hold | scripted |
Caps: at most 6 decals and 40 debris chunks live (oldest recycled first), and at most 150 particle sprites total. On Low, debris drops to half and shake is off when reduced motion is set. Hit flash on enemies is white emissive for 60 ms, and Mechanics owns hit-stop timing.

**The angel's visit (Korrath's cell):** clean and luminous, the opposite of Dagon's sea-green. A soft white-gold light fills the cell from an off-screen source, with fine drifting motes and a silhouette that's never fully detailed. No face close-up, and God is never shown. Korrath's ember is dim here, so the call reads as light, not fire. The angel's line is "Rise, son of Abraham. The sea will not keep you."

**Enemy deaths (no ragdolls):** death animation, then a 0.4 s sea-green dissolve into a small water splash. It's pooled with `ImpactFX`.

**Champion of Gath phase read:** in Phase 2 the sea pours into his wounds (sea-green emissive veins grow across him over about 2 s and water streams from the floor toward him), the storm gets darker (hemi −20%, fog +15%), and his accent glow intensifies, so the health refill reads as deliberate, not as a bug. **Pillar kill:** the two central pillars show staged crack decals at 0, 1 and 2 hits, glowing faint ember orange once they can be shoved, and the roof collapse is a scripted instanced-debris burst with a dust and spray column and a camera hold. Every boss attack has a wind-up glow of at least 0.6 s in its accent color (matching Mechanics' tells). A failed QTE gets a red-orange screen-edge flash plus the fling, and success gets an ember flare.

**Pause overlay (P):** dim the scene lights to about 40%, freeze all effects and timers, and use a near-black panel `rgba(8,6,10,0.72)` with a hairline in the ember accent and hover highlights on Resume, Settings, Restart and Quit. No blur on Low.

**Fixed camera shot plan (one camera per trigger zone):**
1. **Approach:** a high, wide crane shot down the path into the arena that tracks Korrath on a rail.
2. **Arena fight:** a high-angle 3/4 wide shot that keeps every enemy on screen, pulling back slightly when more than 4 are alive.
3. **Crank-gate room:** a static wide shot showing the gate, crank, statue, rubble and drag marks together, with enemies spawning from visible edges so the crank-vs-clear choice reads. The hint cut goes to the drag marks or the slot.
4. **Boss:** a low wide angle in Phase 1. Phase 2 starts with a short scripted cut, then a higher shot so hazards read. The environmental kill gets its own framed shot.
5. **Ending (Luke: a silent walk into the storm):** after Saph's dying warning, the camera holds a high, wide shot from behind as Korrath walks out through the broken portico. Rain thickens, lightning flashes once, and the Ember Glaive's glow is the last warm point as the storm fog swallows him before the fade to black. There's no music sting and no dialogue.
Rules: hard cuts or 0.4 s blends, held stick direction for about 0.3 s after a cut (Coding's zone system), and Korrath always at least 10% from the frame edge.

**Puzzle props:** breakable rubble cracks glow the same ember orange as the heavy attack, the drag marks are a darker wet decal strip, and the gate slot gets a faint rim light. All of them show in the room's opening shot. **Rising-water hazard (theme pending):** the water plane rises with a foam line and a darker tint at its edge, and a faint grate glow warns of it before it starts. Ember props hiss with small steam puffs as the water reaches them. It drains back when the gate is wedged, and the fixed shot keeps the waterline visible.

**Water (cheap):** one plane with vertex wobble and a scrolling normal or color texture, alpha only on High, and foam sprites at the edges. No reflection or refraction.

**Asset sources (free, clear licenses, logged in `CREDITS.md`):**
- [Kenney](https://kenney.nl/assets), CC0: kits, particle sprites, UI.
- [Quaternius](https://quaternius.com/), CC0: modular ruins, characters, monsters.
- [Poly Pizza](https://poly.pizza/), mixed CC0 and CC-BY: prefer CC0 and credit any CC-BY.
- [Mixamo](https://www.mixamo.com/), free and royalty-free for games: animations retargeted onto the rigs.
- [itch.io free assets](https://itch.io/game-assets/free): only packs that are explicitly CC0 or commercial-OK.
No ripped God of War assets. Flat-shaded styling also hides mismatched packs, since everything gets recolored to our palette.

**Visual budget (binding per Validation):** under 50k triangles and under 70 draw calls at the **peak** frame of the scripted worst case in every camera zone, with every effect on (that's the max-60 pass line). 60k triangles and 80 draw calls is the hard ceiling for every setting. **The effect budget at peak, inside that 50k/70:** at most 4 draw calls and 2.5k triangles for every effect combined, meaning one merged decal mesh, one `InstancedMesh` for the 40 debris chunks (about 12 triangles each), one shockwave ring of about 200 triangles, and one sprite batch. A boss slam stacked on Ember Wrath stays inside that, which leaves the scene under 47.5k triangles and 66 draw calls (instanced props, merged static geometry), one palette texture plus particle atlas of at most 512 px, about 15 bones per enemy and about 30 for Korrath and the boss, and pixel ratio 0.75 on Low and 1.0 on Medium. Presets toggle shadows, bloom, point-light count, debris amount and pixel ratio. The 30-fps setting keeps the same visuals.

**Handoff:** Narrative compiles this into slice-plan.md. Coding builds `ImpactFX`, the presets and the camera zones. I tune the framing, lighting and effect timing on the M1 graybox. Narrative's myth rework sets the final enemy accent color and arena dressing.

### Double-jump ember burst (confirmed by Mechanics, Nov 27)
- When the second jump fires, the Ember Glaive's emissive flares to 2× for 0.15 s and eases back over 0.2 s.
- A pooled ember puff appears 0.2 m below Korrath's feet: 12–16 additive orange sprites (#ff7a1a fading to #ffb060) that spread outward in a 0.6 m ring, fall slightly and fade within 0.35 s. That's 1 draw call and counts toward the 150-sprite cap. Low uses 8 sprites.
- There's no point light (zone budget) and no screen shake. The color stays warm orange, never white-gold, so it never reads as angelic help.
- The cloak doesn't flip, so the lift reads as coming from the Glaive, not from Korrath's own strength.
- Camera: the Colonnade gap and the Threshold of Dagon ledge each get a fixed shot that keeps both the take-off edge and the landing in frame.
- Crouch (if approved): no extra visuals beyond the animation; the blob or real shadow follows the capsule.

### Charged heavy tells (tiers per mechanics-section.md "Charged heavy")
- Tier 1 (<0.3 s): Glaive ember emissive 1.3×, plus a short soft tick sound.
- Tier 2 (0.3–0.8 s): emissive 1.7×, ember motes (≤12 sprites) drawing in toward the blade, thicker cloak smoke, and a second tick.
- Tier 3 (0.8–1.4 s, then held): a single deep ember-orange-to-red flash (#ff5a1a to #c81e0a, never white or gold, since white-gold belongs only to the angel), followed by a steady red-orange flare that pulses at 4 Hz while held. Third tick.
- Release: impact effects scale with tier (T1 light, T2 heavy, T3 heavy plus a shockwave ring decal, 1 draw call). It adds at most 20 sprites to the 150 cap.
- Fizzle (only from tier 2 up; window length is set by Mechanics): about 6 ember sprites snake back up Korrath's sword arm over 0.2 s with a brief dark-red emissive flash on the forearm, then the remaining motes burst outward and go grey as ash, the Glaive's glow drops to 0.5× for the vulnerable window, and the cloak smoke briefly sputters. Grey ash, not sea-green, so it reads as spent rather than corrupted.

### Costume direction (Narrative approved, Nov 27)
- Korrath: plain undyed linen tunic and a broken shackle on one wrist. No ember trim; the ember comes only from the Glaive.
- Saph: bronze scale armor, a bronze helmet and greaves (1 Sam 17:5–6). Period armor, not knight plate.
- Temple Guards: Philistine feathered or reed headdress if it's cheap, otherwise bare heads. Never horns.
- Drowned Priests: long robes with a sea-green fish-scale cape. Diviner: long robe.
- Idol: face-down; the head and both hands lie on the Threshold of Dagon ledge next to the lore pickup.
- Ember vent timing (Mechanics, Nov 27): the window is 0.4 s at T2 and 0.6 s at T3, and an auto-vent fires after 2 s held at max. Embers burst out of the Glaive in deep orange-red, lash back up the arm, then gutter to grey ash with a hiss. The Glaive's half glow lasts exactly as long as the vent window, then snaps back to normal, so the player can see when rolling is possible again. Clean cancels (roll, RMB) just fade the glow over 0.15 s with no burst.

### Red orbs and the forge-brazier (Narrative, Nov 27; economy owned by Mechanics)
- Orbs are the souls of fallen enemies, drawn in as ember-red to orange shards (#e0301a to #ff7a1a), never sea-green or white-gold. They burst from the corpse after the sea-green dissolve, curve into the Glaive over about 0.6 s, and the Glaive pulses once at 1.3× when they arrive. Pool of 30 sprites, 1 draw call.
- Caches on optional spots: a cracked clay jar that breaks and releases a larger swirl of shards.
- The upgrade spot is a cracked forge-brazier, not an altar to Dagon: a Bowl kitbash on a split stone plinth with red-orange embers inside. When Korrath feeds it, the shards stream from the Glaive into the brazier and the fire flares deep red for 0.5 s. It reuses the zone's existing point light, so the light budget doesn't change.

### Pickup colors (Nov 27)
- Red (upgrade souls): ember red to orange shards, as above.
- Health: olive-leaf yellow-green (#9ccf3a) small teardrop glints, never teal. Amber is ruled out because it would blur with the ember-red souls and Korrath's hero orange; olive is the furthest readable hue from both Dagon's sea-green and the embers.
- MP: violet-blue (#6a6cff) diamond glints, distinct from the teal-black water.
- White-gold stays reserved for the angel. Each pickup has a different shape as well as color (shard, teardrop, diamond) so they still read apart in Low quality and for color-blind players.

### Brazier and urn lighting (placements per puzzle-section.md, Nov 27)
- Each brazier uses one of its zone's 2 PointLights: color #ff5a1a, intensity 1.2, distance 6 m, decay 2, no shadows. A flicker of ±8% intensity at about 7 Hz from two summed sines, with no per-frame random calls. When Korrath feeds it, the light goes to 2.0 and shifts to #c81e0a for 0.5 s.
- Brazier 1 sits in the arena exit alcove. It takes the arena's second point light, so the arena keeps at most 2 in total. Brazier 2 is in the antechamber, which has no other point light, so its second slot stays free for the door's lightning spill.
- Urns: no lights at all. A soft emissive crack line on the clay (#ff7a1a at 0.6) plus 3–4 slow-rising ember motes from the shared pool, so they read in fog without spending the light budget. Urn C behind the coral wall shows its glow through the wall's cracks, which brighten one step per charge tier held within 4 m (T1 0.4, T2 0.7, T3 1.0 emissive), so even a player without Charge III sees the wall respond and can tell it wants more. Only at T3 do the cracks pulse, which reads as ready to break.
- Low quality: the brazier flicker is kept, but urn motes are off and only the emissive cracks remain.

## Camera system v2: GoW-style rails and room shots (Nov 28, after Luke's m1-2 playtest)
Luke: "camera is a little jumpy"; wants GoW rail-follow + corner-style room angles, combat readable.

**Fix jumpiness first (m1-2.1 or bundled with m1-3):**
- Do not follow Korrath's Y 1:1. Vertical target = last grounded height; only re-target on landing at a new height, or if he drops > 1.5 m below it (falls). Jumps and double jumps leave the camera still.
- Smooth position and look-at with a critically damped spring (~0.3 s settle position, ~0.2 s look-at). No raw lerp-by-frame (frame-rate dependent on the Chromebook).
- Dead zone: Korrath can move within the central ~30% width / 20% height before the camera pans.
- Shot changes blend 0.5 s (ease-in-out), never snap, except a deliberate hard cut. Trigger volumes get 0.5 m hysteresis so standing on a boundary can't flip-flop.
- Held-input rule on any cut: keep movement relative to the old camera until the stick/keys are released or 0.6 s passes.

**Camera zones (authored per room, data not code):**
Each zone = trigger box + one of:
1. `rail`: a spline the camera slides along; position = closest rail point to Korrath's projection, offset ahead in his movement direction by ~1.5 m. Corridors, Colonnade.
2. `fixed`: corner/high shot with fixed position, look-at tracks Korrath (yaw/pitch clamp ±25°). Room entrances, cell, antechamber. The establishing corner shot on entering a new room.
3. `arena`: combat framing (below).
Fields: id, type, priority, FOV (50–60°), blendIn s, light preset id (ties to the 0.4 s lighting ease already spec'd).

**Combat (`arena`) framing so you can see where to hit:**
- High 3/4 angle, pitch 40–55° down (Mechanics' final numbers, Nov 28), FOV fixed 50°, camera on the arena's open side, never inside walls.
- Frame Korrath + every awake enemy within 12 m of him. Fit them (up to 6, 15% margin) by moving the camera along its axis, 7–16 m; pull-back eases 0.5 s, push-in 1.0 s. Priority if they don't fit: Korrath, enemy winding up, nearest. Mechanics' camera section in mechanics-section.md is authoritative for these numbers. Korrath stays ≥10% from the frame edge.
- Any enemy starting an attack wind-up off screen gets priority to be pulled into frame; if it can't fit, show a small edge-of-screen arrow in the enemy sea-green (#3fbf9a), flashing on its wind-up.
- Lower-ranked enemies (Guards) count at weight 1, Saph/bosses always framed (weight 3, never cropped).
- No camera shake above 0.15 m; hit-stop/flash do the impact work.

**Readability support:** enemy rim light stays sea-green-tinted and Korrath's neutral cool, so they separate at this distance; occluding pillars between camera and Korrath fade to 30% opacity (dither on Low).

Budget: camera logic is CPU only, zero draw calls; occluder fade adds no draws.
Owner of next step: Coding Expert builds the zone system + jitter fix; Mechanics confirms arena framing distances vs enemy spacing; I author zone placements per room once the system exists.

### Per-room shot list (camera v2) — for Coding to place in room coordinates
Convention: "entry" = the door Korrath comes in by. Corner = the far corner diagonally opposite the entry unless stated; height above floor; pitch = degrees down; FOV vertical. All blends 0.5 s unless noted. Light preset eases 0.4 s with the shot.

| Room | Type | Camera | Must be in frame | Tag |
|---|---|---|---|---|
| Cell | fixed | High corner above the cell door side, 4.5 m, pitch 50°, FOV 50 | Korrath, the window/angel light source, the door | `story:angel` (hold through the angel line AND Korrath's "...Then I will rise."; release 0.5 s after his line ends, ~8.9 s total per dialogue.md) |
| Corridor | rail | Rail along the corridor centerline, 3.2 m up, 5 m behind and 1.5 m ahead-lead, pitch 25°, FOV 55 | Korrath plus 6 m ahead, the 0.25 m slab | — |
| Drowned Colonnade | rail (side) | Side rail parallel to the route on the sea side, 4 m up, 8 m off the path, pitch 20°, FOV 55 | Take-off lip, beam stub, far ember-lit lip all at once; the surf below the gap; Urn B's glow + shard trickle behind the 1.3 m beam; Urn M1 on the far lip | `puzzle:clues-all` |
| Colonnade crawlspace (Urn B) | fixed | Low over-shoulder at the beam, 1.6 m, pitch 15° | Korrath crouched, the 1.3 m beam, urn glow | — |
| Arena | arena | Corner opposite the entry arch, 7–16 m pull-back, pitch 40–55°, FOV 50 (per Mechanics) | Korrath + awake enemies within 12 m; exit arch visible when the arena is clear | — |
| Arena exit alcove (Brazier 1) | fixed | Inside the exit arch looking in, 3 m, pitch 30° | Brazier lit on approach | — |
| Tide Gate room | fixed → arena | Entry: high corner diagonally from the gate, 6 m, pitch 45°, FOV 60; slow 3 s push-in from 2 m further back on first entry only; Korrath can move during it; the 90 s hint timer starts when the push-in ends | Gate, crank+chain, idol + drag marks to the slot, cracked rubble, Threshold ledge with head and hands (all five clues, plus the surge grate) | `story:idol-reveal` + `puzzle:clues-all` |
| Tide Gate (cranking) | arena | Same corner, pull back to fit waves, never lose the crank | Korrath on the crank, idol, gate, enemies | — |
| Crawl exit corridor | rail | Low rail, 1.8 m, behind | Korrath, Urn M3 ahead | — |
| Antechamber (Brazier 2) | fixed | Corner beside entry, 3.5 m, pitch 30°, FOV 50 | Brazier, Saph's arena door, Urn C's coral wall 3 m from the brazier with its cracks readable | `puzzle:clues-all` |
| Boss arena, Phase 1 | arena (boss) | Low wide from the arena edge opposite Saph's entrance, 2.2 m, pitch 10°, FOV 60 | Saph fully (weight 3), Korrath, both cracked pillars | `story:saph-entrance` (Saph enters from the far side, low camera so he reads 4.5 m tall; hold until 0.5 s after his second intro line, ~7 s; Saph can't attack until it releases) |
| Boss arena, Phase 2 | arena (boss) | Hard cut higher: 7 m, pitch 40° | Same, plus the falling portico area | — |
| Saph's death | fixed | Close low two-shot, 1.4 m, pitch -5° (looking slightly up), FOV 45, Saph on his knees, Korrath holding the Glaive; key light = Glaive ember + cool rim | Both faces, the Glaive | `story:saph-death` (hold ~10 s through all three lines, then 1.5 s on Korrath looking at the blade, then 1.0 s blend into the ending shot) |
| Ending portico | rail | High and wide from behind, rising slowly as he walks into the rain | Korrath, broken portico, Glaive ember last warm point | `story:ending` |

Owners: Coding converts these into zone coordinates and builds them; Narrative checks the four `story:` tags against dialogue timing; Puzzle verifies `puzzle:clues-all`; I review screenshots of every shot once live.

## Brazier upgrade screen, GoW1-style (Nov 28, Luke's request)
Goal: Luke wants the shop structured like the GoW1 upgrade screen, with a visible fill as Souls are poured in.

**Layout (HTML/CSS overlay over a dimmed, blurred-on-High game frame; game paused):**
- Left column: upgrade list as icon rows. Ember Glaive (Charge II, Charge III, 5th light hit), Ember Wrath (cost down), Vitality (+25 HP). Locked rows (Charge III before II) show greyed with a small chain icon.
- Right panel: the selected item's large icon, name, Narrative's description string (dialogue.md §7), and a tall vertical fill vessel, a cracked clay/bronze tube matching the urn art. Level pips beside it (I, II, III for Charge).
- Bottom: Souls counter (the existing HUD counter, enlarged), cost, and input hints: "Hold F: pour Souls", "Esc / P: leave".

**The pour (the core visual):**
- Holding F streams Souls from the counter to the vessel: a line of 12–20 ember-red to orange shards (#e0301a → #ff7a1a, same as the orb pickup) arcing along a curve. CSS/canvas2D sprites, no three.js draw calls.
- The counter ticks down and the vessel fills bottom-up in step. Rate: per Mechanics, fill time = clamp(cost / 170, 1.2, 2.0) s, easing in. Partial pours persist; hold Q withdraws an unfinished pour (stream runs in reverse, blade drains tip-to-hilt). A soft pitch-rising tick per ~10 Souls (audio owner: Coding to wire).
- Liquid in the vessel: deep red at the bottom shading to bright orange at the meniscus, a slow 1 Hz shimmer on top.
- On full: the vessel flashes deep orange-red (#ff5a1a → #c81e0a, never white or gold), the pip lights, a 0.3 s burst of embers off the vessel, the brazier in the background flares (its existing 0.5 s feed flare at 2.0 / #c81e0a), and the Glaive icon pulses once. Text: Narrative's purchase line.
- Not enough Souls: the pour still runs until the counter hits 0, then the vessel shudders (2 px, 0.2 s) and the not-enough string shows.
- Already bought: vessel shown full and dimmed, already-bought string.

**Open question for Mechanics (owner):** does releasing F early keep the partly poured Souls in the vessel (GoW1 behavior), or refund them? My visual works either way; partial = vessel stays at its level next visit.

**Budget:** zero extra three.js draw calls (DOM/canvas2D overlay). On Low, drop the background blur and use 8 stream shards.
Owner of next step: Mechanics answers the partial-pour question; Narrative confirms strings fit; Coding builds the overlay after the camera build, or folded into the "Souls" label follow-up if small; I review screenshots.

**Revision (Nov 28, 3:26 PM), adopting Narrative's "the weapon drinks" framing (dialogue.md §7):** the clay vessel is replaced. For Glaive upgrades (Charge II/III, Fifth Cut, Cheaper Wrath) the fill gauge is a large side-on Glaive silhouette in the right panel: the stream of shards flows from the Souls counter into the hilt, and ember fills the blade from the hilt to the tip (same red-to-orange gradient, the meniscus is a bright orange line moving up the blade). Full = the blade flares once deep orange-red (#ff5a1a → #c81e0a) with the ember burst; never white or gold. Tempered Flesh (+25 HP) fills an outline of Korrath's chest and shackled wrist instead, in the same colors, since it isn't the weapon. Everything else above stands.
