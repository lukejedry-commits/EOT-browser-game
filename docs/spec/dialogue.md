# Ember Over Tide: Slice Dialogue (DRAFT, Nov 27, 2026)
Owner: Game Narrative. Status: angel line and ending locked by Luke (items 21–22, Nov 27, 2026); other lines are drafts open to tuning.
Reverence rules apply: God is never shown or voiced, the angel never fights, no preaching, combat barks stay short.
Coding: wire these as string IDs from a `dialogue.json`, so wording can change without code changes.

## 1. Cell intro (angel's visit, white-gold light)
- `cell_angel_01` [FINAL] Angel: "Rise, son of Abraham. The sea will not keep you."
- `cell_korrath_01` Korrath (whisper, after the light fades): "...Then I will rise."

## 2. Korrath combat barks (short, max one every 6 s, 40% chance)
- `bark_wave_start`: "Come, then." / "Stand or drown." / "Again."
- `bark_heavy_kill`: "Down." / "Stay down."
- `bark_hurt`: (grunt only, no words)
- `bark_low_hp`: "Not here. Not like this."
- `bark_ember_wrath`: "Burn!" / "Feel it!"
- `bark_gate_crank`: "Hold... hold..."
- `bark_gate_wedged`: "Let your god keep the door."
- `bark_qte_fail`: (roar, no words)
- `bark_ember_vent`: (sharp pained hiss through teeth, no words; tier 2+ vent only)
- `bark_checkpoint`: (none, silence keeps the pace)

## 3. Saph, Champion of Gath
- `saph_intro_01`: "A slave with a stolen blade. Dagon sends me small gifts."
- `saph_intro_02`: "I broke kings at Gath. I will break you on this stone."
- `saph_p1_taunt` (rare): "Bleed for the crowd." / "You swing like a farmer."
- `saph_fake_defeat` (on knee): "...Is that all your blood can do?"
- `saph_p2_rise` (sea pouring into wounds, voice doubled): "The deep... does not let go."
- `saph_p2_taunt` (rare): "Drown with me."

## 4. Saph's death (after the pillar collapse) [FINAL ending: silent walk, Luke item 22]
- `saph_death_01`: "You think you are free...?"
- `saph_death_02`: "That blade... it drank me. It drinks all of us."
- `saph_death_03`: "One day it will drink you, little Hebrew."
- Korrath looks at the Glaive. No reply. He walks into the storm. (Silence carries the hook.)

## 5. Lore pickups
- `lore_dagon_hands` (Threshold of Dagon ledge, scratched on a temple tablet beside the idol's broken hands; draft, open to tuning):
  "Twice he fell before the box of the Hebrews. Twice we raised him. The hands we could not mend. Speak of it to no one." — a temple keeper of Ashdod

## 6. Subtitle timing
- `cell_angel_01`: fade in 0.3 s, hold 4.0 s, fade out 0.6 s (matches Graphics), synced to the white-gold light fading.
- `cell_korrath_01`: starts 1.0 s after the angel line ends, holds 2.5 s.
- Barks and taunts: 1.5 s each, no queue (a new one replaces the old), never shown during a QTE.
- Saph death lines: 3.0 s each, 0.5 s gap; no skip on first playthrough.
- `saph_intro_01` / `saph_intro_02`: 3.0 s each, 0.5 s gap.

### Camera holds for story shots (checked against Graphics' per-room shot list)
- `story:angel` (cell): hold from the angel line's start until 0.5 s after Korrath's reply ends, about 8.9 s total. No cut at the angel fade-out, because the reply lands 1.0 s after it.
- `story:saph-entrance`: hold until 0.5 s after `saph_intro_02` ends, about 7 s. Saph doesn't attack until the shot releases.
- `story:saph-death` (new tag): close low two-shot, Saph on his knees and Korrath standing with the Glaive. Hold through all three death lines (about 10 s), then 1.5 s on Korrath looking at the Glaive, then a 0.5 s blend into `story:ending`.
- `story:ending`: no subtitles; the silent walk is the beat.
