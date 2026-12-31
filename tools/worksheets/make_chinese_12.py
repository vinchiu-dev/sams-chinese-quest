"""Build the printable worksheet HTML for Chinese Lesson 12 (Ordering Milk Tea).
Black & white, one-sided Letter, exactly 3 pages (2 for Sam + 1 Answer Key for Dad)."""
import html, sys

NUM, TITLE, STORY = "12", "Ordering Milk Tea", "Wǒ xiǎng hē nǎichá!"

# Part 1: circle the meaning. (pinyin, hanzi-for-key, [options], correct index)
# ~75% Lesson 12 new words + ~25% spaced review from earlier lessons
A = [
    ("nǎichá", "奶茶", ["apple juice", "milk tea", "ice cream"], 1),
    ("bēi", "杯", ["cup of (counting word)", "bottle (counting word)", "book"], 0),
    ("duōshao qián?", "多少钱？", ["what time is it?", "where is it?", "how much money?"], 2),
    ("chá", "茶", ["tea", "water", "milk"], 0),
    ("qián", "钱", ["cup", "money", "fruit"], 1),
    ("zhège", "这个", ["that cat", "every day", "this one"], 2),
    ("yì píng shuǐ", "一瓶水", ["a bottle of water", "a cup of tea", "a big apple"], 0),
    ("xiǎng hē", "想喝", ["want to sleep", "want to drink", "want to buy"], 1),
]

# Part 2: circle the right Chinese sentence for the English.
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
]

# Part 3: circle the English that matches the Chinese sentence.
C = [
    ("Wǒ xiǎng hē zhège. Zhège duōshao qián?", "我想喝这个。这个多少钱？",
     ["I want to drink this one. How much is this one?",
      "He is drinking water. He has no time.",
      "I want to eat apples. They are very sweet."], 0),
    ("Wǒmen mǎi yì bēi shuǐ hé yì bēi nǎichá.", "我们买一杯水和一杯奶茶。",
     ["We go to the zoo and see a panda.",
      "We drink a bottle of milk every day.",
      "We buy a cup of water and a cup of milk tea."], 2),
]

