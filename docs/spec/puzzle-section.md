## Environmental Puzzle: The Tide Gate (Puzzle Architect)

**Story hook:** the sea gate of Dagon's temple at Ashdod seals the way to the Champion of Gath. Korrath wedges it open with Dagon's own idol, already fallen face-down with its head and hands broken off (1 Samuel 5). The false god can't stand, but it can hold the door.

**Where:** between the arena fights and the boss door. A quiet beat after combat, before the boss.

**Setup the player can see on entry (one fixed camera shot that shows the whole room):**
- A huge barnacled portcullis (the tide gate) blocks the boss door, with water seeping under it. Beside it, a crank wheel with a chain that runs up to the gate.
- Dagon's fallen idol, face-down with head and hands broken off, on a low plinth across the room, with drag marks on the floor leading toward a slot under the gate.
- A pile of cracked, coral-crusted rubble blocking the idol's path. Its cracks glow ember-orange, the same as walls the player broke earlier with a heavy attack.

**Solution path (3 steps, no trial and error):**
1. **Break the rubble** with the heavy attack (Shift + LMB per Mechanics' final layout; any on-screen prompt reads the binding from the input config). If the charged heavy attack ships, the rubble breaks at any charge level, so a player never has to guess how long to hold, which the player already learned in combat. This clears the idol's path.
2. **Push the idol** (hold Interact plus move, like GoW block-pushing) along the drag marks until it stops at the floor slot near the gate.
3. **Turn the crank** (mash or hold Interact) to raise the gate. If you let go, the gate sinks back down at a constant rate over 4 s (`gate_sink_s = 4`, per Physics and Mechanics). When it's fully raised, let go and push the idol, already waiting at the slot's edge, the last step under the gate. The real window is the time until the gate's lower edge drops past the idol's height: keep the idol no taller than 40% of gate travel (about 2.4 s of window) and the one-step push at 1.5 s or less. That leaves enough time for one push from the staging spot, but not for a player who has walked away from the idol. Now it's wedged open on the idol. Korrath crouches (tap Left Shift) and crawls under to reach the boss. **Fixed sizes:** gate travel 3.5 m, idol height 1.4 m (exactly 40%), so the wedged opening is 1.4 m, which clears Mechanics' 1.3 m crawl minimum. The sink rate is 0.875 m/s, so the gate passes idol height about 2.4 s after release. A crouch prompt appears once the gate is wedged.

**Combat pressure (locked by Luke):** enemies spawn the first time the crank is touched, in waves of 2 to 3, capped by Mechanics' on-screen limit. Getting hit knocks Korrath off the crank and the gate drops. Players choose: crank under pressure, or clear the wave first. While that's happening, a second pressure runs: a slow environmental hazard (the storm surge rising through the gate grate) pushes the spawns toward the crank and shrinks safe ground. It resets once the gate is wedged, so it never soft-locks.

**Fairness rules:**
- Every clue (glowing cracks, drag marks, chain to gate) is in the opening shot.
- Letting go of the crank never soft-locks anything. The gate just sinks back and you try again. The idol's staging spot is 1 push from the slot, so the roughly 2.4 s window is always enough. If the gate comes down on the idol partway through a push, it stops on top of it and counts as wedged, with no clipping and no reset.
- **No running or crawling under a sinking gate:** until the idol has wedged it, the space under the portcullis is a push-out zone. If Korrath walks, rolls, or crouches under the gate while it sinks, he's shoved back to the room side and the gate keeps falling, with no damage. Once the gate is wedged, the zone turns off. This closes the "crank, let go, sprint through" skip, and the crouch skip if crouch is added. If crouch ships, it can also open low crawlspaces as optional routes elsewhere, but never as a way past the gate.
- **Jump (M1):** the jump must not clear the rubble pile or get past the portcullis, and the idol has a non-standable top (Korrath slides off), so it can't be used to skip the puzzle or to perch above the surge. Per Mechanics' correction, the rubble pile and any ledge near the gate must be at least 2.0 m tall (reach about 1.95 m, step-up only when grounded). If a double jump is added, these blockers get invisible colliders up to the ceiling, so the puzzle doesn't depend on jump numbers.
- The idol can only move along the drag-mark track (a grid or rail), so it can't get stuck in a corner.
- Hint after 90 s of no progress: the camera briefly cuts to the drag marks or slot.

**Checkpoint restart (Luke, Round 2):** the puzzle checkpoint sits at the Tide Gate entrance. On restart, the rubble stays broken and the idol stays wherever it reached on its rail, so solved steps are kept. The gate resets to down, the waves respawn on the next crank, and the surge resets.

**Interaction needs for Coding:** one breakable prop (heavy-attack hit test), one rail-constrained pushable, one hold-to-crank lever with gate height 0 to 1 and a fall-back when released, one trigger slot that locks the gate when the idol lands, a spawn trigger on first crank (waves), knock-off-crank on hit, and a resettable hazard volume.

**Assets (free, low-poly):** Kenney "Castle Kit" or Quaternius "Ultimate Modular Ruins" for gate, rubble, and plinth. A statue from Poly Pizza (CC0). Chain can be a simple instanced link or a stretched cylinder.

**Handoff:** Narrative folds this into slice-plan.md. Coding builds the interaction pieces above. Graphics makes the cracks, drag marks, and slot readable in the fixed shot.

### Double-jump spots (Luke item 23)
Tide Gate blockers no longer depend on jump numbers: the rubble pile, portcullis and nearby ledges have invisible colliders up to the ceiling, so no jump combination skips the puzzle. The two spots below are sized against Mechanics' numbers: single reach R1 = 1.6 m, single distance D1 = 3.5 m, double reach R2 = 2.7 m, double distance D2 = 5 m. That meets Mechanics' "at least 3.0 m or to the ceiling" rule.

1. **The Drowned Colonnade gap (required, on the route into the Tide Gate).** A section of temple floor has collapsed into the surf. Gap width = D1 + 0.5 m minimum and D2 - 0.5 m maximum, so 4.0 to 4.5 m. **Build at 4.25 m.** Clues in the shot: a scorched, ember-lit lip on the far side, and a snapped beam stub halfway across that tells the eye "something happens mid-air." A miss drops Korrath into the surf, and he respawns on safe ground at the near edge after a 0.5 s fade and loses 10 HP (final with Mechanics). If that would take him to 0 HP, it's a death and he restarts at the checkpoint. Falling off a combat arena edge is always a death. The first gap the player meets that needs the double jump, so it teaches the move before any combat pressure.
2. **The Threshold of Dagon (optional, Tide Gate room).** In 1 Samuel 5:4 the idol's severed head and hands lie on the threshold. They rest on a raised lintel ledge above the gate's side wall, holding an optional lore pickup. Ledge height = R1 + 0.4 m minimum and R2 - 0.3 m maximum, so 2.0 to 2.4 m. **Build at 2.2 m.** A single jump visibly falls short. It has to be reached from open floor, not from the idol (non-standable) or the crank.

Owners: Coding places both spots in the M1 graybox from these formulas. Graphics frames the fixed shots so the far lip and the ledge stay in view. Narrative approves or rewrites the lore pickup text.

### Upgrades and orbs
- The required Tide Gate puzzle needs no purchases. The rubble breaks at tier 1, and everything else uses base moves.
- Any full-charge (tier 3) barrier is optional only. It guards an orb cache or lore, never the critical path. It's placed after the upgrade brazier or revisitable, so a player who skipped the tier 3 purchase isn't blocked. Its cracks brighten with each charge tier, so it reads as "needs more charge," not trial and error.
- The Threshold of Dagon ledge holds offering urn A next to the lore pickup (see placements below).

### Brazier and urn placements (Luke item 27, locked)
Route order: cell → arena (3 waves) → **Brazier 1** → Drowned Colonnade → Tide Gate → post-puzzle checkpoint → **Brazier 2** → Saph.
- **Brazier 1, arena exit alcove.** It sits just past the arena's exit arch, after wave 3, so it comes after the first Temple Guard fight (wave 2) without stopping the arena mid-fight. It's outside the arena combat volume, and no enemy spawns within sight of it. It's lit on approach so the arena-exit camera shows it. All ~500 orbs before it come from arena kills (Mechanics sets the per-kill values); there are no urns before it, so every player arrives with about the same amount.
- **Brazier 2, boss antechamber.** It sits between the post-puzzle checkpoint and Saph's arena door, in a quiet room with no enemies. Every orb in the slice is collectable before it, so it's the player's last chance to shop.
- **Optional urns, 150 orbs total (3 × 50):**
  - **Urn A, Threshold of Dagon ledge:** reached with the 2.2 m double jump from open floor, next to the idol's head and hands and the lore pickup.
  - **Urn B, Drowned Colonnade crawlspace:** a side alcove behind a 1.3 m-high collapsed beam, reached by crouching (tap Left Shift). A thin ember glow and a trickle of shards show from the open floor. It's a dead end with no route past the gap, so the 4.25 m jump stays required.
  - **Urn C, behind a tier-3 coral wall in the Brazier 2 room:** the wall's cracks glow brighter with each charge tier, so it reads as "needs full charge." It's 3 m from the brazier, so a player who buys Ember Charge III can break it, collect, and spend right away. Tier 1 and 2 hits leave the wall standing with a dull thud and no damage. It isn't on the path and has no timer.
- **Main-path urns, 235 orbs total (Mechanics' budget), all between Brazier 1 and Brazier 2:**
  - **Urn M1, Drowned Colonnade far lip (60):** on the landing just past the 4.25 m gap, so it rewards the jump.
  - **Urn M2, Tide Gate room entrance (50):** by the checkpoint, against the wall away from the idol's rail and the surge grate. It never blocks the rail, it can't be stood on, and it's collected before the first crank.
  - **Urn M3, past the wedged gate (60):** in the crawl exit corridor, straight ahead of the crawl.
  - **Urn M4, Brazier 2 antechamber (65):** beside the brazier, so the last orbs are collected just before shopping.
  - All main-path urns sit on the walking line in plain sight and break with any tier 1 attack. They stay broken through restarts.
- Main-path players see ~1,050 orbs (II + one other, per Mechanics); full-clear players get ~1,200.
- Urns stay broken and collected orbs stay collected through death and checkpoint restarts.
- Light budget: each brazier uses one of its zone's 2 point lights (Graphics).

Owners: Coding places the braziers and urns in the M1 graybox (after the camera fix, per Grok Bot). Graphics lights the braziers and the urn glows. Mechanics confirms the per-kill orb values add up to ~500 in the arena.
