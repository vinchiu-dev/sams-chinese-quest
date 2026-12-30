#!/usr/bin/env python3
"""Generate warm, human-sounding neural English narration MP3s (en-US-AnaNeural)
for Sam's Island Adventure into island-adventure/assets/voice/ + manifest.json.

Idempotent: only generates missing files.
"""
import asyncio
import json
import os
import sys
import edge_tts

VOICE = "en-US-AnaNeural"
RATE = "-4%"
CONCURRENCY = 12

CLIPS = {
    # --- Intro, tutorials, world events, celebrations ---
    "blocks": "How many blocks? Set the tens and the ones.",
    "bosswin": "You out burped the boss! Run to the portal!",
    "egg": "Your egg is ready! Tap, tap, tap!",
    "hard": "We do hard things. Back up!",
    "i_blockhead": "A Blockhead! I knock some blocks off. You smash what is left!",
    "i_boss": "It is out of breath and hungry! Feed it the right number!",
    "i_bridge": "Pick planks that add up to exactly the number. Then we can cross!",
    "i_build": "Tap the ground to put a block. Tap a block to stack on it.",
    "i_chonk": "A Chonk! Feed it tens and ones until you make its number.",
    "i_floater": "A floater! Slide the pin to where its number lives.",
    "i_greedy": "This one is picky. Read what it wants!",
    "i_gulper": "This Gulper already ate some. Give it just enough to fill it up!",
    "i_mine": "A wall! Count the blocks a smart way. Then boom!",
    "i_pack": "A whole pack! They all want the same. How many blocks in all?",
    "i_pair": "Pick any block! Then find its partner to fill the Gulper up.",
    "i_sharer": "Share the blocks so each one gets the same.",
    "i_soccer": "Soccer time! Kick the ball into the goal with the right number.",
    "i_stones": "Jump on the stone with the right number. Wrong ones sink!",
    "i_story": "A Blabbermouth! Listen to its story. Then feed it the answer!",
    "i_trio": "Three of them! Add up all three numbers.",
    "i_twins": "Twins! Add them up and feed them both with one block!",
    "i_vault": "A vault! Walk up and dial in the number.",
    "i_worm": "A counting worm! What number comes next?",
    "moregems": "You need more gems for that one.",
    "newpower": "New superpower!",
    "power": "Pick a power!",
    "rainbow": "I made you a rainbow. Go, go, go!",
    "rest": "You have played a long time! Go kick a real ball, then come back. I will save your spot.",
    "stuck": "Hmm. Nothing fits now. Take one back and try a new one.",
    "v_best": "New best! You did it!",
    "v_blast": "Blast off!",
    "v_bonk": "Smash the slime back at the boss!",
    "v_bossl": "Grab the right block and throw it to the boss!",
    "v_build": "Now put down five blocks.",
    "v_burps": "That is a lot of burps!",
    "v_chest": "A treasure chest!",
    "v_climb": "Sky Climb!",
    "v_crate": "It is hiding in a crate! Smash it open first.",
    "v_cup": "Soccer Cup!",
    "v_dance": "Everybody dance!",
    "v_dug": "Your pets dug up gems while you were gone!",
    "v_final": "You did it, Sam! You saved the islands!",
    "v_fire": "Watch the glowing tiles! They go boom!",
    "v_fork": "Two ways! Build the bridge for a gold crate, or jump for gems.",
    "v_giant": "Giant critters today!",
    "v_gift": "A present for you!",
    "v_gold": "Every crate is gold today!",
    "v_grab": "Grab the block, then run to the monster!",
    "v_high": "One block is up high! Bounce up and grab it.",
    "v_home": "This is your very own island! Let us get you a hat.",
    "v_hunt": "Crate Hunt!",
    "v_ice": "Careful! The ice is slippy!",
    "v_intro1": "Oh no! Big Burpo is eating all the numbers! The color is going away!",
    "v_intro2": "Only you can get it back. Let us go!",
    "v_loose": "Numbers on the ground! Run and grab the right one.",
    "v_mega": "Mega burps today!",
    "v_minis": "Oh no, tiny slimes! Smash them all!",
    "v_moon": "Moon jumps today!",
    "v_over": "What a run! Look how far you got!",
    "v_party": "Rush Party!",
    "v_prize": "You won a star prize!",
    "v_rematch": "Boss Rematch!",
    "v_ride": "You can ride your pets now!",
    "v_rush": "Burp rush! You know all of these!",
    "v_shroom": "Bouncy mushrooms! Jump on top!",
    "v_slide": "One block is sliding on the ice. Catch it!",
    "v_song": "All six worlds are free! And everyone wants to thank you with a burp song!",
    "v_space": "Whoa! We are so light up here! Jump!",
    "v_spiky": "Watch out! Spiky slime hits harder!",
    "v_spout": "Jump on the water! Whee!",
    "v_sticker": "You got a sticker!",
    "v_tile": "One block is on the fire tile. Wait until it cools down!",
    "v_tiny": "You are tiny today!",
    "v_tnt": "Now put down the TNT, and smash it!",
    "v_wild": "You are wild! Hit it!",
    "v_wildday": "You start wild today!",
    "warm": "Welcome back! Let us warm up!",
    "wave": "Jump over the wave!",

    # --- Pets ---
    "p_bunny": "Hopscotch! The Bunny!",
    "p_chick": "Nugget! The Chick!",
    "p_pig": "Sir Oinks! The Pig!",
    "p_fox": "Ziggy! The Fox!",
    "p_crab": "Pinchy! The Crab!",
    "p_turtle": "Shelldon! The Turtle!",
    "p_octo": "Inky! The Octopus!",
    "p_owl": "Professor Hoot! The Owl!",
    "p_frog": "Burpee! The Frog!",
    "p_hedge": "Spike! The Hedgehog!",
    "p_penguin": "Waddles! The Penguin!",
    "p_bear": "Blizzard! The Polar bear!",
    "p_yeti": "Tiny Yeti! The Yeti!",
    "p_dragon": "Toast! The Baby dragon!",
    "p_lava": "Magmo! The Lava pup!",
    "p_phoenix": "Blaze! The Phoenix!",
    "p_alien": "Zorp! The Alien!",
    "p_robo": "Beep Boop! The Robot!",
    "p_unicorn": "Sparkle Tooth! The Unicorn!",
    "p_trex": "King Chompers! The Golden T-rex!",
    "p_cosmo": "Cosmo! The Space cat!",

    # --- Hints (hints.js) ---
    "t_slow": "Whoa! Let us look first.",
    "t_double": "Two the same! That is a double!",
    "t_fillten": "Fill up the ten first. Then add the rest.",
    "t_tenmore": "That is a full ten, and some more.",
    "t_counton": "Start at the big number. Then count up.",
    "t_hoptens": "Hop by tens!",
    "t_easyhops": "Break it into easy hops.",
    "t_onehop": "Just one little hop.",
    "t_maketen3": "Two of them make ten. Do those first.",
    "t_addtwo": "Add two of them first. Then the last one.",
    "t_nextten": "Hop to the next ten first.",
    "t_moretens": "How many more tens make one hundred?",
    "t_countblue": "Count the empty boxes.",
    "t_backten": "Go back to ten first. Then take away the rest.",
    "t_cross": "Cross them off. Count what is left.",
    "t_hopback": "Hop back in easy hops.",
    "t_lineup": "Line them up. Count the extra ones.",
    "t_hundreds": "Count the hundreds, the tens, and the ones.",
    "t_tensones": "Count the tens and the ones.",
    "t_split": "Split it into tens and ones, then add them.",
    "t_fiverows": "Do five rows first, then add the extra rows.",
    "t_rows": "Count them up, one row at a time.",
    "t_share": "One for you, one for you! Everybody gets the same.",
    "t_long": "Look at how long each row is.",
    "t_lookhund": "Look at the hundreds first!",
    "t_looktens": "Look at the tens first!",
    "t_samehop": "It hops the same each time.",
    "t_middle": "Look at the middle first. Is it more, or less?",
    "t_tapadd": "Tap to add the blue blocks!",
    "t_taptake": "Tap to take them away!",
    "t_taprow": "Tap to add the rows!",
    "t_nowpick": "Now pick the answer!",

    # --- Story problem fragments (STORIES in math.js) ---
    "s_bun1": "bunnies are playing.",
    "s_bun2": "more hop over! How many bunnies now?",
    "s_found": "I found",
    "s_red": "red gems, and",
    "s_blue": "blue gems. How many gems in all?",
    "s_frog1": "frogs sit on a log.",
    "s_frog2": "of them jump off! How many frogs are left?",
    "s_youhave": "You have",
    "s_cook1": "cookies. A Gulper eats",
    "s_cook2": "of them! How many are left?",
    "s_ihave": "I have",
    "s_gems1": "gems. You have",
    "s_gems2": "gems. How many more gems do I have than you?",
    "s_chick1": "chicks are home. Some more come. Now there are",
    "s_chick2": "chicks! How many came?",
    "s_nest1": "nests.",
    "s_nest2": "eggs in each nest. How many eggs?",
    "s_app1": "apples.",
    "s_app2": "pigs share them. How many does each pig get?",

    # --- Math fact connectors (audio.js factParts / doneParts) ---
    "plus": "plus",
    "takeaway": "take away",
    "whatplus": "what plus",
    "makes": "makes",
    "is": "is",
    "pluswhat": "plus what?",
    "whatmakes": "plus what makes",
    "make": "Make",
    "groupsof": "groups of",
    "sharedby": "shared by",
    "biggest": "Which one is the biggest?",
    "smallest": "Which one is the smallest?",
    "next": "What comes next?",
    "live": "Where does it live?",
    "bridge": "Make a bridge to",
    "each": "each",
}

