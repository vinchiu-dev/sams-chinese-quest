# Chinese Storytime — Series Style & Character Guide

Standing creative direction from Vin (updated 2026-12-28) for all future **Chinese Storytime** episodes (`ep05+`).

## 0. Cadence, Length & Variety (Vin, updated 2027-01-01)

- **3 episodes per lesson**: Every time a new GoEast Chinese lesson is uploaded, produce **3 separate Chinese Storytime episodes**, each with a **completely different subject, story, setting, and topic**, while all three weave in the new lesson's vocabulary plus earlier `vocab.json` words.
- **Target length: ~10 minutes** (updated 2027-01-01 from 7–8 min — richer dialogue, playful banter, natural vocab repetition, longer comedic stretches, and interactive listening challenges).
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

### 4. Rotating Bug Ensemble *(added 2027-01-01)*
Introduce a **new bug character every 2–3 episodes** and rotate characters in and out like an ensemble (not every character needs to appear in every episode!).
- **Dòudòu (豆豆) — Rhinoceros Beetle** (`storytime/refs/doudou-beetle.jpg`, debuted Ep. 10): Glossy mahogany-brown cartoon rhinoceros beetle with a big curved rhino horn, big expressive cartoon eyes, red explorer scarf, and **all 6 proper insect legs** (2 front arms + 4 walking legs). Gentle giant who loves lifting ridiculously heavy things!

## 3. Interspersed Review + Technical Specs *(updated 2027-01-01)*

- **No meta-primer at the start**: Jump straight into the first warm-up or scene — do NOT explain how the video/review works at the beginning.
- **Speed**: Keep **English at normal 100% speed** (`+0%`), and slow **ONLY Chinese pronunciation to 80% speed** (`-20%`).
- **Clear speaker cuts**: Generate dedicated close-up character shots (1 per speaking character) alongside wide action panels, and **cut to the speaking character's close-up** whenever they talk (plus a subtle speaker badge) so Sam always knows who is speaking!
- **Interspersed review segments with 10-second spoken recall**: Give Sam an English sentence and prompt him to say the Chinese, give a full **10-second pause**, and show clear on-screen text telling him **"Pause the video if you need more time ⏸️"**, then chime and reveal the Pinyin + 80%-speed Mandarin.
- **Active Chinese-attention mechanics (Vin, 2027-01-01)**: Sam tends to just watch the pictures if the visuals give everything away. Build in listening-driven moments throughout each episode so he has to pay attention to the Mandarin:
  1. **Audio-first / delayed visual reveal**: Speak a key Mandarin clue or punchline over a mystery box / closed curtain / silhouette for 2–3 seconds *before* revealing the funny picture.
  2. **Secret Word / Magic Word mission**: Give Sam 1–2 target Mandarin words to listen for during a scene (when a character says it, something silly happens — Sam counts or shouts it).
  3. **"Help the character!" spoken unlocks**: A character gets stuck (e.g., Xiǎojī freezes or a magic door won't open) and asks Sam to say the Mandarin phrase out loud during the pause to fix it.
  4. **Audio-only choice ("Which one did they ask for?")**: Show 2–3 silly options on screen while a character asks for one in Mandarin (hiding the English subtitle for ~3 seconds) so Sam points/guesses from the Chinese before the reveal.
- **Bigger English subtitles**: Use large, bold, easy-to-read English subtitles (`Fontsize 46` in 1080p ASS) stacked cleanly beneath tone-marked yellow Pinyin (`Fontsize 48`).
- **Cartoon thumbnail**: Always keep the **enticing cartoon illustration** as the episode thumbnail (`thumb` in `episodes.json` and YouTube cover) — never a dry text title card.
- Crisp static 1080p panels (no `zoompan` jitter), H.264 Main + 48 kHz stereo AAC MP4 under **50 MB** (`-tune stillimage -crf 25`), verified 0 decode errors (`ffmpeg -v error -i <mp4> -f null -`).
- Upload MP4 to Google Drive `Daddy School → Chinese Storytime` (`1V4PDG2azhgnYLx4QFLaCxSLXOP4FxR0y`) and add web assets (`1280×720` JPEGs + 96 kbps MP3 + cues) to `storytime/episodes.json`.
