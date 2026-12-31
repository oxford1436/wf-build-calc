#!/usr/bin/env python3
"""docs/guide/*.md → guide.html (세팅 모음 페이지, GitHub Pages로 배포).

    python3 scripts/build_guide.py            # guide.html 생성
    python3 scripts/build_guide.py --check    # 모드 이름·링크만 검사

파일 하나가 페이지 하나입니다. 형식은 docs/guide/README.md 참고. 외부 패키지를 쓰지 않습니다.
무기·워프레임 페이지는 소제목 순서가 정해져 있고(FORM), 어기면 검사에서 걸립니다.
리벤 수치 범위는 data/riven_stats.json 공식으로, 리벤·모드 교체 %는 docs/community/riven_ranges/tables.json에서 자동으로 채웁니다.
"""
import html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "docs/guide", ROOT / "guide.html"
GROUPS = ["시작", "워프레임", "주무기", "보조무기", "근접", "아크건", "콘텐츠", "리벤·비교", "규칙"]
# 게임 데이터(ko.json)에 아직 없거나 팩션을 줄여 쓴 이름
EXTRA = {"리벤", "비움", "지금 그대로", "프라임드 클렌즈", "프라임드 베인", "프라임드 익스펠"}
EXTRA_PREFIX = ("코스틱 ", "센세이트 ", "킨바운드 ")
SLOT_KEYS = ("오라", "스탠스", "익실러스")
WEAPON = ("주무기", "보조무기", "근접", "아크건")
FORM = {**{g: ["쓰는 법", "리벤", "바꿀 때", "참고"] for g in WEAPON}, "워프레임": ["쓰는 법", "바꿀 때", "참고"]}   # 참고만 없어도 됨
EXTRA |= {"영상 그대로", "크랙 샷", "포커스 파이어", "오버킬"}
RS = json.loads((ROOT / "data/riven_stats.json").read_text(encoding="utf-8"))
ST, TB = RS["stats"], json.loads((ROOT / "docs/community/riven_ranges/tables.json").read_text(encoding="utf-8"))
SEP = "\u00a0· "   # 줄이 가운뎃점으로 시작하지 않게
CLS_KO = {"rifle": "소총·런처", "shotgun": "샷건", "pistol": "보조무기", "melee": "근접", "archgun": "아크건"}
FEEL = {"x_recoil": "반동이 커짐", "x_zoom": "조준 배율이 줄어듦", "x_speed": "투사체가 느려짐", "x_ammo": "탄약을 적게 가짐", "x_combodur": "연속기가 빨리 풀림", "x_range": "짧아짐",
        "x_finisher": "마무리만 약해짐", "x_slidecc": "슬라이드만 약해짐", "x_combogain": "연속기가 느리게 쌓임"}
esc = lambda s: html.escape(str(s), quote=True)


def inline(s):
    s = esc(s).replace(" · ", SEP)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)

    def link(m):
        t, u = m.group(1), m.group(2)
        return f'<a href="{u}">{t}</a>' if u.startswith("#") else f'<a href="{u}" target="_blank" rel="noopener">{t}</a>'
    return re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, s)


def parse_build(lines):
    b = {}
    for ln in lines:
        if ":" in ln:
            k, v = ln.split(":", 1)
            b[k.strip()] = v.strip()
    return b


def ko(k, cls=""):
    return ST[k].get("melee", ST[k]["ko"]) if cls == "melee" else ST[k]["ko"]


def key_of(name, cls):
    name = re.sub(r"\(.*?\)", "", name).strip()
    for k in ST:
        if name in (ko(k, cls), ST[k]["ko"]):
            return k
    raise SystemExit(f"리벤 옵션 이름 확인: {name}")


def num(k, v):
    """옵션 값 v(% 단위 크기, 부호는 이득이면 +)를 게임 표기로"""
    u = ST[k].get("unit", "%")
    v = -v if ST[k].get("inv") else v
    sign = "+" if v > 0 else "−"
    if u == "x":
        return f"×{1 + v / 100:.2f}"
    return sign + {"%": f"{abs(v):.1f}%", "m": f"{abs(v):.1f} m", "s": f"{abs(v):.1f}초", "n": f"{abs(v):.0f}"}[u]


