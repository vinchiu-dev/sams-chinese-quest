"""Build the printable worksheet HTML for Chinese Lesson 12 (Ordering Milk Tea).
Updated Dec 31, 2026 per Vin: ~45% longer, ~15-20% earlier-lesson review sprinkled in,
culminating in a "Say It in Chinese!" spoken recall section (words + easy sentences)
with a full Answer Key at the bottom.
Black & white, one-sided Letter, exactly 4 pages (3 for Sam + 1 Answer Key)."""
import html, sys

NUM, TITLE, STORY = "12", "Ordering Milk Tea", "Wǒ xiǎng hē nǎichá!"

# Part 1 (10 items): circle the meaning. (pinyin, hanzi-for-key, [options], correct index)
# 8 Lesson 12 + 2 earlier-lesson review (~20% prior vocab)
A = [
    ("nǎichá", "奶茶", ["apple juice", "milk tea", "ice cream"], 1),
    ("bēi", "杯", ["cup of (counting word)", "bottle (counting word)", "book"], 0),
    ("duōshao qián?", "多少钱？", ["what time is it?", "where is it?", "how much money?"], 2),
    ("chá", "茶", ["tea", "water", "milk"], 0),
    ("qián", "钱", ["cup", "money", "fruit"], 1),
    ("zhège", "这个", ["that cat", "every day", "this one"], 2),
    ("xiǎng hē", "想喝", ["want to sleep", "want to drink", "want to buy"], 1),
    ("zài hē", "在喝", ["is drinking", "is sleeping", "is eating"], 0),
    ("yì píng shuǐ", "一瓶水", ["a cup of tea", "a bottle of water (review)", "a big apple"], 1),
    ("yéye", "爷爷", ["mom", "friend", "grandpa (review)"], 2),
]

# Part 2 (5 items): circle the right Chinese sentence for the English.
B = [
    ("What is he drinking?", "他在喝什么？",
     ["Tā zài hē shénme?",
      "Tā zài chī shénme?",
      "Tā zài zuò shénme?"], 0),
    ("I want to drink milk tea.", "我想喝奶茶。",
     ["Wǒ zài hē niúnǎi.",
      "Wǒ xiǎng hē nǎichá.",
      "Wǒ xiǎng chī píngguǒ."], 1),
    ("How much is a cup of milk tea?", "一杯奶茶多少钱？",
     ["Yì píng shuǐ duōshao qián?",
      "Yì bēi chá zhēn dà!",
      "Yì bēi nǎichá duōshao qián?"], 2),
    ("Grandpa is drinking a cup of tea.", "爷爷在喝一杯茶。",
     ["Yéye xiǎng mǎi yì bēi shuǐ.",
      "Yéye zài hē yì bēi chá.",
      "Bàba zài hē yì píng niúnǎi."], 1),
    ("She drinks a bottle of blue water every day. (review)", "她每天喝一瓶蓝蓝水。",
     ["Tā měitiān hē yì píng lánlánshuǐ.",
      "Tā méiyǒu shíjiān shuìjiào.",
      "Tā měitiān chī yí ge píngguǒ."], 0),
]

# Part 3 (3 items): circle the English that matches the Chinese sentence.
C = [
    ("Wǒ xiǎng hē zhège. Zhège duōshao qián?", "我想喝这个。这个多少钱？",
     ["I want to drink this one. How much is this one?",
      "He is drinking water. He has no time.",
      "I want to eat apples. They are very sweet."], 0),
    ("Wǒmen mǎi yì bēi shuǐ hé yì bēi nǎichá.", "我们买一杯水和一杯奶茶。",
     ["We go to the zoo and see a panda.",
      "We drink a bottle of milk every day.",
      "We buy a cup of water and a cup of milk tea."], 2),
    ("Wǒ māma hěn máng, méiyǒu shíjiān shuìjiào. (review)", "我妈妈很忙，没有时间睡觉。",
     ["My dad wants to buy a cup of tea.",
      "My mom is very busy, she has no time to sleep.",
      "My friend likes sweet apples and milk."], 1),
]

