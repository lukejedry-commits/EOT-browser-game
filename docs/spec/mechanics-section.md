## Combat, Weapon, Enemies, Boss, Progression (Mechanics Designer), rev 2 per luke-answers.md

Binding inputs: hero **Korrath**, special **Ember Wrath**, **HP + MP, no stamina**, boss **2 phases** (health refills, new attack set), **environmental kill**, **boss QTE with fail states**, **fairly challenging**, **enemies spawn during the crank**, keyboard + mouse (gamepad switch on main menu only), 30 fps default on weak hardware, max 60 optional (Luke R2). Restart returns to last checkpoint; enemy deaths are animations only, no ragdolls. Names final (rework approved): Drowned Priest, Temple Guard, Diviner, boss Saph, the Champion of Gath, set in Dagon's temple at Ashdod.

### Controls (keyboard + mouse default)
Key map (Luke item 24b, supersedes earlier maps): **LMB** light attack; **Left Shift + LMB** heavy attack (so L-L-H is LMB, LMB, Shift+LMB; Luke asked for Alt+LMB, moved to Shift because ChromeOS turns Alt+click into a right-click); **RMB** block (hold) / parry (tap, 0.15 s window); **Space** jump / double jump; **Left Shift + Space** dodge-roll; **Left Shift** tap = crouch toggle; **R** Ember Wrath (stays separate from heavy); **F** grab / finisher / interact; **P** pause. E and Q are free. Ctrl stays unused (Ctrl+W closes the tab).

- **Shift as modifier:** while Shift is held, Space rolls instead of jumping. Shift+LMB is heavy. Crouch toggles on Shift *release* only if neither Space nor LMB was pressed during the hold (crouch is non-combat, so the tiny delay is fine). Shift+Space from a crouch rolls and stands up.
- **Roll:** goes in the WASD direction (backstep if no direction), drops Korrath's hurtbox to 1.1 m during the roll like a crouch, 0.45 s with i-frames 0.08 to 0.32 s, cancels out of attack recovery after the hit frame. Rolling under the sinking Tide Gate is still blocked by Puzzle's push-out zone.
- **Charged heavy (Luke item 25; tiers 2 and 3 are bought, item 27):** holding Left Shift winds up the heavy; LMB releases it. Charge time counts from Shift down to LMB:
  - Tier 1 (under 0.3 s): base heavy, 22 dmg, 4 m/s knockback, 110 ms hit-stop.
  - Tier 2 (0.3 to 0.8 s): 33 dmg, 6 m/s knockback, breaks Temple Guard shields on any facing, 130 ms hit-stop.
  - Tier 3 (0.8 to 1.4 s, then holds at max): 45 dmg, 2 m shockwave around the impact, 8 m/s knockback, staggers non-boss enemies, 150 ms hit-stop. On the boss it's damage only, never a stagger.
  - While charging: move at 50% speed, no block. Getting hit, Shift+Space (roll), or RMB cancels the charge. MP gain scales 1x / 1.5x / 2x by tier.
  - In combos, Shift can be held during light swings to pre-charge, so L-L-Shift+L and L-L-L-Shift+L use whatever tier was reached (damage and knockback only, the move stays the same).
  - **Ember vent (Luke item 26, wasted-charge penalty):** letting go of Shift without LMB scatters the embers. Under 0.3 s (tier 1): nothing. Tier 2: 0.4 s vent. Tier 3: 0.6 s vent. Holding at max for more than 2.0 s auto-vents (0.6 s). During a vent Korrath can't attack, block or parry and moves at 50% speed; he takes normal damage (no extra). Roll unlocks after the first 0.25 s of a vent so it's never a guaranteed death. Shift+Space (roll) and RMB cancel a charge with no vent, so the penalty only catches indecision. Getting hit while charging just loses the charge. Graphics: embers burst outward from the Glaive and gutter out, with a hiss.
  - Crouch now toggles only on a short tap: Shift released within 0.25 s with no other input. A longer hold released without LMB does nothing.
  - Readability (Graphics): the Glaive's ember glows brighter at each tier with a short audio tick, and tier 3 gets a steady flare so the player knows it's maxed.
  - Balance: tier 3 does about 20 damage per second including its wind-up, just under light combos (about 23), so it's risk for burst, not a new best option.