def rng(k, cls, side="pos", form="3+1"):
    """(최저, 최고) — 최저·최고는 굴림 크기 기준"""
    base = ST[k]["base"][RS["cls"].index(cls)]
    if base is None or side == "neg" and (ST[k].get("posOnly") or ST[k].get("need") or cls == "melee" and ST[k].get("posOnlyMelee")):
        return None
    v = base * RS["disposition"] * RS["form"][form][side] * (1 if side == "pos" else -1)
    return v * RS["roll"][0], v * RS["roll"][1]


def span(k, cls, side="pos", form="3+1"):
    r = rng(k, cls, side, form)
    return f'<span class="r">{num(k, r[0])} ~ <b>{num(k, r[1])}</b></span>' if r else ""


def pct(v):
    """% 칸. 숫자 하나 또는 [낮은 값, 높은 값]"""
    if v is None:
        return '<td class="p none">–</td>'
    lo, hi = v if isinstance(v, list) else (v, v)
    mid = (lo * hi) ** .5 if lo > 0 else lo
    tone = "up" if mid >= 103 else "ok" if mid >= 97 else "mid" if mid >= 85 else "low"
    return f'<td class="p {tone}" style="--v:{min(mid, 120) / 1.2:.0f}%"><b>{lo}{f"~{hi}" if hi != lo else ""}</b></td>'


def ptable(head, rows, cls=""):
    """rows: [이름 HTML, 대신 HTML, 무리, 단단한 적]. 같은 이름이 이어지면 한 묶음으로"""
    one = [i for i in (2, 3) if any(r[i] is not None for r in rows)]   # 값이 하나도 없는 칸은 빼고 그림
    head = head[:2] + [h for i, h in zip((2, 3), head[2:]) if i in one]
    out, last = [f'<table class="pt {cls}{" one" if len(one) < 2 else ""}"><thead><tr>' + "".join(f"<th>{h}</th>" for h in head) + "</tr></thead>"], None
    for name, sub, *v in rows:
        if name != last:
            out.append(("</tbody>" if last is not None else "") + "<tbody>")
        out.append(f'<tr><th scope="row">{name if name != last else ""}</th><td class="s">{sub}</td>{"".join(pct(v[i - 2]) for i in one)}</tr>')
        last = name
    return "".join(out) + "</tbody></table>"


def cols(t):
    return ("무리", t.get("col") or "단단한 적")


def splice_html(k, cls):
    hi = rng(k, cls)
    ways = []
    for a, b in ST[k]["need"]:
        if any(ST[x]["base"][RS["cls"].index(cls)] is None for x in (a, b)):
            continue
        rows = "".join(f'<tr><th scope="row">{ko(x, cls)}</th><td data-l="긍정일 때">{span(x, cls)}</td><td data-l="부정일 때">{span(x, cls, "neg") or "부정으로 안 나옴"}</td></tr>' for x in (a, b))
        ways.append(f'<table class="ing"><thead><tr><th>재료 (둘 다 필요)</th><th>긍정일 때</th><th>부정일 때</th></tr></thead><tbody>{rows}</tbody></table>')
    return (f'<div class="splice"><h4>{ko(k, cls)} 만들기 <small>접합</small></h4>' + '<p class="or">또는</p>'.join(ways)
            + f'<p>두 재료 중 <b>하나만 최고 수치면</b> {ko(k, cls)}도 최고인 <b>{num(k, hi[1])}</b>가 됩니다. 둘 다 최저면 {num(k, hi[0])}입니다.</p></div>')