# Part 4 (5 items): circle the word that fits in the blank.
D = [
    ("Wǒ xiǎng hē yì ______ nǎichá.", "one cup of milk tea",
     ["bēi", "zhī", "ge"], 0, "杯"),
    ("Yì bēi chá ______ qián?", "How much money is a cup of tea?",
     ["shénme", "jǐ diǎn", "duōshao"], 2, "多少"),
    ("Tā ______ hē nǎichá.", "He is drinking milk tea (right now).",
     ["kàn", "zài", "qù"], 1, "在"),
    ("Wǒ ______ hē zhège.", "I want to drink this one.",
     ["xiǎng", "máng", "lèi"], 0, "想"),
    ("Tā měitiān hē yì ______ shuǐ.", "one bottle of water (review!)",
     ["bēi", "píng", "tiáo"], 1, "瓶"),
]

# Part 5: Culminating "Say It in Chinese!" (spoken recall — words + easy sentences)
SAY_WORDS = [
    ("milk tea", "nǎichá", "奶茶"),
    ("a cup of tea", "yì bēi chá", "一杯茶"),
    ("how much money?", "duōshao qián?", "多少钱？"),
    ("this one", "zhège", "这个"),
    ("a bottle of water (review)", "yì píng shuǐ", "一瓶水"),
]

SAY_SENTS = [
    ("What is he drinking?", "Tā zài hē shénme?", "他在喝什么？"),
    ("I want to drink milk tea.", "Wǒ xiǎng hē nǎichá.", "我想喝奶茶。"),
    ("I want to drink this one.", "Wǒ xiǎng hē zhège.", "我想喝这个。"),
    ("How much is a cup of milk tea?", "Yì bēi nǎichá duōshao qián?", "一杯奶茶多少钱？"),
]

L = "ABC"
e = html.escape


def opts(options, cls="opt"):
    return "".join(f'<span class="{cls}"><b>{L[i]}</b> {e(o)}</span>' for i, o in enumerate(options))


a_rows = "".join(f'<div class="arow"><span class="n">{i}</span><span class="py big">{e(p)}</span>'
                 f'<span class="opts">{opts(o)}</span></div>' for i, (p, _, o, _) in enumerate(A, 1))
b_rows = "".join(f'<div class="brow"><div class="q"><span class="n">{i}</span>{e(en)}</div>'
                 f'<div class="stack">{opts(o, "sopt")}</div></div>' for i, (en, _, o, _) in enumerate(B, 1))
c_rows = "".join(f'<div class="brow"><div class="q py"><span class="n">{i}</span>{e(p)}</div>'
                 f'<div class="stack col">{opts(o, "sopt")}</div></div>' for i, (p, _, o, _) in enumerate(C, 1))
d_rows = "".join(f'<div class="drow"><span class="n">{i}</span><span class="sent"><span class="py">{e(s)}</span>'
                 f'<br><span class="hint">({e(en)})</span></span><span class="opts">{opts(o)}</span></div>'
                 for i, (s, en, o, _, _) in enumerate(D, 1))
say_w_rows = "".join(f'<div class="srow"><span class="box"></span><span class="sn">{i}.</span> {e(en)}</div>'
                     for i, (en, _, _) in enumerate(SAY_WORDS, 1))
say_s_rows = "".join(f'<div class="srow"><span class="box"></span><span class="sn">{i}.</span> {e(en)}</div>'
                     for i, (en, _, _) in enumerate(SAY_SENTS, 1))

key = ["<div class='kcols'><div><h3>Part 1 · Circle the meaning</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {e(p)} {h} = {e(o[k])}</li>" for p, h, o, k in A] + ["</ol>"]
key += ["<h3>Part 2 · Circle the right Chinese</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {e(o[k])} {h}</li>" for en, h, o, k in B] + ["</ol>"]
key += ["<h3>Part 3 · Circle the right English</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {h}</li>" for p, h, o, k in C] + ["</ol></div><div>"]
key += ["<h3>Part 4 · Circle the missing word</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {e(o[k])} {h}</li>" for s, en, o, k, h in D] + ["</ol>"]
key += ["<h3>Part 5A · Say the words in Chinese</h3><ol>"] + [
    f"<li>{e(en)} → <b>{e(py)}</b> {h}</li>" for en, py, h in SAY_WORDS] + ["</ol>"]
key += ["<h3>Part 5B · Say the sentences in Chinese</h3><ol>"] + [
    f"<li>{e(en)} → <b>{e(py)}</b> {h}</li>" for en, py, h in SAY_SENTS] + ["</ol></div></div>"]

