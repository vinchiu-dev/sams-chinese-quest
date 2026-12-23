"""Build the printable worksheet HTML for one Chinese lesson (black & white, one-sided Letter)."""
import html, sys

NUM, TITLE, STORY = "10", "Too Busy to Sleep", "Nǐ māma zhēn máng!"

# Part A: circle the meaning. (pinyin, hanzi-for-key, [options], correct index)
A = [
    ("shíjiān", "时间", ["water", "time", "tired"], 1),
    ("méiyǒu", "没有", ["don't have", "really", "every day"], 0),
    ("búyòng", "不用", ["go home", "busy", "don't need to"], 2),
    ("kàn yíxià", "看一下", ["take a sip", "have a look", "go to sleep"], 1),
    ("zhēn dà", "真大", ["really big!", "so many!", "very tired"], 0),
    ("zhēn duō", "真多", ["no time", "really big!", "so many!"], 2),
    ("lánsè de shuǐ", "蓝色的水", ["red apple", "blue water", "green potion"], 1),
    ("shuìjiào", "睡觉", ["sleep", "work", "morning"], 0),
]

# Part B: circle the right Chinese sentence for the English.
B = [
    ("She has no time to sleep.", "她没有时间睡觉。",
     ["Tā hěn máng.", "Tā méiyǒu shíjiān shuìjiào.", "Tā měitiān shuìjiào."], 1),
    ("Your mom is really busy!", "你妈妈真忙！",
     ["Nǐ māma zhēn máng!", "Nǐ māma zhēn dà!", "Nǐ māma máng ma?"], 0),
    ("You don't need to go to school tomorrow.", "你明天不用去学校。",
     ["Nǐ míngtiān qù xuéxiào.", "Nǐ jīntiān méiyǒu shíjiān.", "Nǐ míngtiān búyòng qù xuéxiào."], 2),
    ("I don't have time to play games today.", "我今天没有时间玩游戏。",
     ["Wǒ jīntiān méiyǒu shíjiān wán yóuxì.", "Wǒ xiǎng huíjiā wán yóuxì.", "Wǒ jīntiān búyòng shuìjiào."], 0),
]

# Part C: circle the English that matches the Chinese sentence.
C = [
    ("Tā měitiān hē lánsè de shuǐ, búyòng shuìjiào.", "她每天喝蓝色的水，不用睡觉。",
     ["She drinks green water when she is tired.",
      "She drinks blue water every day, so she doesn't need to sleep.",
      "She goes to sleep at nine every day."], 1),
    ("Bàba, nǐ kàn yíxià wǒ de zhīzhū! Zhēn dà!", "爸爸，你看一下我的蜘蛛！真大！",
     ["Dad, have a look at my tarantula! It's really big!",
      "Dad, my tarantula isn't busy.",
      "Dad, do you have time?"], 0),
]