def riven_html(b):
    t = TB[b["계산"]]; cls = t["cls"]; form = b.get("형태", "3+1")
    pos = [key_of(x, cls) for x in b["목표"].split("·")] if "목표" in b else t["riv"]
    now = {}
    for x in (b.get("지금") or "").split("·"):
        m = re.match(r"\s*(.+?) ([+−-]?[\d.]+)\s*$", x)
        if m:
            now[key_of(m.group(1), cls)] = abs(float(m.group(2)))
    best2 = t["two"][0]
    two = f'긍정 2개 + 부정 1개는 가장 좋은 조합({SEP.join(ko(k, cls) for k in best2[0])})이 <b>{best2[1]:.0f}%</b>'
    o = [f'<div class="riven"><p class="form"><b>{"긍정 3 + 부정 1" if form == "3+1" else "긍정 2 + 부정 1"}</b><span>{two}, 부정 없는 긍정 3개는 <b>{t["three0"]:.0f}%</b></span></p>' if "three0" in t else
         f'<div class="riven"><p class="form"><b>긍정 3 + 부정 1</b><span>{two}</span></p>']
    o.append('<ul class="pos">')
    for k in pos:
        lo, hi = rng(k, cls, "pos", form)
        n = now.get(k)
        dot = f'<i class="dot" style="left:{max(0, min(100, (n - lo) / (hi - lo) * 100)):.0f}%"></i>' if n else ""
        o.append(f'<li><b>{ko(k, cls)}{"<small>접합</small>" if ST[k].get("need") else ""}</b><span class="lo">{num(k, lo)}</span><span class="bar">{dot}</span><span class="hi">{num(k, hi)}</span>'
                 + (f'<em>지금 {num(k, n)}</em>' if n else "") + "</li>")
    o.append("</ul>")
    lows = f'세 옵션이 전부 최저 굴림이어도 최고의 <b>{t["low"]:.0f}%</b>, 전부 중간이면 <b>{t["mid"]:.0f}%</b>입니다.'
    o.append(f'<p class="note">{lows}{" 점은 지금 리벤입니다." if now else ""}</p>')
    # 부정
    good, rare, bad = [], [], []
    for x in t["neg"]:
        k, r, a, c = x[:4]
        if rng(k, cls, "neg") is None:
            continue
        lo = min([v[0] if isinstance(v, list) else v for v in (a, c) if v is not None] or [r])
        if lo >= 98:
            (rare if ST[k].get("ips") and len(x) > 4 and x[4] < .25 else good).append(k)
        else:
            bad.append((k, a, c))
    o.append('<h4>부정 옵션 후보 <small>붙어도 처치 속도가 그대로인 것</small></h4><ul class="neg">' + "".join(
        f'<li><b>{ko(k, cls)}</b>{span(k, cls, "neg", form)}{f"<small>{FEEL[k]}</small>" if k in FEEL else ""}</li>' for k in good) + "</ul>")
    if rare:
        o.append(f'<p class="note">{SEP.join(ko(k, cls) for k in rare)}도 손해가 없지만, 이 무기에는 그 물리 피해가 적어 거의 붙지 않습니다.</p>')
    for k in pos:
        if ST[k].get("need"):
            o.append(splice_html(k, cls))
    head = cols(t)
    rows = []
    for k in pos:
        if k in t["alts"]:
            rows += [(f"{ko(k, cls)}", f'{ko(x[0], cls)}{"<small>접합</small>" if ST[x[0]].get("need") else ""}{span(x[0], cls)}', x[2], x[3]) for x in t["alts"][k]["alts"][:4]]
            rows.append((ko(k, cls), "쓸모없는 옵션", *t["alts"][k]["none"][1:]))
    o.append("<h4>긍정 옵션이 다르게 나오면 <small>위 목표를 전부 최고로 맞췄을 때 = 100</small></h4>" + ptable(["못 맞춘 옵션", "대신 붙은 옵션", *head], rows))
    if bad:
        o.append("<h4>손해 보는 부정 <small>최고 수치로 붙었을 때</small></h4>" + ptable(["부정 옵션", "수치", *head], [(ko(k, cls), span(k, cls, "neg", form) + (f"<small>{FEEL[k]}, 계산 안 함</small>" if a is None and c is None else ""), a, c) for k, a, c in bad], "flat"))
    return "".join(o) + "</div>"


def swap_html(lines):
    """무기: `계산: 키` + 직접 적은 줄 `빼는 것 -> 대신 | 무리 | 단단한 적`. 계산 결과와 같은 칸이면 직접 적은 줄이 앞에 옵니다."""
    b = {k.strip(): v.strip() for k, v in (l.split(":", 1) for l in lines if ":" in l and "->" not in l)}
    t = TB[b["계산"]] if "계산" in b else {"slots": []}
    skip = [x.strip() for x in b.get("숨김", "").split("|")]
    mine = []
    for l in lines:
        if "->" in l:
            a, rest = l.split("->", 1); c = [x.strip() for x in rest.split("|")]
            f = lambda x: None if x in ("", "–") else [int(y) for y in x.split("~")] if "~" in x else int(x)
            mine.append((a.strip(), c[0], f(c[1]), f(c[2])))
    n, rows = int(b.get("줄", 2)), []
    for slot, _, best in t["slots"]:
        if slot in skip:
            continue
        rows += [(esc(slot), inline(s), a, c) for m, s, a, c in mine if m == slot]
        rows += [(esc(slot), esc(x[0]), x[2], x[3]) for x in best if x[0] not in skip and (x[1] or 0) > 5][:n]
    known = {s[0] for s in t["slots"]}
    rows += [(esc(m), inline(s), a, c) for m, s, a, c in mine if m not in known]
    if "arc" in t and "아케인" not in skip:
        rows += [(esc(t["arc"]), esc(x[0]), x[2], x[3]) for x in t["arcs"] if x[0] not in skip][:n]
    if "noRiven" in t and "리벤" not in skip:
        rows += [("리벤이 없을 때", esc(x[0]), x[2], x[3]) for x in t["noRiven"][:n]]
    return f'<p class="note">위 세팅 = 100. 한 칸만 바꿨을 때의 {t.get("col") or "처치 속도"}(%)입니다.</p>' + ptable(["빼는 것", "대신", *([b["칸"], ""] if "칸" in b else cols(t))], rows)