page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chinese {NUM} worksheet: {TITLE}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Andika:wght@400;700&display=swap">
<style>
@page {{ size: letter; margin: 0.38in 0.48in; }}
* {{ box-sizing: border-box; }}
body {{ font-family: Andika, "DejaVu Sans", sans-serif; color: #000; margin: 0; font-size: 13pt; }}
.sheet {{ page-break-after: always; break-after: page; }}
.sheet:last-child {{ page-break-after: auto; break-after: auto; }}
header {{ display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #000; padding-bottom: 5px; margin-bottom: 8px; }}
header h1 {{ font-size: 20pt; margin: 0; }}
header .sub {{ font-size: 11pt; }}
.name {{ font-size: 11.5pt; text-align: right; line-height: 1.8; }}
h2 {{ font-size: 13pt; margin: 8px 0 4px; padding: 2px 10px; border: 2px solid #000; border-radius: 8px; display: inline-block; }}
h2 small {{ font-weight: 400; font-size: 10pt; }}
.n {{ display: inline-block; width: 24px; height: 24px; border: 2px solid #000; border-radius: 50%; text-align: center; line-height: 20px; font-size: 11pt; font-weight: 700; margin-right: 8px; flex: none; }}
.py {{ font-weight: 700; }}
.big {{ font-size: 14.5pt; min-width: 165px; display: inline-block; }}
.arow, .drow {{ display: flex; align-items: center; padding: 3.5px 0; border-bottom: 1px dashed #999; }}
.opts {{ display: flex; gap: 6px; margin-left: auto; }}
.opt {{ border: 1.5px solid #000; border-radius: 20px; padding: 2px 9px; font-size: 11pt; white-space: nowrap; }}
.opt b, .sopt b {{ font-size: 9.5pt; margin-right: 3px; }}
.brow {{ padding: 4px 0 5px; border-bottom: 1px dashed #999; }}
.q {{ display: flex; align-items: center; margin-bottom: 4px; font-size: 12.5pt; }}
.stack {{ display: flex; flex-wrap: wrap; gap: 5px 7px; margin-left: 32px; }}
.col {{ flex-direction: column; }}
.sopt {{ border: 1.5px solid #000; border-radius: 14px; padding: 2px 11px; font-size: 11.5pt; align-self: flex-start; }}
.drow .hint {{ font-size: 10.5pt; }}
.drow .opt {{ font-weight: 700; }}
.saybox {{ border: 2px solid #000; border-radius: 12px; padding: 8px 12px; margin-top: 6px; }}
.saygrid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; margin-top: 4px; }}
.srow {{ display: flex; align-items: center; padding: 3px 0; font-size: 12.5pt; font-weight: 700; }}
.box {{ display: inline-block; width: 17px; height: 17px; border: 2px solid #000; border-radius: 4px; margin-right: 8px; flex: none; }}
.sn {{ margin-right: 5px; }}
.subh {{ font-size: 11.5pt; font-weight: 700; margin: 6px 0 2px; text-decoration: underline; }}
.draw {{ border: 2px dashed #000; border-radius: 12px; height: 1.45in; margin-top: 8px; padding: 8px 12px; font-size: 12pt; }}
.key {{ font-size: 10pt; }}
.kcols {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }}
.key h3 {{ font-size: 11pt; margin: 8px 0 3px; }}
.key ol {{ margin: 0; padding-left: 18px; }}
.key li {{ margin: 2px 0; line-height: 1.3; }}
@media screen {{ body {{ background: #eee; }} .sheet {{ background: #fff; max-width: 8.5in; margin: 16px auto; padding: 0.42in 0.5in; }}
  .printbtn {{ display: block; margin: 12px auto; font: inherit; padding: 8px 20px; }} }}
@media print {{ .printbtn {{ display: none; }} }}
</style></head><body>
<button class="printbtn" onclick="window.print()">Print</button>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · {e(STORY)} · page 1 of 3</div></div>
<div class="name">Name: ____________________<br>Date: ____________________</div></header>
<h2>Part 1 · Circle the meaning <small>(circle A, B or C · includes review!)</small></h2>
{a_rows}
<h2>Part 2 · Circle the right Chinese <small>(say it out loud first!)</small></h2>
{b_rows[:b_rows.find('<div class="brow">', b_rows.find('<div class="brow">', 1) + 1)]}
</section>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · page 2 of 3</div></div><div class="name">Stars: ______</div></header>
<h2>Part 2 (continued) · Circle the right Chinese</h2>
{b_rows[b_rows.find('<div class="brow">', b_rows.find('<div class="brow">', 1) + 1):]}
<h2>Part 3 · Circle the right English</h2>
{c_rows}
<h2>Part 4 · Circle the missing word <small>(it fits in the blank)</small></h2>
{d_rows}
</section>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · page 3 of 3 · Say it in Chinese!</div></div><div class="name">Spoken check: ______</div></header>
<h2>Part 5 · Say it in Chinese! <small>(say each one out loud, then check the box; check the Answer Key on page 4 if stuck)</small></h2>
<div class="saybox">
  <div class="subh">5A · Say these words in Chinese:</div>
  <div class="saygrid">{say_w_rows}</div>
  <div class="subh" style="margin-top:10px">5B · Say these sentences in Chinese:</div>
  {say_s_rows}
</div>
<h2>Part 6 · Draw it!</h2>
<div class="draw"><b>Yì bēi nǎichá duōshao qián?</b><br>Draw a cup of boba milk tea with a silly price tag! Say the sentence to Dad when you're done.</div>
</section>
<section class="sheet key">
<header><div><h1>Answer key</h1><div class="sub">For Dad &amp; self-check · Lesson {NUM}: {TITLE}</div></div></header>
{''.join(key)}
<p style="margin-top:10px">New words: <b>nǎichá</b> 奶茶 milk tea · <b>bēi</b> 杯 (counting word for cups) · <b>chá</b> 茶 tea · <b>duōshao qián</b> 多少钱 how much money? · <b>qián</b> 钱 money · <b>zhège</b> 这个 this one.
Tip: <b>yī</b> changes to 4th tone before 1st tone <b>bēi</b> (<b>yì bēi</b>); <b>wǒ xiǎng</b> sounds like <b>wó xiǎng</b> when spoken fast.</p>
</section>
</body></html>"""

b_list = [f'<div class="brow"><div class="q"><span class="n">{i}</span>{e(en)}</div>'
          f'<div class="stack">{opts(o, "sopt")}</div></div>' for i, (en, _, o, _) in enumerate(B, 1)]
d_list = [f'<div class="drow"><span class="n">{i}</span><span class="sent"><span class="py">{e(s)}</span>'
          f'<br><span class="hint">({e(en)})</span></span><span class="opts">{opts(o)}</span></div>'
          for i, (s, en, o, _, _) in enumerate(D, 1)]
page = page.replace(
    b_rows[:b_rows.find('<div class="brow">', b_rows.find('<div class="brow">', 1) + 1)],
    "".join(b_list[:2])
)
# Rebuild cleanly with balanced 3 Sam pages + 1 Answer Key = 4 pages
page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chinese {NUM} worksheet: {TITLE}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Andika:wght@400;700&display=swap">
<style>
@page {{ size: letter; margin: 0.38in 0.48in; }}
* {{ box-sizing: border-box; }}
body {{ font-family: Andika, "DejaVu Sans", sans-serif; color: #000; margin: 0; font-size: 13pt; }}
.sheet {{ page-break-after: always; break-after: page; }}
.sheet:last-child {{ page-break-after: auto; break-after: auto; }}
header {{ display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #000; padding-bottom: 5px; margin-bottom: 8px; }}
header h1 {{ font-size: 20pt; margin: 0; }}
header .sub {{ font-size: 11pt; }}
.name {{ font-size: 11.5pt; text-align: right; line-height: 1.8; }}
h2 {{ font-size: 13pt; margin: 8px 0 4px; padding: 2px 10px; border: 2px solid #000; border-radius: 8px; display: inline-block; }}
h2 small {{ font-weight: 400; font-size: 10pt; }}
.n {{ display: inline-block; width: 24px; height: 24px; border: 2px solid #000; border-radius: 50%; text-align: center; line-height: 20px; font-size: 11pt; font-weight: 700; margin-right: 8px; flex: none; }}
.py {{ font-weight: 700; }}
.big {{ font-size: 14.5pt; min-width: 165px; display: inline-block; }}
.arow, .drow {{ display: flex; align-items: center; padding: 3.5px 0; border-bottom: 1px dashed #999; }}
.opts {{ display: flex; gap: 6px; margin-left: auto; }}
.opt {{ border: 1.5px solid #000; border-radius: 20px; padding: 2px 9px; font-size: 11pt; white-space: nowrap; }}
.opt b, .sopt b {{ font-size: 9.5pt; margin-right: 3px; }}
.brow {{ padding: 4px 0 5px; border-bottom: 1px dashed #999; }}
.q {{ display: flex; align-items: center; margin-bottom: 4px; font-size: 12.5pt; }}
.stack {{ display: flex; flex-wrap: wrap; gap: 5px 7px; margin-left: 32px; }}
.col {{ flex-direction: column; }}
.sopt {{ border: 1.5px solid #000; border-radius: 14px; padding: 2px 11px; font-size: 11.5pt; align-self: flex-start; }}
.drow .hint {{ font-size: 10.5pt; }}
.drow .opt {{ font-weight: 700; }}
.saybox {{ border: 2px solid #000; border-radius: 12px; padding: 8px 12px; margin-top: 6px; }}
.saygrid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 5px 18px; margin-top: 4px; }}
.srow {{ display: flex; align-items: center; padding: 2.5px 0; font-size: 12.5pt; font-weight: 700; }}
.box {{ display: inline-block; width: 17px; height: 17px; border: 2px solid #000; border-radius: 4px; margin-right: 8px; flex: none; }}
.sn {{ margin-right: 5px; }}
.subh {{ font-size: 11.5pt; font-weight: 700; margin: 5px 0 2px; text-decoration: underline; }}
.draw {{ border: 2px dashed #000; border-radius: 12px; height: 1.3in; margin-top: 8px; padding: 8px 12px; font-size: 12pt; }}
.key {{ font-size: 10pt; }}
.kcols {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }}
.key h3 {{ font-size: 11pt; margin: 8px 0 3px; }}
.key ol {{ margin: 0; padding-left: 18px; }}
.key li {{ margin: 2px 0; line-height: 1.3; }}
@media screen {{ body {{ background: #eee; }} .sheet {{ background: #fff; max-width: 8.5in; margin: 16px auto; padding: 0.42in 0.5in; }}
  .printbtn {{ display: block; margin: 12px auto; font: inherit; padding: 8px 20px; }} }}
@media print {{ .printbtn {{ display: none; }} }}
</style></head><body>
<button class="printbtn" onclick="window.print()">Print</button>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · {e(STORY)} · page 1 of 3</div></div>
<div class="name">Name: ____________________<br>Date: ____________________</div></header>
<h2>Part 1 · Circle the meaning <small>(circle A, B or C · includes review!)</small></h2>
{a_rows}
<h2>Part 2 · Circle the right Chinese <small>(say it out loud first!)</small></h2>
{''.join(b_list[:2])}
</section>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · page 2 of 3</div></div><div class="name">Stars: ______</div></header>
<h2>Part 2 (continued) · Circle the right Chinese</h2>
{''.join(b_list[2:])}
<h2>Part 3 · Circle the right English</h2>
{c_rows}
<h2>Part 4 · Circle the missing word <small>(it fits in the blank)</small></h2>
{''.join(d_list[:3])}
</section>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · page 3 of 3 · Say it in Chinese!</div></div><div class="name">Spoken check: ______</div></header>
<h2>Part 4 (continued) · Circle the missing word</h2>
{''.join(d_list[3:])}
<h2>Part 5 · Say it in Chinese! <small>(say each one out loud, then check the box; check page 4 if stuck)</small></h2>
<div class="saybox">
  <div class="subh">5A · Say these words in Chinese:</div>
  <div class="saygrid">{say_w_rows}</div>
  <div class="subh" style="margin-top:8px">5B · Say these sentences in Chinese:</div>
  {say_s_rows}
</div>
<h2>Part 6 · Draw it!</h2>
<div class="draw"><b>Yì bēi nǎichá duōshao qián?</b><br>Draw a cup of boba milk tea with a silly price tag! Say the sentence to Dad when you're done.</div>
</section>
<section class="sheet key">
<header><div><h1>Answer key</h1><div class="sub">For Dad &amp; self-check · Lesson {NUM}: {TITLE}</div></div></header>
{''.join(key)}
<p style="margin-top:10px">New words: <b>nǎichá</b> 奶茶 milk tea · <b>bēi</b> 杯 (counting word for cups) · <b>chá</b> 茶 tea · <b>duōshao qián</b> 多少钱 how much money? · <b>qián</b> 钱 money · <b>zhège</b> 这个 this one.
Tip: <b>yī</b> changes to 4th tone before 1st tone <b>bēi</b> (<b>yì bēi</b>); <b>wǒ xiǎng</b> sounds like <b>wó xiǎng</b> when spoken fast.</p>
</section>
</body></html>"""

with open(sys.argv[1], "w", encoding="utf-8") as f:
    f.write(page)
print("Wrote", sys.argv[1], f"({len(page)} bytes)")
