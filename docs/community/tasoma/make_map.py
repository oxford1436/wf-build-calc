"""타소마 순회 지도. 좌표는 위키 Map:Duviri (tasoma·blinkpad·fishing 표식), 섬 윤곽은 위키 지도에서 바탕색을 뺀 실루엣.
python3 make_map.py <Map_Duviri.json> <지도.png> <출력.png>"""
import json, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
src, img, out = sys.argv[1:4]
M = json.load(open(src))["markers"]
im = Image.open(img).convert("RGB")
bg = Image.new("RGB", im.size, im.getpixel((5, 5)))
mask = ImageChops.difference(im, bg).convert("L").point(lambda v: 255 if v > 10 else 0).resize((1000, 1000)).filter(ImageFilter.MedianFilter(5)).resize((4000, 4000), Image.BICUBIC).filter(ImageFilter.GaussianBlur(6)).point(lambda v: 255 if v > 128 else 0)
W = Image.new("RGB", im.size, "#0f2f35"); W.paste(Image.new("RGB", im.size, "#2b6a72"), mask=mask)
d = ImageDraw.Draw(W)
F = lambda s: ImageFont.truetype(FONT, s, index=1 if FONT.endswith(".ttc") else 0)
FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
P = lambda p: (p[0], 4000 - p[1])
STOP = [  # 순서, 이름, 표식 좌표, 색
    ("1", "Farbreeze Hamlet", (1190, 2985), 5), ("2", "Thrax Gardens", (1100, 3200), 2), ("3", "Lunaro Court 서쪽 연못", (1503, 2741), 1),
    ("4", "Titan's Rest", (3138, 890), 2), ("5", "Fort Wyrmsoul", (2877, 750), 4), ("6", "Chamber of the Muses", (3014, 300), 2),
    ("7", "Fair Shores Hamlet", (2019, 1629), 1), ("8", "Watershed Hamlet", (1865, 1915), 2), ("9", "Moirai Crossing", (1374, 1374), 2), ("10", "Primrose Village", (1262, 1108), 1)]
for m in M:
    x, y = P(m["position"])
    if m["categoryId"] == "blinkpad":
        d.rectangle([x-20, y-20, x+20, y+20], fill="#8fd3ff", outline="#0f2f35", width=5)
    if m["categoryId"] == "tasoma":
        d.ellipse([x-26, y-26, x+26, y+26], fill="#ff5d8f", outline="#0f2f35", width=6)
OFF = {"1": (200, 50), "2": (150, -40), "3": (110, -60), "4": (130, -30), "5": (-150, 30), "6": (-150, 40), "7": (130, 20), "8": (120, -80), "9": (130, -70), "10": (90, 110)}
for n, name, p, k in STOP:
    x, y = P(p); ox, oy = OFF[n]; x += ox; y += oy
    t = f"{name}  {k}곳"; w = d.textlength(t, font=F(56))
    left = ox < 0
    bx = x - w - 70 if left else x + 60
    d.rounded_rectangle([bx-18, y-44, bx+w+18, y+40], 16, fill="#0f2f35")
    d.text((bx, y), t, font=F(56), fill="white", anchor="lm")
    d.ellipse([x-54, y-54, x+54, y+54], fill="#ffd34d", outline="#0f2f35", width=6)
    d.text((x, y-2), n, font=F(66), fill="#0f2f35", anchor="mm")
W = W.crop((100, 480, 4000, 3960)); d = ImageDraw.Draw(W)
d.text((2000, 90), "타소마 추출물 순회 지도", font=F(110), fill="white")
d.ellipse([2006, 270, 2066, 330], fill="#ff5d8f"); d.text((2090, 300), "타소마가 자라는 자리 (매번 일부만 나옴)", font=F(62), fill="white", anchor="lm")
d.rectangle([2010, 364, 2062, 416], fill="#8fd3ff"); d.text((2090, 390), "빠른 이동 지점", font=F(62), fill="white", anchor="lm")
d.text((2006, 480), "1–3 북쪽 → 4–6 남동쪽 → 7–10 가운데", font=F(62), fill="#ffd34d", anchor="lm")
W.resize((1560, round(1560*W.height/W.width)), Image.LANCZOS).quantize(96).save(out, optimize=True)