def frame_mods():
    t = (ROOT / "data/frame_mods.js").read_text(encoding="utf-8")
    ms = json.JSONDecoder().raw_decode(t[t.index("WF_FRAME_MODS=") + 14:])[0]
    return {re.sub(r"\s+", "", m["ko"]): m["stats"] for m in ms}


FM = frame_mods()
FSTAT = [("str", "위력"), ("dur", "지속"), ("rng", "거리"), ("eff", "효율"), ("cast", "시전 속도")]


def fswap_html(lines):
    """워프레임: `빼는 것 -> 대신 | 달라지는 것`. 능력치 변화는 모드 데이터로 계산합니다."""
    rows = []
    for l in lines:
        if "->" not in l:
            continue
        a, rest = [x.strip() for x in l.split("->", 1)]
        c = [x.strip() for x in rest.split("|")]
        clean = lambda s: [FM.get(re.sub(r"\s+", "", re.sub(r"\(.*?\)", "", x))) for x in s.split("+")]
        A, B = clean(a), clean(c[0])
        d, memo = [], c[1] if len(c) > 1 else ""
        m = re.match(r"\[(.+?)\]\s*(.*)", memo)
        if m:   # 세트 효과처럼 모드 데이터의 합으로 안 나오는 값은 [ ] 안에 직접 적음
            memo = m.group(2)
            d = [f'<span class="{"minus" if "−" in x else "plus"}">{esc(x.strip())}</span>' for x in m.group(1).split("·")]
        elif None not in A + B:
            for k, n in FSTAT:
                v = round(100 * (sum(x.get(k, 0) for x in B) - sum(x.get(k, 0) for x in A)))
                if v:
                    d.append(f'<span class="{"plus" if v > 0 else "minus"}">{n} {"+" if v > 0 else "−"}{abs(v)}</span>')
        rows.append(f'<tr><th scope="row">{inline(a)}</th><td class="s" data-l="대신">{inline(c[0])}</td><td class="d" data-l="능력치">{"".join(d) or "–"}</td><td data-l="달라지는 것">{inline(memo)}</td></tr>')
    return '<table class="ft fs"><thead><tr><th>빼는 것</th><th>대신</th><th>능력치</th><th>달라지는 것</th></tr></thead><tbody>' + "".join(rows) + "</tbody></table>"


def ranges_html():
    """리벤 페이지: 모든 옵션의 최저~최고"""
    out = []
    for side, title in (("pos", "긍정일 때"), ("neg", "부정일 때")):
        rows = []
        for k in ST:
            if ST[k].get("need") and side == "neg":
                continue
            cs = [span(k, c, side) for c in RS["cls"]]
            if ST[k].get("negOnly") and side == "pos":
                cs = [""] * 5
            if any(cs):
                name = ko(k) + (f' ({ko(k, "melee")})' if "melee" in ST[k] and ko(k, "melee") != ko(k) else "")
                rows.append(f'<tr><th scope="row">{name}{"<small>접합</small>" if ST[k].get("need") else ""}</th>' + "".join(f"<td>{c or '–'}</td>" for c in cs) + "</tr>")
        out.append(f'<h4>{title}</h4><div class="scroll"><table class="rt"><thead><tr><th>옵션</th>' + "".join(f"<th>{CLS_KO[c]}</th>" for c in RS["cls"]) + "</tr></thead><tbody>" + "".join(rows) + "</tbody></table></div>")
    return "".join(out)


