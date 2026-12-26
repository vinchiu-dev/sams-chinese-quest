"""Build the printable worksheet HTML for Chinese Lesson 11 (L2L2S2: How Many Bottles?).
Black & white, one-sided Letter, exactly 3 pages (2 for Sam + 1 Answer Key for Dad)."""
import html, sys

NUM, TITLE, STORY = "11", "How Many Bottles?", "Tā měitiān hē duōshao “lánlánshuǐ”?"

# Part 1: circle the meaning. (pinyin, hanzi-for-key, [options], correct index)
A = [
    ("píng", "瓶", ["cup", "bottle (counting word)", "plate"], 1),
    ("duōshao", "多少", ["how many / how much", "what time", "what color"], 0),
    ("hē yíxià", "喝一下", ["have a look", "have a bite", "have a drink"], 2),
    ("chī yíxià", "吃一下", ["have a bite", "have a drink", "go to sleep"], 0),
    ("dōngxi zhēn duō!", "东西真多！", ["So big!", "So many things!", "So busy!"], 1),
    ("lánsè de shuǐ", "蓝色的水", ["sweet apple", "cold milk", "blue water"], 2),
    ("shíjiān", "时间", ["time", "morning", "school"], 0),
    ("búyòng", "不用", ["really", "don't need to", "don't have"], 1),
]

# Part 2: circle the right Chinese sentence for the English.
B = [
    ("She drinks a bottle of blue water every day.", "她每天喝一瓶蓝蓝水。",
     ["Tā měitiān hē yì píng lánlánshuǐ.",
      "Tā měitiān hē duōshao lánlánshuǐ?",
      "Tā méiyǒu shíjiān shuìjiào."], 0),
    ("How much “blue water” does she drink every day?", "她每天喝多少“蓝蓝水”？",
     ["Tā měitiān hē lánsè de shuǐ.",
      "Tā měitiān hē duōshao “lánlánshuǐ”?",
      "Tā měitiān chī duōshao píngguǒ?"], 1),
    ("Is your mom busy?", "你妈妈忙吗？",
     ["Nǐ māma zhēn máng!",
      "Nǐ māma búyòng shuìjiào.",
      "Nǐ māma máng ma?"], 2),
    ("Have a look — so many things!", "你看一下，东西真多！",
     ["Nǐ hē yíxià, zhēn tián!",
      "Nǐ kàn yíxià, dōngxi zhēn duō!",
      "Nǐ chī yíxià, zhēn dà!"], 1),
]

# Part 3: circle the English that matches the Chinese sentence.
C = [
    ("Tā měitiān hē yì píng niúnǎi.", "她每天喝一瓶牛奶。",
     ["She drinks a bottle of milk every day.",
      "She drinks blue water every day.",
      "She eats a big apple every day."], 0),
    ("Dōngxi zhēn duō! Nǐ kàn yíxià.", "东西真多！你看一下。",
     ["No need to sleep! Have a drink.",
      "Your mom is busy! She has no time.",
      "So many things! Have a look."], 2),
]

# Part 4: circle the word that fits in the blank.
D = [
    ("Tā měitiān hē yì ______ lánlánshuǐ.", "one bottle of blue water",
     ["píng", "zhī", "ge"], 0, "瓶"),
    ("Nǐ yǒu ______ píngguǒ?", "How many apples do you have?",
     ["shénme", "jǐ diǎn", "duōshao"], 2, "多少"),
    ("Nǐ ______ yíxià! Zhè ge píngguǒ zhēn tián.", "Have a bite!",
     ["kàn", "chī", "shuì"], 1, "吃"),
    ("Nǐ ______ yíxià! Zhè shì lánsè de shuǐ.", "Have a drink!",
     ["hē", "chī", "qù"], 0, "喝"),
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
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} (L2L2S2) · {e(STORY)}</div></div>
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
<div class="draw"><b>Tā měitiān hē yì píng lánlánshuǐ.</b><br>Draw a bottle of glowing blue water! Say the sentence to Dad when you're done.</div>
</section>
<section class="sheet key">
<header><div><h1>Answer key</h1><div class="sub">For Dad · Lesson {NUM}: {TITLE} (L2L2S2)</div></div></header>
{''.join(key)}
<p style="margin-top:14px">New words this session: <b>píng</b> 瓶 (counting word for bottles) · <b>duōshao</b> 多少 how many / how much · phrase <b>chī yíxià</b> 吃一下 have a bite.
Tip: <b>yī</b> changes to 4th tone before 2nd tone <b>píng</b> (<b>yì píng</b>), and to 2nd tone before 4th tone <b>xià</b> (<b>yíxià</b>).</p>
</section>
</body></html>"""

with open(sys.argv[1], "w", encoding="utf-8") as f:
    f.write(page)
print("Wrote", sys.argv[1], f"({len(page)} bytes)")
