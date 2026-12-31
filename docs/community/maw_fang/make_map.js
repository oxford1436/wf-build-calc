// 아귀 먹이 발판 지도와 발판 그림. node make_map.js <윤곽 폴더> <출력 폴더>
// 발판·이동 지점 좌표는 위키 Map:Duviri 표식(fishing · blinkpad). 석상 그림이 없는 blinkpad (1916, 1442)는 뺌.
// 윤곽(all·z1·z2.jpg)은 저장소에 넣지 않습니다. 위키 Maw Fang 문서의 지도(4000px)를 허공(검정)·땅(회색)·물(흰색)로만 나눠 872px로 담은 화면입니다.
//   허공: 바탕색 (53,56,62)과 차이 9 이하 / 물: 초록 - 빨강 > 6 이고 파랑 - 빨강 > 2 / 나머지는 땅
//   범위(왼쪽 위 x, y, 폭): all 0,0,4000 / z1 1400,1100,800 / z2 1130,2200,850
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [src, out] = process.argv.slice(2);
const uri = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(src, f)).toString("base64");
const PADS = [[1532, 1387], [1875, 2682], [1959, 2276], [2045, 2470], [1638, 2497], [517, 2262], [366, 1813], [1266, 1584], [2256, 1726], [2445, 1348], [2777, 1628], [3159, 1592], [2836, 415], [1370, 2690], [1550, 2687]];
const BLINK = [[1787, 2763], [1223, 3011], [1612, 3419], [301, 3081], [590, 2457], [998, 2014], [1203, 2485], [1523, 2322], [1609, 1785], [1241, 1362], [490, 734], [2672, 1533], [3368, 1378], [3039, 934], [2876, 534], [3328, 364], [1843, 1368], [2005, 501]];
const page = async ({ imgs, PADS, BLINK }) => {
  const FONT = (s, w = 700) => `${w} ${s}px "Noto Sans KR","Malgun Gothic",sans-serif`;
  const SEA = [15, 47, 53], LAND = [43, 106, 114], WATER = [120, 200, 214], INK = "#0f2f35";
  const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  // 세 색 윤곽 → 부드러운 지도. blur는 원본 픽셀 기준
  const terrain = (img, W, H, sx, sy, sw, sh, blur) => {
    const n = 872, a = mk(n, n), g = a.getContext("2d"); g.drawImage(img, 0, 0, n, n, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data, k = W / sw;
    const cls = [0, 1, 2].map((q) => { const c = mk(n, n), x = c.getContext("2d"), o = x.createImageData(n, n); for (let i = 0; i < d.length; i += 4) { const v = d[i] < 64 ? 0 : d[i] > 192 ? 2 : 1; o.data[i] = o.data[i + 1] = o.data[i + 2] = v === q ? 255 : 0; o.data[i + 3] = 255; } x.putImageData(o, 0, 0);
      const b = mk(W, H), y = b.getContext("2d"); y.filter = `blur(${blur * k}px)`; y.imageSmoothingQuality = "high"; y.drawImage(c, sx, sy, sw, sh, 0, 0, W, H); return y.getImageData(0, 0, W, H).data; });
    const r = mk(W, H), y = r.getContext("2d"), o = y.createImageData(W, H);
    for (let i = 0; i < o.data.length; i += 4) { const v = cls[0][i] * 0.8, l = cls[1][i], w = cls[2][i] * 1.35; const c = v >= l && v >= w ? SEA : w > l ? WATER : LAND; o.data[i] = c[0]; o.data[i + 1] = c[1]; o.data[i + 2] = c[2]; o.data[i + 3] = 255; }
    y.putImageData(o, 0, 0); return r;
  };
  const dot = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = r / 4; g.strokeStyle = INK; g.stroke(); };
  const sq = (g, x, y, r) => { g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = r / 3; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.strokeRect(x - r, y - r, 2 * r, 2 * r); };
  const num = (g, x, y, r, t) => { dot(g, x, y, r, "#ffd34d"); g.fillStyle = INK; g.font = FONT(r * 1.25, 800); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y + r * 0.06); };
  const tag = (g, x, y, t, s, { side = "r", bg = INK, fg = "#fff" } = {}) => { g.font = FONT(s); const w = g.measureText(t).width, p = s * 0.45, bx = side === "r" ? x : side === "l" ? x - w - 2 * p : x - w / 2 - p; g.fillStyle = bg; g.beginPath(); g.roundRect(bx, y - s * 0.8, w + 2 * p, s * 1.6, s * 0.35); g.fill(); g.fillStyle = fg; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(t, bx + p, y + s * 0.06); };
  const bolt = (g, x, y, r) => { dot(g, x, y, r, "#ff8a5c"); g.fillStyle = INK; g.beginPath(); [[0.15, -0.65], [-0.4, 0.12], [-0.03, 0.12], [-0.15, 0.65], [0.4, -0.12], [0.03, -0.12]].forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](x + a * r, y + b * r)); g.fill(); };
  const [all, z1, z2] = await Promise.all(imgs.map(load));
  const out = {};
  { // 전체 지도: 위키 좌표 x 40..3960, y(위에서) 120..3880
    const W = 1560, k = W / 3920, H = Math.round(3760 * k), q = 872 / 4000, c = mk(W, H), g = c.getContext("2d");
    g.drawImage(terrain(all, W, H, 40 * q, 120 * q, 3920 * q, 3760 * q, 1.3), 0, 0);
    const P = ([x, y]) => [(x - 40) * k, (4000 - y - 120) * k];
    g.fillStyle = "#cfe6e8"; g.font = FONT(21, 600); g.textAlign = "center"; g.textBaseline = "middle";
    for (const [t, x, y] of [["Thrax Gardens", 1036, 3225], ["Farbreeze Hamlet", 1215, 2930], ["Royalstead Pastures", 640, 2790], ["Mathila's Farm", 960, 1900], ["Castle Town", 520, 960], ["Watershed Hamlet", 1600, 1660], ["Kullervo's Hold", 1780, 640], ["Throneguard Barracks", 3080, 1210], ["Fort Wyrmsoul", 2800, 820]]) g.fillText(t, ...P([x, y]));
    BLINK.forEach((p) => sq(g, ...P(p), 7)); PADS.forEach((p) => dot(g, ...P(p), 11, "#ff5d8f"));
    let [x, y] = P(PADS[1]); num(g, x, y, 25, "1"); tag(g, x + 34, y, "Lunaro Court 앞 (추천)", 28, { bg: "#ffd34d", fg: INK });
    [x, y] = P(PADS[0]); num(g, x, y, 25, "2"); tag(g, x + 34, y + 4, "Moirai Crossing 동쪽 호수", 28);
    const L = 830; g.textAlign = "left"; g.fillStyle = "#fff"; g.font = FONT(50, 800); g.fillText("아귀 먹이 발판 지도", L, 90);
    dot(g, L + 14, 160, 13, "#ff5d8f"); sq(g, L + 14, 205, 10); g.fillStyle = "#fff"; g.font = FONT(28, 600); g.fillText("먹이 먹이기 발판 (15곳)", L + 42, 162); g.fillText("빠른 이동 지점", L + 42, 207);
    g.fillStyle = "#ffd34d"; g.fillText("한 곳에서 계속 반복하면 됩니다", L, 256);
    out.map = c.toDataURL();
  }
  { // 확대 두 칸
    const N = 770, HD = 74, c = mk(1560, N + HD), g = c.getContext("2d"); g.fillStyle = INK; g.fillRect(0, 0, 1560, N + HD);
    const pane = (ox, img, x0, yTop, span, full, title, n) => { const q = 872 / full.span, k = N / span; g.save(); g.beginPath(); g.rect(ox, HD, N, N); g.clip(); g.drawImage(terrain(img, N, N, (x0 - full.x) * q, (full.y - yTop) * q, span * q, span * q, 3.2), ox, HD); g.restore(); num(g, ox + 32, 37, 25, n); g.fillStyle = "#fff"; g.font = FONT(32, 800); g.textAlign = "left"; g.fillText(title, ox + 70, 39); return ([x, y]) => [ox + (x - x0) * k, HD + (yTop - y) * k]; };
    let P = pane(0, z1, 1590, 2880, 480, { x: 1400, y: 2900, span: 800 }, "Lunaro Court 앞 (추천)", "1");
    let a = P([1787, 2763]), b = P([1875, 2682]), t = P([1802, 2605]);
    g.strokeStyle = "#ffd34d"; g.lineWidth = 6; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...t); g.stroke(); g.setLineDash([]);
    sq(g, ...a, 15); tag(g, a[0] - 28, a[1], "빠른 이동 지점", 27, { side: "l" });
    dot(g, ...b, 24, "#ff5d8f"); tag(g, b[0] + 38, b[1], "발판", 32, { bg: "#ff5d8f", fg: "#fff" });
    bolt(g, ...t, 26); tag(g, t[0] - 38, t[1], "발전기 탑 (저장용)", 27, { side: "l", bg: "#ff8a5c", fg: INK });
    { const s = P([1925, 2800]); tag(g, s[0], s[1], "Lunaro Court 경기장", 24, { side: "c", bg: "rgba(15,47,53,.75)", fg: "#cfe6e8" }); const o = P([1879, 2448]); tag(g, o[0], o[1], "Orion Tower", 24, { side: "c", bg: "rgba(43,106,114,1)", fg: "#cfe6e8" }); }
    P = pane(790, z2, 1180, 1740, 720, { x: 1130, y: 1800, span: 850 }, "Moirai Crossing 동쪽 호수", "2");
    a = P([1241, 1362]); b = P([1532, 1387]);
    g.strokeStyle = "#ffd34d"; g.lineWidth = 6; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]);
    sq(g, ...a, 15); tag(g, a[0] - 24, a[1] + 46, "Moirai Crossing 이동 지점", 25); dot(g, ...b, 24, "#ff5d8f"); tag(g, b[0] - 34, b[1] - 34, "발판", 32, { side: "l", bg: "#ff5d8f", fg: "#fff" });
    { const s = P([1843, 1368]); sq(g, ...s, 15); tag(g, s[0] + 20, s[1] + 46, "Fair Shores 이동 지점", 25, { side: "l" }); }
    { const s = P([1745, 1492]); tag(g, s[0], s[1], "The Agora", 24, { side: "c", bg: "rgba(15,47,53,.75)", fg: "#cfe6e8" }); }
    out.spot = c.toDataURL();
  }
  { // 발판 그림
    const W = 1200, H = 640, c = mk(W, H), g = c.getContext("2d");
    const G = (x0, y0, x1, y1, ...s) => { const r = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([o, v]) => r.addColorStop(o, v)); return r; };
    g.fillStyle = G(0, 0, 0, H, [0, "#6f7a6a"], [1, "#4a4c45"]); g.fillRect(0, 0, W, H);
    let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() > 0.5 ? `rgba(255,255,235,${R() * 0.07})` : `rgba(20,25,20,${R() * 0.1})`; g.beginPath(); g.ellipse(R() * W, R() * H, 4 + R() * 26, 2 + R() * 9, R(), 0, 7); g.fill(); }
    const cx = 470, cy = 285, E = (r, y = cy, f = 0.5) => { g.beginPath(); g.ellipse(cx, y, r, r * f, 0, 0, 7); };
    g.save(); g.filter = "blur(18px)"; g.fillStyle = "rgba(0,0,0,.55)"; E(365, cy + 105, 0.48); g.fill(); g.restore();
    E(350, cy + 78); g.fillStyle = "#33483f"; g.fill();
    E(350, cy + 66); g.fillStyle = G(cx - 350, 0, cx + 350, 0, [0, "#4d6a5d"], [0.35, "#8fb0a0"], [0.6, "#7a9b8b"], [1, "#3d5449"]); g.fill();
    for (let i = 0; i < 15; i++) { const a = Math.PI * (0.05 + (0.9 * i) / 14), co = Math.cos(a), si = Math.sin(a), p = (r, dy) => [cx + r * co, cy + dy + r * 0.5 * si]; const [x1, y1] = p(277, 14), [x2, y2] = p(328, 52), nx = 15 * Math.abs(si) + 4; g.strokeStyle = "#2f463c"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(x1 - nx, y1); g.quadraticCurveTo(x2 - nx, y2 + 9, x2, y2 + 9); g.quadraticCurveTo(x2 + nx, y2 + 9, x1 + nx, y1); g.stroke(); }
    E(262); g.fillStyle = "#86a596"; g.fill(); g.lineWidth = 6; g.strokeStyle = "#c5a456"; g.stroke();
    g.save(); g.shadowColor = "#eafff6"; g.shadowBlur = 38; E(228); g.fillStyle = "#fbfffb"; g.fill(); g.restore();
    E(176); g.fillStyle = "#6f9484"; g.fill(); g.lineWidth = 5; g.strokeStyle = "#c5a456"; g.stroke();
    E(132); g.lineWidth = 4; g.strokeStyle = "#4b6a5c"; g.stroke();
    for (const a of [0.3, 1.87, 3.44, 5.01]) { g.strokeStyle = "#d9b75f"; g.lineWidth = 13; g.lineCap = "butt"; g.beginPath(); g.moveTo(cx + 150 * Math.cos(a), cy + 75 * Math.sin(a)); g.lineTo(cx + 218 * Math.cos(a), cy + 109 * Math.sin(a)); g.stroke(); }
    E(84); g.fillStyle = "#b8974a"; g.fill(); E(70); g.fillStyle = "#5f8474"; g.fill(); E(44); g.fillStyle = "#c9a958"; g.fill(); E(30); g.fillStyle = "#48665a"; g.fill();
    const call = (x, y, tx, ty, t) => { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); dot(g, x, y, 8, "#ffd34d"); tag(g, tx, ty, t, 27); };
    call(cx + 190, cy - 52, 800, 130, "하얗게 빛나는 고리"); call(cx + 183, cy + 27, 850, 275, "금색 장식 네 개"); call(cx + 268, cy + 96, 800, 430, "청록색 둥근 받침, U자 무늬");
    g.fillStyle = "#fff"; g.font = FONT(24, 600); g.textAlign = "left"; g.fillText("이해를 돕는 그림입니다 (게임 화면 아님)", 28, H - 30);
    out.pad = c.toDataURL("image/webp", 0.86);
  }
  return out;
};
(async () => { const b = await chromium.launch(), p = await b.newPage(); const o = await p.evaluate(page, { imgs: ["all.jpg", "z1.jpg", "z2.jpg"].map(uri), PADS, BLINK }); for (const k in o) fs.writeFileSync(path.join(out, k + (o[k].startsWith("data:image/webp") ? ".webp" : ".png")), Buffer.from(o[k].split(",")[1], "base64")); await b.close(); })();