def splices_html():
    rows = []
    for k in ST:
        if ST[k].get("need"):
            rows.append(f'<tr><th scope="row">{ko(k)}</th><td>' + "<br>".join(f"{ko(a)} + {ko(b)}" for a, b in ST[k]["need"]) + "</td></tr>")
    return '<table class="two"><thead><tr><th>만들 옵션</th><th>재료</th></tr></thead><tbody>' + "".join(rows) + "</tbody></table>"


PAGES = []


def targets_html():
    """리벤 페이지: 무기 페이지의 리벤 블록을 모은 표"""
    rows = []
    for p in PAGES:
        for blk in re.findall(r"```riven\n(.*?)```", p["body"], re.S):
            b = parse_build(blk.split("\n")); t = TB[b["계산"]]; cls = t["cls"]
            pos = [key_of(x, cls) for x in b["목표"].split("·")] if "목표" in b else t["riv"]
            neg = [ko(x[0], cls) for x in t["neg"] if rng(x[0], cls, "neg") and min([v[0] if isinstance(v, list) else v for v in x[2:4] if v is not None] or [x[1]]) >= 98 and not (ST[x[0]].get("ips") and len(x) > 4 and x[4] < .25)]
            st = b.get("상태") or ("쓰는 중" if "지금" in b else "없음")
            rows.append(f'<tr><th scope="row"><a href="#{p["id"]}">{esc(b.get("이름") or t["w"])}</a></th><td data-l="목표">{SEP.join(ko(k, cls) for k in pos)}</td><td data-l="괜찮은 부정">{SEP.join(neg)}</td><td data-l="지금 리벤">{esc(st)}</td></tr>')
    return '<table class="ft"><thead><tr><th>무기</th><th>목표 (긍정 3)</th><th>괜찮은 부정 (1)</th><th>지금 리벤</th></tr></thead><tbody>' + "".join(rows) + "</tbody></table>"


def build_html(b):
    def chip(v):
        new = v.startswith("*")
        v = v.lstrip("*").strip()
        m = re.match(r"(.+?) (\(.+\))$", v)
        name, sub = (m.group(1), m.group(2)[1:-1]) if m else (v, "")
        return new, name, sub

    def cell(v, tag=""):
        new, name, sub = chip(v)
        return (f'<li class="{"new" if new else ""}" data-m="{esc(name)}">' + (f"<i>{tag}</i>" if tag else "")
                + f"<b>{esc(name)}</b>" + (f"<small>{esc(sub)}</small>" if sub else "") + "</li>")
    out = [f'<figure class="build"><figcaption><strong>{esc(b.get("이름", "세팅"))}</strong>'
           '<button type="button" class="copy">글로 복사</button></figcaption>']
    top = [(k, b[k]) for k in SLOT_KEYS if k in b]
    if top:
        out.append('<ul class="top">' + "".join(cell(v, k) for k, v in top) + "</ul>")
    if "모드" in b:
        mods = [m.strip() for m in b["모드"].split("|")]
        out.append('<ol class="mods">' + "".join(cell(m, str(i + 1)) for i, m in enumerate(mods)) + "</ol>")
    rows = []
    if "능력치" in b:
        ps = [re.match(r"(무기고 표시 )?(위력|지속|거리|효율|시전 속도|에너지)( 약)? ([+\d.%]+)(?: (\(.+\)))?$", x.strip()) for x in b["능력치"].split("·")]
        if all(ps):
            out.append('<ul class="stats">' + "".join(f'<li><i>{m.group(2)}</i><b>{(m.group(3) or "").strip()}{" " if m.group(3) else ""}{m.group(4)}{"" if "%" in m.group(4) or m.group(2) == "에너지" else "%"}</b>{f"<small>{esc(m.group(5)[1:-1])}</small>" if m.group(5) else ""}</li>' for m in ps) + "</ul>")
            b = {k: v for k, v in b.items() if k != "능력치"}
    for k, v in b.items():
        if k in ("이름", "모드") or k in SLOT_KEYS:
            continue
        parts = []
        for p in v.split("|"):
            p = p.strip()
            parts.append(f"<mark>{inline(p[1:])}</mark>" if p.startswith("*") else inline(p))
        rows.append(f"<div><dt>{esc(k)}</dt><dd>{' + '.join(parts) if k == '아케인' else ' · '.join(parts)}</dd></div>")
    if rows:
        out.append("<dl>" + "".join(rows) + "</dl>")
    return "".join(out) + "</figure>"


