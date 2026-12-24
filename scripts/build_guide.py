#!/usr/bin/env python3
"""docs/guide/*.md → guide.html (세팅 모음 페이지, GitHub Pages로 배포).

    python3 scripts/build_guide.py            # guide.html 생성
    python3 scripts/build_guide.py --check    # 모드 이름·링크만 검사

파일 하나가 페이지 하나입니다. 형식은 docs/guide/README.md 참고. 외부 패키지를 쓰지 않습니다.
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
esc = lambda s: html.escape(str(s), quote=True)


def inline(s):
    s = esc(s)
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
        elif ln.startswith("## "):
            out.append(f"<h3>{inline(ln[3:])}</h3>"); i += 1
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
    return "\n".join(out)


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
        if not names:
            continue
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
    bad = check(pages)
    if "--check" in sys.argv:
        sys.exit(1 if bad else 0)
    tpl = (ROOT / "src/guide_page.html").read_text(encoding="utf-8")
    nav, arts = [], []
    for g in GROUPS:
        ps = [p for p in pages if p["group"] == g]
        if not ps:
            continue
        nav.append(f'<section><h2>{esc(g)}</h2>' + "".join(
            f'<a href="#{p["id"]}" data-id="{p["id"]}"><b>{esc(p["title"])}</b><span>{esc(p["summary"])}</span>'
            f'<em class="{"act" if p["state"] in ("바꿀 것 있음", "할 일") else ""}">{esc(p["state"])}</em></a>' for p in ps) + "</section>")
    for p in pages:
        arts.append(f'<article id="p-{p["id"]}" data-k="{esc(p.get("keywords", ""))}" data-t="{esc(p["title"])}">'
                    f'<header><h2>{esc(p["title"])}</h2><p>{esc(p["summary"])}</p><p class="meta">{esc(p["group"])} · {esc(p["state"])} · {esc(p["date"])} 기준</p></header>\n{md(p["body"])}\n</article>')
    last = max(p["date"] for p in pages)
    OUT.write_text(tpl.replace("%%NAV%%", "\n".join(nav)).replace("%%ARTICLES%%", "\n".join(arts)).replace("%%DATE%%", last), encoding="utf-8")
    print(f"guide.html {OUT.stat().st_size:,} bytes, {len(pages)}쪽" + (f", 확인할 것 {bad}" if bad else ""))


if __name__ == "__main__":
    main()