# Part 4: circle the word that fits in the blank.
D = [
    ("Wǒ xiǎng hē yì ______ nǎichá.", "one cup of milk tea",
     ["bēi", "zhī", "ge"], 0, "杯"),
    ("Yì bēi chá ______ qián?", "How much money is a cup of tea?",
     ["shénme", "jǐ diǎn", "duōshao"], 2, "多少"),
    ("Tā ______ hē nǎichá.", "He is drinking milk tea (right now).",
     ["kàn", "zài", "qù"], 1, "在"),
    ("Tā měitiān hē yì ______ shuǐ.", "one bottle of water (review!)",
     ["píng", "bēi", "tiáo"], 0, "瓶"),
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

key = ["<h3>Part 1 · Circle the meaning</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {e(p)} {h} = {e(o[k])}</li>" for p, h, o, k in A] + ["</ol>"]
key += ["<h3>Part 2 · Circle the right Chinese</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {e(o[k])} {h}</li>" for en, h, o, k in B] + ["</ol>"]
key += ["<h3>Part 3 · Circle the right English</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {h}</li>" for p, h, o, k in C] + ["</ol>"]
key += ["<h3>Part 4 · Circle the missing word</h3><ol>"] + [
    f"<li><b>{L[k]}</b> · {e(o[k])} {h}</li>" for s, en, o, k, h in D] + ["</ol>"]

page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chinese {NUM} worksheet: {TITLE}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Andika:wght@400;700&display=swap">
<style>
@page {{ size: letter; margin: 0.4in 0.5in; }}
* {{ box-sizing: border-box; }}
body {{ font-family: Andika, "DejaVu Sans", sans-serif; color: #000; margin: 0; font-size: 14pt; }}
.sheet {{ page-break-after: always; break-after: page; }}
.sheet:last-child {{ page-break-after: auto; break-after: auto; }}
header {{ display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #000; padding-bottom: 6px; margin-bottom: 10px; }}
header h1 {{ font-size: 21pt; margin: 0; }}
header .sub {{ font-size: 11.5pt; }}
.name {{ font-size: 12pt; text-align: right; line-height: 1.9; }}
h2 {{ font-size: 13.5pt; margin: 10px 0 4px; padding: 3px 10px; border: 2px solid #000; border-radius: 8px; display: inline-block; }}
h2 small {{ font-weight: 400; font-size: 10.5pt; }}
.n {{ display: inline-block; width: 26px; height: 26px; border: 2px solid #000; border-radius: 50%; text-align: center; line-height: 22px; font-size: 12pt; font-weight: 700; margin-right: 10px; flex: none; }}
.py {{ font-weight: 700; }}
.big {{ font-size: 15.5pt; min-width: 175px; display: inline-block; }}
.arow, .drow {{ display: flex; align-items: center; padding: 4px 0; border-bottom: 1px dashed #999; }}
.opts {{ display: flex; gap: 8px; margin-left: auto; }}
.opt {{ border: 1.5px solid #000; border-radius: 22px; padding: 3px 10px; font-size: 11.5pt; white-space: nowrap; }}
.opt b, .sopt b {{ font-size: 10pt; margin-right: 3px; }}
.brow {{ padding: 4px 0 6px; border-bottom: 1px dashed #999; }}
.q {{ display: flex; align-items: center; margin-bottom: 5px; font-size: 13pt; }}
.stack {{ display: flex; flex-wrap: wrap; gap: 6px 8px; margin-left: 36px; }}
.col {{ flex-direction: column; }}
.sopt {{ border: 1.5px solid #000; border-radius: 14px; padding: 2px 12px; font-size: 12pt; align-self: flex-start; }}
.drow .hint {{ font-size: 11pt; }}
.drow .opt {{ font-weight: 700; }}
.draw {{ border: 2px dashed #000; border-radius: 12px; height: 1.4in; margin-top: 8px; padding: 8px 12px; font-size: 12pt; }}
.key {{ font-size: 11.5pt; }}
.key h3 {{ font-size: 12.5pt; margin: 12px 0 4px; }}
.key ol {{ margin: 0; padding-left: 22px; }}
.key li {{ margin: 2px 0; }}
@media screen {{ body {{ background: #eee; }} .sheet {{ background: #fff; max-width: 8.5in; margin: 16px auto; padding: 0.45in 0.55in; }}
  .printbtn {{ display: block; margin: 12px auto; font: inherit; padding: 8px 20px; }} }}
@media print {{ .printbtn {{ display: none; }} }}
</style></head><body>
<button class="printbtn" onclick="window.print()">Print</button>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · {e(STORY)}</div></div>
<div class="name">Name: ____________________<br>Date: ____________________</div></header>
<h2>Part 1 · Circle the meaning <small>(circle A, B or C)</small></h2>
{a_rows}
<h2>Part 2 · Circle the right Chinese <small>(say it out loud first!)</small></h2>
{b_rows}
</section>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · page 2</div></div><div class="name">Stars: ______</div></header>
<h2>Part 3 · Circle the right English</h2>
{c_rows}
<h2>Part 4 · Circle the missing word <small>(it fits in the blank)</small></h2>
{d_rows}
<h2>Part 5 · Draw it!</h2>
<div class="draw"><b>Yì bēi nǎichá duōshao qián?</b><br>Draw a cup of boba milk tea with a silly price tag! Say the sentence to Dad when you're done.</div>
</section>
<section class="sheet key">
<header><div><h1>Answer key</h1><div class="sub">For Dad · Lesson {NUM}: {TITLE}</div></div></header>
{''.join(key)}
<p style="margin-top:14px">New words this session: <b>nǎichá</b> 奶茶 milk tea · <b>bēi</b> 杯 (counting word for cups) · <b>chá</b> 茶 tea · <b>duōshao qián</b> 多少钱 how much money? · <b>qián</b> 钱 money · <b>zhège</b> 这个 this one.
Tip: <b>yī</b> changes to 4th tone before 1st tone <b>bēi</b> (<b>yì bēi</b>); and <b>wǒ xiǎng</b> sounds like <b>wó xiǎng</b> when spoken fast.</p>
</section>
</body></html>"""

with open(sys.argv[1], "w", encoding="utf-8") as f:
    f.write(page)
print("Wrote", sys.argv[1], f"({len(page)} bytes)")