def md(text):
    L, out, i = text.split("\n"), [], 0
    while i < len(L):
        ln = L[i]
        if ln.startswith("```build"):
            j = i + 1
            while not L[j].startswith("```"):
                j += 1
            out.append(build_html(parse_build(L[i + 1:j])))
            i = j + 1
        elif ln.startswith("```"):
            j = i + 1
            while not L[j].startswith("```"):
                j += 1
            kind, blk = ln[3:].strip(), L[i + 1:j]
            out.append({"riven": lambda: riven_html(parse_build(blk)), "swap": lambda: swap_html(blk), "frameswap": lambda: fswap_html(blk), "riven-ranges": ranges_html, "riven-splices": splices_html, "riven-targets": targets_html}[kind]())
            i = j + 1
        elif ln.startswith("## "):
            t = ln[3:].strip()
            out.append(f'</section><section data-s="{esc(t)}"><h3>{inline(t)}</h3>'); i += 1
        elif m := re.match(r"!\[([^\]]+)\]\(([^)\s]+)\)$", ln):
            assert (ROOT / m[2]).exists(), f"그림 없음: {m[2]}"
            out.append(f'<figure class="pic"><a href="{m[2]}" target="_blank" rel="noopener"><img src="{m[2]}" alt="{esc(m[1])}" loading="lazy"></a><figcaption>{inline(m[1])}</figcaption></figure>'); i += 1
        elif ln.startswith("### "):
            out.append(f"<h4>{inline(ln[4:])}</h4>"); i += 1
        elif ln.startswith("|"):
            rows = []
            while i < len(L) and L[i].startswith("|"):
                rows.append([c.strip() for c in L[i].strip().strip("|").split("|")]); i += 1
            head, body = rows[0], rows[2:]
            wide = len(head) > 3 or max(len(c) for r in body for c in r) > 34 and len(head) > 2
            num = len(head) > 3 and max(len(c.replace("*", "")) for r in body for c in r[1:]) <= 13
            out.append(f'<div class="scroll"><table class="{"num" if num else "stack" if wide else ""}"><thead><tr>' + "".join(f"<th>{inline(c)}</th>" for c in head)
                       + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f'<td data-l="{esc(re.sub(r"[*]", "", h))}">{inline(c)}</td>' for h, c in zip(head, r)) + "</tr>" for r in body)
                       + "</tbody></table></div>")
        elif re.match(r"(- |\d+\. )", ln):
            tag = "ul" if ln.startswith("- ") else "ol"
            items = []
            while i < len(L) and re.match(r"- " if tag == "ul" else r"\d+\. ", L[i]):
                items.append("<li>" + inline(re.sub(r"^(- |\d+\. )", "", L[i])) + "</li>"); i += 1
            out.append(f'<{tag} class="txt">' + "".join(items) + f"</{tag}>")
        elif ln.strip():
            cls = ' class="src"' if re.match(r"(기록|출처):", ln) else ""
            out.append(f"<p{cls}>{inline(ln)}</p>"); i += 1
        else:
            i += 1
    return '<section data-s="세팅">' + "\n".join(out) + "</section>"


def load():
    pages = []
    for f in sorted(SRC.glob("*.md")):
        if f.name == "README.md":
            continue
        _, head, body = f.read_text(encoding="utf-8").split("---\n", 2)
        m = {k.strip(): v.strip() for k, v in (l.split(":", 1) for l in head.strip().split("\n"))}
        m.update(id=f.stem, body=body)
        assert m["group"] in GROUPS, f"{f.name}: group {m['group']}"
        pages.append(m)
    pages.sort(key=lambda m: (GROUPS.index(m["group"]), int(m["order"])))
    return pages


def known_names():
    names = set()
    raw = ROOT / "data/raw/ko.json"
    if raw.exists():
        names = {re.sub(r"\s+", "", v.get("name") or "") for v in json.loads(raw.read_text(encoding="utf-8")).values()}
    return names


