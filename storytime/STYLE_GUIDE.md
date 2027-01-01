# Chinese Storytime — Series Style & Character Guide

Standing creative direction from Vin (updated 2026-12-28) for all future **Chinese Storytime** episodes (`ep05+`).

## 0. Cadence, Length & Variety (Vin, 2026-12-28)

- **3 episodes per lesson**: Every time a new GoEast Chinese lesson is uploaded, produce **3 separate Chinese Storytime episodes**, each with a **completely different subject, story, setting, and topic**, while all three weave in the new lesson's vocabulary plus earlier `vocab.json` words.
- **Target length: ~7–8 minutes** (richer dialogue, playful banter, natural vocab repetition, and longer comedic stretches — instead of the older 4–5 min length).
- **Fresh scenery & travel**: Regularly get the characters **outside the house** to visually distinct locations (park, outer space, beach, jungle, zoo, mountains, train, aquarium, etc.) so episodes don't feel like the same room every day.
- **Occasional new characters**: Every few episodes, introduce a fun new side/guest character (e.g., goofy Moon Aliens, a park animal, a funny chef/robot) to keep the world fresh and exciting.

## 1. Comedy & Silliness Pacing (2× Sillier, Longer Gags)

- **Let the silliness escalate and linger.** Do NOT snap back to normal right after a funny moment (unlike Ep. 4 where 100 water bottles appeared and then things quickly returned to normal).
- **Rule-of-threes escalation across 3–5 consecutive scenes**: when something absurd happens, milk it and make it *compound* — e.g., a goofy mishap → a silly attempt to fix it that makes it twice as ridiculous → everyone getting swept into the wacky chaos (goofy props, silly costumes, slapstick chain reactions) → a funny, playful resolution with one last comedic callback at the end.
- Balance: the story still stays coherent, kid-friendly, and easy to follow in Mandarin, with clear slow narration — not nonstop noise, just **twice the silliness and much longer comedic stretches** to hold Sam's attention.

## 2. Main Cast & Visual Consistency

Always keep the warm storybook watercolor-and-ink cartoon illustration style (clean dark outlines, warm sunlit colors, big expressive eyes). Always pass the reference images in `storytime/refs/` when generating panels.

### 1. Lánlán (兰兰) — Greenbottle Blue Tarantula
- **Reference image**: `storytime/refs/lanlan-gbb.jpg`
- **CRITICAL color pattern (Vin, 2026-12-27)**: Must match a real **Greenbottle Blue tarantula** (*Chromatopelma cyaneopubescens*) with **three clearly separated solid color regions** and **NO stripes or bands anywhere**:
  1. **Legs (8 fuzzy legs + pedipalps)**: solid vibrant metallic cobalt **blue** (no orange rings/stripes).
  2. **Carapace (head / cephalothorax)**: distinct shimmering **greenish-blue / metallic teal-green**, wearing his signature little **yellow builder's hard hat**.
  3. **Abdomen (round fuzzy back body)**: solid bright **orange** (fuzzy tangerine/rusty orange, no blue stripes).
- **Personality**: Curious, cheerful, enthusiastic inventor and builder.

### 2. Xiǎojī (小机) — LEGO-Brick Robot *(updated 2027-01-01)*
- **Reference image**: `storytime/refs/xiaoji-orig.jpg` (ALWAYS pass this alongside `lanlan-gbb.jpg` and `mantis.jpg`!)
- **Visuals (must match original Ep. 1–6 design)**: Square yellow LEGO-brick head with LEGO studs on top, **blue round ear disks** on both sides, a **blue brick base + grey antenna with a blue ball tip** on top, dark screen face with glowing cyan oval eyes and smile, boxy red/yellow/blue LEGO brick torso with an **8-stud yellow LEGO brick on his belly**, grey-jointed arms with **red 4-stud LEGO forearms and BLUE C-shaped claw hands**, yellow/blue LEGO legs, and chunky red-and-blue LEGO brick feet.
- **Personality**: Loyal best friend, literal-minded, earnestly tries to help (often triggering funny malfunctions).

### 3. Tángtáng (螳螳) — Praying Mantis *(updated 2027-01-01)*
- **Reference image**: `storytime/refs/mantis.jpg`
- **Visuals**: Adorable, goofy leafy-green **praying mantis** standing upright at the same cute cartoon height as Lanlan and Xiaoji, with a clean bare triangular head (no headband, no nostrils), big wide expressive cartoon eyes, two long curved antennae, folded leaf-like wings, and **ALL SIX LEGS clearly visible and complete**: 2 folded spiny raptorial front arms + **4 slender walking legs** (2 middle legs + 2 back legs — NEVER missing a leg!).
- **Personality**: Over-the-top dramatic, enthusiastic action-hero / martial-arts energy — jumps in to "save the day" with exaggerated moves that accidentally make silly situations even funnier and keep the gag rolling!

## 3. Pre-Cartoon Refresher + Technical Specs *(updated 2027-01-01)*

- **Formal Pre-Cartoon Refresher (~2–2.5 min) BEFORE the cartoon**: Open every video with clean formal Picture Refresher cards (warm cream background, orange pill badge, big tone-marked Pinyin + English, no hanzi) at **80% slow speed** (matching the cartoon's clear Mandarin pacing) previewing key words and sentences Sam is **about to hear in the cartoon**, pulling across all of his `vocab.json` vocabulary.
- **Cartoon thumbnail**: Always keep the **enticing cartoon illustration** as the episode thumbnail (`thumb` in `episodes.json` and YouTube cover) — never a dry text title card.
- **Cartoon segment**: ~7 min episode spotlighting target + review `vocab.json` words (75–85% `vocab.json` + common everyday Mandarin words).
- Multi-voice Mandarin narration at **75–80% slower pacing** + cartoon SFX.
- Stacked tone-marked yellow Pinyin + white English subtitles on cartoon scenes.
- Crisp static 1080p panels + 0.35s crossfades (**no `zoompan` jitter**).
- 1080p H.264 Main + 48 kHz stereo AAC MP4 under **50 MB** (`-tune stillimage -crf 25`), verified 0 decode errors (`ffmpeg -v error -i <mp4> -f null -`).
- Upload MP4 to Google Drive `Daddy School → Chinese Storytime` (`1V4PDG2azhgnYLx4QFLaCxSLXOP4FxR0y`) and add web assets (`1280×720` JPEGs + 96 kbps MP3 + cues) to `storytime/episodes.json`.