# Part D: circle the word that fits in the blank.
D = [
    ("Tā méiyǒu ______ shuìjiào.", "She has no time to sleep.", ["shíjiān", "lánsè", "zǎofàn"], 0, "时间"),
    ("Nǐ ______ yíxià!", "Have a look!", ["hē", "kàn", "qù"], 1, "看"),
    ("Nǐ māma ______ máng!", "Your mom is REALLY busy!", ["zhēn", "méiyǒu", "bù"], 0, "真"),
    ("Wǒ ______ xiǎogǒu.", "I don't have a puppy.", ["búyòng", "méiyǒu", "zhēn"], 1, "没有"),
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
header .sub {{ font-size: 12pt; }}
.name {{ font-size: 12pt; text-align: right; line-height: 1.9; }}
h2 {{ font-size: 14pt; margin: 10px 0 4px; padding: 3px 10px; border: 2px solid #000; border-radius: 8px; display: inline-block; }}
h2 small {{ font-weight: 400; font-size: 11pt; }}
.n {{ display: inline-block; width: 26px; height: 26px; border: 2px solid #000; border-radius: 50%; text-align: center; line-height: 22px; font-size: 12pt; font-weight: 700; margin-right: 10px; flex: none; }}
.py {{ font-weight: 700; }}
.big {{ font-size: 16.5pt; min-width: 165px; display: inline-block; }}
.arow, .drow {{ display: flex; align-items: center; padding: 4px 0; border-bottom: 1px dashed #999; }}
.opts {{ display: flex; gap: 10px; margin-left: auto; }}
.opt {{ border: 1.5px solid #000; border-radius: 22px; padding: 3px 12px; font-size: 12.5pt; white-space: nowrap; }}
.opt b, .sopt b {{ font-size: 10pt; margin-right: 3px; }}
.brow {{ padding: 4px 0 6px; border-bottom: 1px dashed #999; }}
.q {{ display: flex; align-items: center; margin-bottom: 5px; }}
.stack {{ display: flex; flex-wrap: wrap; gap: 6px 8px; margin-left: 36px; }}
.col {{ flex-direction: column; }}
.sopt {{ border: 1.5px solid #000; border-radius: 14px; padding: 2px 12px; font-size: 12.5pt; align-self: flex-start; }}
.drow .hint {{ font-size: 11.5pt; }}
.drow .opt {{ font-weight: 700; }}
.tip {{ font-size: 11.5pt; margin: 2px 0 4px; }}
.draw {{ border: 2px dashed #000; border-radius: 12px; height: 1.2in; margin-top: 8px; padding: 8px 12px; font-size: 12pt; }}
.stars {{ font-size: 12pt; margin-top: 10px; text-align: center; }}
.key {{ font-size: 11.5pt; }}
.key h3 {{ font-size: 12.5pt; margin: 12px 0 4px; }}
.key ol {{ margin: 0; padding-left: 22px; }}
.key li {{ margin: 2px 0; }}
@media screen {{ body {{ background: #eee; }} .sheet {{ background: #fff; max-width: 8.5in; margin: 16px auto; padding: 0.45in 0.55in; }}
  .printbtn {{ display: block; margin: 12px auto; font: inherit; padding: 8px 20px; }} }}
@media print {{ .printbtn {{ display: none; }} }}
</style></head><body>
<button class="printbtn" onclick="window.print()">🖨️ Print</button>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · {e(STORY)}</div></div>
<div class="name">Name: ____________________<br>Date: ____________________</div></header>
<h2>Part 1 · Circle the meaning <small>(circle A, B or C)</small></h2>
{a_rows}
<h2>Part 2 · Circle the right Chinese <small>(say it out loud first!)</small></h2>
{b_rows}
</section>
<section class="sheet">
<header><div><h1>{TITLE}</h1><div class="sub">Chinese Lesson {NUM} · page 2</div></div><div class="name">⭐ Stars: ______</div></header>
<h2>Part 3 · Circle the right English</h2>
{c_rows}
<h2>Part 4 · Circle the missing word <small>(it fits in the blank)</small></h2>

{d_rows}
<h2>Part 5 · Draw it!</h2>
<div class="draw"><b>Tā měitiān hē lánsè de shuǐ, búyòng shuìjiào.</b><br>Draw Mom drinking her blue water. Say the sentence to Dad when you're done!</div>
</section>
<section class="sheet key">
<header><div><h1>Answer key</h1><div class="sub">For Dad · Lesson {NUM}: {TITLE}</div></div></header>
{''.join(key)}
<p style="margin-top:14px">New words this lesson: shíjiān 时间 time · méiyǒu 没有 don't have · búyòng 不用 don't need to · yíxià 一下 (after a verb) a quick… · zhēn dà 真大 really big · zhēn duō 真多 so many.
Tip: yí and bú change tone before a 4th-tone syllable (yíxià, búyòng).</p>
</section>
</body></html>"""
open(sys.argv[1], "w", encoding="utf-8").write(page)