def check(pages):
    ids, names, bad = {p["id"] for p in pages}, known_names(), 0
    for p in pages:
        for t in re.findall(r"\]\(#([^)]+)\)", p["body"]):
            if t not in ids:
                print(f"없는 링크  {p['id']}: #{t}"); bad += 1
        want = FORM.get(p["group"])
        if want and p.get("kind") != "부록":
            got = re.findall(r"^## (.+)$", p["body"], re.M)
            if [x for x in got if x in want] != [x for x in want if x in got] or set(want) - {"참고"} - set(got) or set(got) - set(want):
                print(f"형식 확인  {p['id']}: {' → '.join(got)} (기준 {' → '.join(want)})"); bad += 1
            if not re.search(r"^```build", p["body"].strip().split("\n## ")[0], re.M):
                print(f"형식 확인  {p['id']}: 세팅 카드가 첫 소제목보다 앞에 있어야 합니다"); bad += 1
            if p["group"] in WEAPON and "```riven" not in p["body"] and "리벤을 끼울 수 없" not in p["body"]:
                print(f"형식 확인  {p['id']}: 리벤 블록이 없습니다"); bad += 1
        if not names:
            continue
        for blk in re.findall(r"```(?:frame)?swap\n(.*?)```", p["body"], re.S):
            for l in blk.split("\n"):
                if "->" in l:
                    for x in re.split(r"->|(?<!\S)\+(?!\S)", re.sub(r"-> 위의 .*", "", l.split("|")[0])):
                        x = re.sub(r"\(.*?\)", "", x).strip(" *")
                        if x and x not in EXTRA and not x.startswith(EXTRA_PREFIX) and not re.search(r"샤드|헬민스|리벤|세팅|위력|지속", x) and re.sub(r"\s+", "", x) not in names:
                            print(f"이름 확인  {p['id']}: {x}"); bad += 1
        for blk in re.findall(r"```build\n(.*?)```", p["body"], re.S):
            b = parse_build(blk.split("\n"))
            xs = [x for k in ("오라", "익실러스", "모드", "아케인", "스탠스") if k in b for x in b[k].split("|")]
            for x in re.split(r"[·|]", "|".join(xs)):
                x = re.sub(r"\(.*?\)", "", x).strip(" *")
                if x and x not in EXTRA and not x.startswith(EXTRA_PREFIX) and re.sub(r"\s+", "", x) not in names:
                    print(f"이름 확인  {p['id']}: {x}"); bad += 1
    return bad


def main():
    pages = load()
    PAGES[:] = pages
    bad = check(pages)
    if "--check" in sys.argv:
        sys.exit(1 if bad else 0)
    tpl = (ROOT / "src/guide_page.html").read_text(encoding="utf-8")
    nav, arts = [], []
    for g in GROUPS:
        ps = [p for p in pages if p["group"] == g]
        if not ps:
            continue
        nav.append(f'<section data-g="{esc(g)}"><h2>{esc(g)}</h2>' + "".join(
            f'<a href="#{p["id"]}" data-id="{p["id"]}"><b>{esc(p["title"])}</b><span>{esc(p["summary"])}</span>'
            f'<em class="{"act" if p["state"] in ("바꿀 것 있음", "할 일") else ""}">{esc(p["state"])}</em></a>' for p in ps) + "</section>")
    for p in pages:
        body = md(p["body"])
        secs = [t for t in re.findall(r'<section data-s="([^"]*)">', body)]
        if not re.search(r'<section data-s="세팅">\s*<figure', body):
            body = body.replace('data-s="세팅"', 'data-s="처음"', 1); secs[0] = "처음"
        toc = ('<nav class="toc" aria-label="이 페이지 차례">' + "".join(f'<button type="button" data-to="{t}">{re.sub(r" *[(].*", "", t)}</button>' for t in secs) + "</nav>") if len(secs) > 2 else ""
        act = p["state"] in ("바꿀 것 있음", "할 일")
        arts.append(f'<article id="p-{p["id"]}" data-k="{esc(p.get("keywords", ""))}" data-t="{esc(p["title"])}">'
                    f'<header><p class="meta">{esc(p["group"])} · {esc(p["date"])} 기준</p><h2>{esc(p["title"])}<span class="state{" act" if act else ""}">{esc(p["state"])}</span></h2><p class="lead">{esc(p["summary"])}</p></header>{toc}\n{body}\n</article>')
    last = max(p["date"] for p in pages)
    OUT.write_text(tpl.replace("%%NAV%%", "\n".join(nav)).replace("%%ARTICLES%%", "\n".join(arts)).replace("%%DATE%%", last), encoding="utf-8")
    print(f"guide.html {OUT.stat().st_size:,} bytes, {len(pages)}쪽" + (f", 확인할 것 {bad}" if bad else ""))


if __name__ == "__main__":
    main()