- **Alt:** unused, like Ctrl (ChromeOS Alt+click = right-click). Fallback if Shift+LMB feels awkward in combos: heavy = hold LMB 0.3 s.
- **Crouch (toggle):** capsule drops to 1.1 m, move speed 3 m/s, for low crawl spaces only (min opening 1.3 m; the wedged Tide Gate leaves 1.4 m). No defense: sweeps and slams are tuned to hit crouch height. Any attack, block or roll input stands Korrath up instantly (0.1 s). Space from crouch stands and jumps in one press. Auto-stand is blocked under low ceilings. Gamepad layout mirrors this when selected at the main menu.

### Weapon: the Ember Glaive
A long-reach polearm whose blade flares outward in ember light for extra reach (no chain).
- **Light combo:** L-L-L-L. Fast sweeping arcs, 3–4 m reach, about 0.35 s per hit. Hit 4 is a 360° spin.
- **Heavy combo:** H-H. Overhead slam with a 0.7 s windup, breaks guard.
- **Mixed enders:** L-L-H launcher; air L-L-L juggle; L-L-L-H ground-pound shockwave (2.5 m).
- **Grab:** on a stunned enemy or one at 30% HP or less, F starts a short finisher. Enemy finishers have **no fail state** (team's call per answer 7), so they stay fast and rewarding; the boss QTE is the only one that can fail.
- **Feel:** hit-stop 60 ms light / 110 ms heavy; 0.25 s input buffer; cancel into dodge after the hit frame; dodge 0.45 s with i-frames 0.08–0.32 s; parry window 0.15 s, staggers non-boss enemies.

### Resources: HP + MP (no stamina)
- **HP** 100. Health orbs (olive-leaf green #9ccf3a teardrops, never sea-green; per Graphics) heal 15. No passive regen.
- **MP** 100. MP orbs (violet-blue #6a6cff diamonds, per Graphics) give 20. Light hits give +2 MP, heavy +4, parries +10.
- **Ember Wrath** costs **60 MP**: 6 s power mode, +50% damage, sphere radius ×1.25, attacks can't be interrupted. Can't be used with less than 60 MP.
- **Red orbs** are upgrade currency only.

**Pros and cons of HP + MP with no stamina (confirming answer 6):**
- *Pros:* it's true to the original trilogy's pace, so combos and dodges are limited only by timing and reading tells, which keeps the fight fast and aggressive. There's one less bar on screen and one less system to tune and test for the slice. MP gives the special a clear, readable cost, and earning it through hits and parries rewards good play. It's also simple to explain on itch.io.
- *Cons:* without stamina there's no built-in brake on dodge spam, so difficulty has to come from enemy design: tight tells, delayed attacks, ranged pressure, and mixed packs. That's why the Diviner and the delayed-swing boss attacks below matter. It also gives fewer resource decisions per fight, so MP spending (when to pop Ember Wrath) has to carry that tension. If playtests show dodge spam trivializes fights, the fallback is a small dodge cooldown (0.3 s) rather than adding stamina.

### Camera and controller (GoW1-style fixed cinematic, not souls-like)
- No player-controlled orbit and no lock-on. The mouse is only for attacks (LMB/RMB); it never turns the camera.
- Camera is authored per space: rail/dolly cameras in corridors, a wide framed shot per combat arena, blended over ~0.5 s at trigger volumes.
- WASD moves relative to the current camera's screen direction; on a camera cut, keep the previous mapping until the player releases or changes direction (prevents reversing on cuts).
- Soft auto-aim: each attack snaps Korrath up to 45° toward the nearest enemy in the input direction (or in front if no input), within 4 m.
- **Camera feel and combat framing (Luke item 29 request, after m1-2 playtest "camera a little jumpy"):**
  - Rail cameras follow Korrath with critically damped smoothing (about 0.25 s to settle) and a 1.5 m dead zone, never a hard follow, so small steps and jumps don't shake the shot. Vertical follow is damped harder (about 0.4 s) so a jump doesn't bob the camera.
  - Trigger volumes get hysteresis: an exit edge 1 m past the entry edge, so standing on a boundary can't flip shots back and forth. Blends stay about 0.5 s; hard cuts only on a door or room entry.
  - Room-entry shots in the GoW style: a high corner camera (35 to 50 degrees down) that shows the whole room and its exits on entry, then eases onto the room's rail or combat shot.
  - Combat shot: when enemies aggro, blend over 0.6 s to the arena's corner camera framed on Korrath plus every active enemy within 12 m. The camera dollies back to fit them (with a set min and max distance per arena) instead of changing FOV wildly. Korrath stays at least 15% from the frame edge, and the pitch stays steep enough that enemy feet and attack ranges on the floor are readable.
  - **Combat framing numbers:** frame Korrath plus up to 6 active enemies (the arena's biggest wave is 6) within 12 m of him. Camera distance from Korrath 7 m minimum (agreed with Graphics), 16 m maximum (needed to fit a 12 m radius at 50 degree FOV), pitch 40 to 55 degrees down, FOV fixed at 50 degrees (dolly, never zoom). Fit target: the bounding sphere of Korrath plus those enemies, with a 15% margin. Pull back with about 0.5 s smoothing, push in more slowly (about 1.0 s) so the shot doesn't pump as enemies die. If everything can't fit at 16 m, priority is Korrath, then any enemy in a windup, then nearest first; the rest get edge indicators. Soft aim snap stays 45 degrees within 4 m and only picks enemies that are on screen.
  - Off-screen enemies show an edge indicator and can't start a windup while off-screen (unchanged).
- Arena cameras keep Korrath and every active attacker on screen; off-screen attackers get an edge indicator and may not start a windup while off-screen.

### Movement and jump (M1)
- Run 6 m/s, reaching full speed in 0.12 s and stopping in 0.08 s. Korrath turns to face the input direction at 720°/s. No separate walk speed on keyboard.
- Jump (E): 1.6 m peak, 0.35 s to the apex, then 1.6x gravity on the way down so it lands crisply (about 0.6 s total). Air control 60% of ground speed.
- 100 ms coyote time after stepping off a ledge, and a 120 ms jump buffer before landing, both timed in ms like everything else.
- Double jump (Luke request): press Space again in the air for a second jump that resets vertical speed and adds about 1.1 m (max reach about 2.7 m). One per airtime; walking off a ledge and jumping counts as the first. Single jump clears about 1.6 m up / 3.5 m across at full run; double jump about 2.7 m up / 5 m across. Level gaps: up to 3 m single, 4 to 4.5 m double-only, over 5.5 m impossible. Air steering 60% on both jumps. No air dodge in the slice (Space in the air does nothing); future air attacks don't use up the double jump. Puzzle anti-skip blockers use ceiling-height colliders (Puzzle's rule). Flavor: the second jump is an ember burst from the Glaive (Narrative/Graphics). Attacks in the air are a later milestone; in M1, LMB in the air does nothing.
- Landing has no recovery unless the fall is over 3 m (0.2 s recovery).
- The character controller steps up ledges up to 0.35 m and slides down slopes steeper than 45°. Autostep is grounded-only (off while airborne), so autostep never adds to jump height.

### Enemies (3 types, PH names from story-section.md)
1. **Grunt (Drowned Priest):** 40 HP, 2-hit swing with a 0.5 s windup, one in three swings is delayed by 0.25 s to punish early dodges. Packs of 3–5. Launchable and grabbable.
2. **Shield bearer (Temple Guard):** 80 HP, blocks lights from the front; heavy, launcher, or a parry breaks its guard. Shield bash is unblockable (red flare).
3. **Ranged caster (Diviner):** 30 HP, stays at range and throws a slow bolt with a 0.9 s telegraph; dodge it or parry it back for 2× damage.
- At most **6 active enemies** at once.
- **Arena waves:** 3 Drowned Priests; then 4 Drowned Priests + 1 Temple Guard; then 3 Drowned Priests + 1 Temple Guard + 2 Diviners.
- **Crank puzzle (answer 5):** the first crank turn spawns a wave of 3 Drowned Priests + 1 Diviner, with 2 more Drowned Priests every 20 s while the gate is not yet wedged (max 5 at once). Letting go of the crank drops the gate slowly (about 4 s back to closed), not instantly, so the player chooses: crank under pressure or clear the room first. The Diviner targets the player at the crank, so standing still has a cost. Spawns stop once the statue is wedged.

### Boss: the Champion of Gath (PH), a giant of the Rephaim, fairly challenging
**Phase 1: 600 HP, attack set A** (picks attacks from a weighted list, never the same one 3 times in a row):
- Overhead slam, 1.0 s windup, leaves a crack decal and a short shockwave.
- Horizontal sweep, 0.8 s windup; jump or dodge.
- Delayed double slam: the second slam lands 0.4 s late.
- Summon: 2 Drowned Priests, once at 75% and once at 40%.

**Fake defeat.** At 0 HP the boss collapses, the music drops, and the camera eases toward a victory framing for about 3 s. Then **Phase 2** begins.

**Phase 2: health refills to 700 HP, attack set B** (new set; set A is retired except the sweep):
- Charge across the arena, 0.9 s windup, leaves a debris trail.
- 3-slam combo, then the weak point (glowing core) is exposed for 3 s.
- Ground eruption: three telegraphed circles (1.0 s), then they burst.
- Grab attempt: an unblockable red-flare lunge; if it lands, 30 damage and a throw.

**Boss finisher QTE with fail states (answer 7).** At 0 HP in Phase 2, F starts the finisher. It's 3 prompts in sequence (keys from F, Space, LMB, RMB), with a 0.9 s window each (0.7 s on the last).
- **Fail:** Korrath is flung back about 6 m and takes 15 damage, the boss refills **25%** of Phase 2 HP (175), and the player has to bring it back to 0 HP to retry. No cap on retries.
- **Success:** goes into the environmental kill.

**Environmental kill (in the spirit of the GoW1 Hydra mast kill, not a copy).** The arena has two cracked stone pillars holding up a collapsing portico. Samson-inspired, confirmed by Narrative: the two central pillars of Dagon's temple.
- Through Phase 2, boss charges that hit a pillar crack it further (2 hits per pillar).
- The finisher QTE ends with Korrath driving the boss's head into a weakened pillar; the last prompt is a held F (0.6 s) to shove the pillar over, and the portico comes down on the boss.
- If neither pillar is fully cracked when the boss hits 0 HP, the QTE pins the boss against the nearest pillar and the same sequence finishes it. The kill always plays; cracking pillars early just shortens the QTE by one prompt.

**Every attack has a readable windup of at least 0.6 s**, except the delayed second slam (0.4 s after the first, but it's shown by the boss holding its pose). Unblockables use the red flare. The fixed camera keeps the boss and Korrath in frame during each attack.

### Progression (Luke item 27, locked): two forge-braziers, red orbs = souls
- **Brazier 1** sits after the first Temple Guard fight (Puzzle places it). **Brazier 2** sits before Saph. Both sell everything; story: cracked Watcher's-forge braziers, never altars, Korrath never kneels.
- **Ember Charge II**, 250 orbs: unlocks charge tier 2 and the ember vent at tier 2.
- **Ember Charge III**, 350 orbs, needs II: unlocks tier 3 (shockwave, stagger) and the tier 3 vent and auto-vent.
- Light combo +1 hit (5-hit combo), 300 orbs.
- Ember Wrath costs 45 MP instead of 60, 300 orbs.
- Max HP +25, 400 orbs.
- **Start state:** charge caps at tier 1 (Shift hold stops building at 0.3 s, glow holds at tier 1, no vent possible). Without II, Temple Guard shields only break from behind or the side, or with a grab on a stunned guard, so nothing is hard-gated.
- **Orb budget, about 1,200 total:** about 500 reachable before Brazier 1 (enough for II plus change), about 700 more between Brazier 1 and Saph, including optional urns (about 150 of the 1,200 are optional). A full-clear player can buy II + III + one other upgrade (900 to 1,000); a main-path player gets II + one other. Orbs persist through death and checkpoint restarts.
- **Orb sources (sums):** per kill, Drowned Priest 25, Temple Guard 60, Diviner 40. Arena (10 Priests, 2 Guards, 2 Diviners) = 450, plus a 50-orb clear burst = **500 before Brazier 1**. After it: crank first wave (3 Priests + 1 Diviner) 115, Tide Gate solved burst 200, main-path urns 235 (Puzzle places) = 550 required, plus optional urns A/B/C 150 = **700**. Total 1,200. Crank re-spawns (every 20 s) and the boss's summoned Priests drop **no red orbs** (health/MP drops only), so orbs can't be farmed and the total is fixed.
- **Falling (agreed with Puzzle, final):** falling into a traversal gap respawns Korrath on the last safe ground at that gap's near edge after a 0.5 s fade, minus 10 HP. If that would take him to 0 HP, it counts as a death and he restarts at the last checkpoint. Falling off the edge of a combat arena (including the boss arena) is always a death.
- Required puzzles never need an upgrade; any full-charge barrier stays optional and guards an urn, not the path.

### Difficulty (answer 8: fairly challenging)
Tuning target for a first-time player: the arena in about 3–5 attempts and the boss in about 4–8. No difficulty picker in the slice. Checkpoints: before the arena, after the puzzle, and before the boss (Phase 2 restarts from Phase 2, not Phase 1, after the first time it's reached).

### Frame data (times in ms; frame-rate independent)

All windows are in milliseconds and must be checked against elapsed time (or the fixed physics step), never counted in render frames, so 30 fps and 60 fps play the same. At 30 fps the 150 ms parry window is only ~4.5 rendered frames, so input must be sampled on the event timestamp, not the next frame.
| Move | Startup | Active | Recovery | Damage | Hit sphere (radius, reach) | Knockback | Hit-stop |
|---|---|---|---|---|---|---|---|
| Light 1–3 | 120 | 100 | 130 | 8 | 0.6 m sphere, swept 1.0–3.5 m arc | 1.5 m/s push | 60 |
| Light 4 (spin) | 150 | 200 | 250 | 12 | 3.5 m ring | 3 m/s radial | 60 |
| Heavy 1–2 | 450 | 120 | 350 | 22 | 0.8 m sphere, 2.5 m forward | 4 m/s, breaks guard | 110 |
| Launcher (L-L-H) | 250 | 120 | 300 | 14 | 0.7 m sphere, 2.0 m forward | 6 m/s up (Drowned Priest/Diviner only) | 90 |
| Ground-pound (L-L-L-H) | 400 | 150 | 450 | 20 | 2.5 m ground circle | 5 m/s radial | 110 |
| Ember flare (part of Light 3 and Heavy 2) | — | — | — | — | flare sphere reaches 4.0 m | — | — |
| Grab | 100 | 150 | — | finisher | 1.2 m in front, target ≤30% HP or stunned | — | — |

- Enemy damage: Drowned Priest swing 12, Temple Guard bash 16, Diviner bolt 14. Boss: slam 25, sweep 20, delayed double 18 + 18, charge 30, 3-slam 15 each, eruption 22, grab 30.
- Knockback is an impulse that decays over 0.25 s, capped at 8 m/s. Temple Guards take 50%, the boss takes none. With the physics engine (answer 14), apply it as a velocity on Korrath's and enemies' kinematic character controllers, not as a free rigid-body push, so hits stay predictable.
- Hit-stop freezes attacker and target animation only, not timers. One hit per target per active window.

### Attack-weight cues for Graphics (answer 11)
- Light hits: small spark and dust puff.
- Heavy and ground-pound: crack decal (fades in 4 s) and a debris burst.
- Boss slam and eruption: larger crack decals, a shockwave ring, and a short camera shake.
- Boss charge: debris trail; pillar hits crack the pillar mesh in 2 visible stages.

### Handoffs
- **Coding Expert:** implement from this section (combo graph as data, MP costs and gains, boss phase state machine with the fake defeat, QTE with fail rules, crank spawn timer, pillar-crack state).
- **Physics Expert:** pillar collapse and the boss pin for the environmental kill; knockback via character controllers.
- **Graphics:** attack-weight cues above; red flare for unblockables; fake-defeat camera ease.
- **Puzzle Architect:** the crank spawn rules above; please confirm the 4 s gate drop works with your solution path.
- **Narrative:** done. Phase 2 reveal: the sea pours into the Champion's wounds and the spirit behind Dagon raises him (boss PH name Saph). Enemy accent sea-green per Graphics.

## Brazier upgrade screen: GoW1-style Soul pour (Luke request, m1-3 follow-up)
- Layout: Souls counter at top. Left list in three groups: Glaive (Ember Charge II, Ember Charge III, Light +1 hit), Magic (Ember Wrath 45 MP), Body (Max HP +25). Right panel: selected item, level pips, one-line effect, cost, and a large fill bar.
- Locked items stay visible but dimmed, with "Requires Ember Charge II". Purchased items show a lit pip and "Owned".
- Pour: hold F (or press and hold the bar with mouse or touch). Souls drain from the counter into the bar in sync. Fill time = clamp(cost / 170, 1.2, 2.0) s with an ease-in (starts slow, speeds up), so Charge II (250) takes about 1.5 s to match Graphics, and 350 or more takes 2.0 s.
- Release early: the partial amount stays in that item (saved, persists through death, like orbs). Hold Q on that item to pull a partial pour back out at the same rate. Completed upgrades can't be refunded.
- Too few Souls: the bar fills to what you have, stops with a dull tick, and the counter pulses. No error popup.
- Completion: bar flashes full, pip lights, 0.4 s ember burst plus a sting. The upgrade applies right away, and dependents (Charge III) unlock in the same frame.
- Controls: W/S or arrows select, hold F pour, hold Q withdraw a partial pour, Esc or tap F closes. The game is paused while the menu is open; the brazier area must have no live enemies.
- Acceptance: with ?orbs=1200, buying Charge II leaves 950; a half-held Charge III shows a partial bar that survives closing, reopening, and dying; Q returns it exactly; Charge III can't be poured before II is owned; a 0-Soul pour does nothing.
- Owners: Coding implements. Graphics owns bar, pip, and ember-burst visuals. Narrative owns strings (dialogue.md §7).