# Numbers 0..19, 20..90, 100
NUM_WORDS = {
    0: "zero", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five",
    6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten",
    11: "eleven", 12: "twelve", 13: "thirteen", 14: "fourteen", 15: "fifteen",
    16: "sixteen", 17: "seventeen", 18: "eighteen", 19: "nineteen",
    20: "twenty", 30: "thirty", 40: "forty", 50: "fifty",
    60: "sixty", 70: "seventy", 80: "eighty", 90: "ninety", 100: "hundred",
}
for num, word in NUM_WORDS.items():
    CLIPS[f"n{num}"] = word


async def gen_one(sem: asyncio.Semaphore, cid: str, text: str, out_path: str, retries: int = 3) -> bool:
    async with sem:
        for attempt in range(retries):
            try:
                comm = edge_tts.Communicate(text, VOICE, rate=RATE)
                tmp = out_path + ".tmp"
                await comm.save(tmp)
                if os.path.exists(tmp) and os.path.getsize(tmp) > 200:
                    os.replace(tmp, out_path)
                    return True
            except Exception as e:
                if attempt == retries - 1:
                    print(f"FAIL [{cid}]: {e}", file=sys.stderr)
                await asyncio.sleep(0.8 * (attempt + 1))
        return False


async def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root, "island-adventure", "assets", "voice")
    os.makedirs(out_dir, exist_ok=True)

    todo = []
    for cid, text in CLIPS.items():
        p = os.path.join(out_dir, f"{cid}.mp3")
        if not (os.path.exists(p) and os.path.getsize(p) > 200):
            todo.append((cid, text, p))

    print(f"Total Island Adventure EN clips: {len(CLIPS)} | Missing: {len(todo)}", flush=True)
    if todo:
        sem = asyncio.Semaphore(CONCURRENCY)
        done = 0
        ok = 0
        tasks = [asyncio.create_task(gen_one(sem, cid, txt, p)) for cid, txt, p in todo]
        for fut in asyncio.as_completed(tasks):
            if await fut:
                ok += 1
            done += 1
            if done % 50 == 0 or done == len(todo):
                print(f"Progress: {done}/{len(todo)} (ok={ok})", flush=True)

    manifest = sorted(
        cid for cid in CLIPS
        if os.path.exists(os.path.join(out_dir, f"{cid}.mp3"))
    )
    mpath = os.path.join(out_dir, "manifest.json")
    with open(mpath, "w", encoding="utf-8") as f:
        json.dump(manifest, f, separators=(",", ":"))
    print(f"Wrote {mpath} ({len(manifest)} clips)", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
