"""
NyayaSimplify brand assets — app icon, Android adaptive icon, splash and favicon.

The mark: a white agreement page (folded corner) carrying the scales of justice
("Nyaya"), with a green check badge ("simplified & safe to sign").
Colours come from constants/theme.ts: primary #1565C0, primaryDark #0D47A1,
primaryLight #1E88E5, safe #16A34A.

One geometry, two outputs: every shape below is drawn with Pillow (4x supersampled
for smooth edges) AND written to assets/images/logo.svg as the editable master.

USAGE (from nyaya-simplify/):   python scripts/generate-brand-assets.py
Needs Pillow (pip install pillow). Re-run after changing any number below.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "images"

PRIMARY = "#1565C0"
PRIMARY_DARK = "#0D47A1"
PRIMARY_LIGHT = "#1E88E5"
FOLD = "#BBDEFB"
SAFE = "#16A34A"
WHITE = "#FFFFFF"

SS = 4  # supersampling factor

# ---- Geometry in a 1024 x 1024 design space -------------------------------------------
DOC = (292, 232, 732, 792)  # agreement page
DOC_R = 44  # page corner radius
FOLD_F = 130  # folded-corner size
KNOB = (512, 352, 22)
POST = (500, 352, 524, 676)
BASE = (420, 668, 604, 700, 16)
BEAM = (360, 392, 664, 414, 11)
STRING_W = 8
PANS = [(380, 540), (644, 540)]  # pan centres (lower half-discs)
PAN_R = 62
ANCHOR_Y = 403
BADGE = (708, 768, 100, 18)  # cx, cy, radius, white ring width
CHECK = [(-40, 2), (-10, 34), (44, -28)]  # relative to the badge centre
CHECK_W = 26

# The mark's bounding box is x 292..826, y 232..886 - shift it so it sits centred.
MARK_SHIFT = (-47, -47)


class Pen:
    """Maps design-space coordinates to pixels: scale about the centre, then shift."""

    def __init__(self, size: int, scale: float, shift=MARK_SHIFT):
        self.px = size * SS / 1024
        self.scale = scale
        self.shift = shift

    def p(self, x: float, y: float) -> tuple[float, float]:
        x += self.shift[0]
        y += self.shift[1]
        return ((512 + (x - 512) * self.scale) * self.px, (512 + (y - 512) * self.scale) * self.px)

    def d(self, v: float) -> float:
        return v * self.scale * self.px

    def box(self, x0, y0, x1, y1):
        a, b = self.p(x0, y0), self.p(x1, y1)
        return (a[0], a[1], b[0], b[1])


def draw_page(img: Image.Image, pen: Pen, page_fill, fold_fill, ink, cut_ink: bool = False) -> None:
    """Page + fold + scales. cut_ink=True punches the scales out (monochrome icon)."""
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(layer)
    x0, y0, x1, y1 = DOC
    g.rounded_rectangle(pen.box(*DOC), radius=pen.d(DOC_R), fill=page_fill)
    # cut the top-right corner, then draw the folded flap
    g.polygon([pen.p(x1 - FOLD_F, y0 - 2), pen.p(x1 + 2, y0 - 2), pen.p(x1 + 2, y0 + FOLD_F)], fill=(0, 0, 0, 0))
    if fold_fill:
        g.polygon([pen.p(x1 - FOLD_F, y0), pen.p(x1 - FOLD_F, y0 + FOLD_F), pen.p(x1, y0 + FOLD_F)], fill=fold_fill)

    ink_fill = (0, 0, 0, 0) if cut_ink else ink
    cx, cy, r = KNOB
    g.ellipse(pen.box(cx - r, cy - r, cx + r, cy + r), fill=ink_fill)
    g.rectangle(pen.box(*POST), fill=ink_fill)
    g.rounded_rectangle(pen.box(*BASE[:4]), radius=pen.d(BASE[4]), fill=ink_fill)
    g.rounded_rectangle(pen.box(*BEAM[:4]), radius=pen.d(BEAM[4]), fill=ink_fill)
    for px_, py in PANS:
        for dx in (-54, 54):
            g.line([pen.p(px_, ANCHOR_Y), pen.p(px_ + dx, py)], fill=ink_fill, width=round(pen.d(STRING_W)))
        g.chord(pen.box(px_ - PAN_R, py - PAN_R, px_ + PAN_R, py + PAN_R), 0, 180, fill=ink_fill)
    img.alpha_composite(layer)


def draw_badge(img: Image.Image, pen: Pen, ring, fill, tick, cut_tick: bool = False) -> None:
    """cut_tick=True draws straight onto img so a transparent ring / tick erases what is below."""
    layer = img if cut_tick else Image.new("RGBA", img.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(layer)
    cx, cy, r, ring_w = BADGE
    if ring:
        g.ellipse(pen.box(cx - r - ring_w, cy - r - ring_w, cx + r + ring_w, cy + r + ring_w), fill=ring)
    g.ellipse(pen.box(cx - r, cy - r, cx + r, cy + r), fill=fill)
    pts = [pen.p(cx + dx, cy + dy) for dx, dy in CHECK]
    w = round(pen.d(CHECK_W))
    colour = (0, 0, 0, 0) if cut_tick else tick
    g.line(pts, fill=colour, width=w, joint="curve")
    for pt in (pts[0], pts[-1]):  # round caps
        g.ellipse((pt[0] - w / 2, pt[1] - w / 2, pt[0] + w / 2, pt[1] + w / 2), fill=colour)
    if layer is not img:
        img.alpha_composite(layer)


def gradient(size_px: int) -> Image.Image:
    """Top-left primaryLight -> bottom-right primaryDark."""
    a = Image.new("RGBA", (size_px, size_px), PRIMARY_LIGHT)
    b = Image.new("RGBA", (size_px, size_px), PRIMARY_DARK)
    vertical = Image.linear_gradient("L").resize((size_px, size_px))
    horizontal = vertical.rotate(90).transpose(Image.FLIP_LEFT_RIGHT)
    mask = Image.blend(vertical, horizontal, 0.5)  # (x + y) / 2 -> smooth diagonal
    return Image.composite(b, a, mask)


def shadow(img: Image.Image, pen: Pen) -> None:
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(layer)
    off = 18
    x0, y0, x1, y1 = DOC
    g.rounded_rectangle(pen.box(x0 + off, y0 + off, x1 + off, y1 + off), radius=pen.d(DOC_R), fill=(8, 30, 80, 70))
    img.alpha_composite(layer)


def finish(img: Image.Image, size: int, name: str, mode: str = "RGBA") -> None:
    out = img.resize((size, size), Image.LANCZOS)
    if mode == "RGB":
        out = out.convert("RGB")
    out.save(OUT / name, optimize=True)
    print(f"wrote {name} ({size}x{size}, {mode})")


def full_mark(img: Image.Image, pen: Pen, with_shadow: bool = True) -> None:
    if with_shadow:
        shadow(img, pen)
    draw_page(img, pen, WHITE, FOLD, PRIMARY)
    draw_badge(img, pen, WHITE, SAFE, WHITE)


def main() -> None:
    # 1. iOS / default app icon - opaque, full-bleed gradient (the OS rounds the corners).
    pen = Pen(1024, 0.92)
    img = gradient(1024 * SS)
    full_mark(img, pen)
    finish(img, 1024, "icon.png", "RGB")

    # 2. Android adaptive icon - background layer + foreground kept inside the 66% safe circle.
    finish(gradient(512 * SS), 512, "android-icon-background.png")
    pen = Pen(512, 0.70)
    img = Image.new("RGBA", (512 * SS, 512 * SS), (0, 0, 0, 0))
    full_mark(img, pen)
    finish(img, 512, "android-icon-foreground.png")

    # 3. Android 13 themed (monochrome) icon - one colour, shapes cut out.
    pen = Pen(432, 0.70)
    img = Image.new("RGBA", (432 * SS, 432 * SS), (0, 0, 0, 0))
    draw_page(img, pen, WHITE, None, None, cut_ink=True)
    draw_badge(img, pen, (0, 0, 0, 0), WHITE, None, cut_tick=True)  # gap ring separates badge from page
    finish(img, 432, "android-icon-monochrome.png")

    # 4. Splash - transparent mark on the blue splash background (app.json).
    #    Kept inside the centre circle Android 12+ uses for splash icons.
    pen = Pen(1024, 0.74)
    img = Image.new("RGBA", (1024 * SS, 1024 * SS), (0, 0, 0, 0))
    full_mark(img, pen, with_shadow=False)
    finish(img, 1024, "splash-icon.png")

    # 5. Web favicon - the app icon, small, with rounded corners.
    pen = Pen(48 * 4, 0.92)
    img = gradient(48 * 4 * SS)
    full_mark(img, pen, with_shadow=False)
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, img.size[0] - 1, img.size[1] - 1), radius=img.size[0] * 0.22, fill=255)
    img.putalpha(mask)
    finish(img, 48, "favicon.png")

    write_svg()


def write_svg() -> None:
    """Editable master (same geometry, full app-icon composition at scale 1)."""
    sx, sy = MARK_SHIFT
    x0, y0, x1, y1 = DOC
    r, f = DOC_R, FOLD_F
    page = (
        f"M{x0 + r},{y0} H{x1 - f} L{x1},{y0 + f} V{y1 - r} A{r},{r} 0 0 1 {x1 - r},{y1} "
        f"H{x0 + r} A{r},{r} 0 0 1 {x0},{y1 - r} V{y0 + r} A{r},{r} 0 0 1 {x0 + r},{y0} Z"
    )
    strings = "".join(
        f'<line x1="{px_}" y1="{ANCHOR_Y}" x2="{px_ + dx}" y2="{py}"/>' for px_, py in PANS for dx in (-54, 54)
    )
    pans = "".join(f'<path d="M{px_ - PAN_R},{py} A{PAN_R},{PAN_R} 0 0 0 {px_ + PAN_R},{py} Z"/>' for px_, py in PANS)
    cx, cy, br, ring = BADGE
    tick = " ".join(f"{cx + dx},{cy + dy}" for dx, dy in CHECK)
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <!-- NyayaSimplify mark - generated by scripts/generate-brand-assets.py -->
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{PRIMARY_LIGHT}"/><stop offset="1" stop-color="{PRIMARY_DARK}"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="230" fill="url(#bg)"/>
  <g transform="translate(512 512) scale(0.92) translate(-512 -512) translate({sx} {sy})">
    <rect x="{x0 + 18}" y="{y0 + 18}" width="{x1 - x0}" height="{y1 - y0}" rx="{r}" fill="#081E50" fill-opacity="0.27"/>
    <path d="{page}" fill="{WHITE}"/>
    <path d="M{x1 - f},{y0} V{y0 + f} H{x1} Z" fill="{FOLD}"/>
    <g fill="{PRIMARY}">
      <circle cx="{KNOB[0]}" cy="{KNOB[1]}" r="{KNOB[2]}"/>
      <rect x="{POST[0]}" y="{POST[1]}" width="{POST[2] - POST[0]}" height="{POST[3] - POST[1]}"/>
      <rect x="{BASE[0]}" y="{BASE[1]}" width="{BASE[2] - BASE[0]}" height="{BASE[3] - BASE[1]}" rx="{BASE[4]}"/>
      <rect x="{BEAM[0]}" y="{BEAM[1]}" width="{BEAM[2] - BEAM[0]}" height="{BEAM[3] - BEAM[1]}" rx="{BEAM[4]}"/>
      {pans}
    </g>
    <g stroke="{PRIMARY}" stroke-width="{STRING_W}" stroke-linecap="round">{strings}</g>
    <circle cx="{cx}" cy="{cy}" r="{br + ring}" fill="{WHITE}"/>
    <circle cx="{cx}" cy="{cy}" r="{br}" fill="{SAFE}"/>
    <polyline points="{tick}" fill="none" stroke="{WHITE}" stroke-width="{CHECK_W}" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>
"""
    (OUT / "logo.svg").write_text(svg, encoding="utf-8")
    print("wrote logo.svg (editable master)")


if __name__ == "__main__":
    main()
