#!/usr/bin/env python3
"""
Extrae la geometría de los layouts de escenografía del Event Companion oficial de
Warhammer 40,000 (11ª edición) y la escribe en src/data/layouts.json con nuestro formato.

El PDF es gratuito (warhammer-community.com) y NO se guarda en el repo. Uso:

    python3 -m venv .venv && .venv/bin/pip install pymupdf
    .venv/bin/python scripts/extract-layouts.py ~/Code/40kapp-sources/event_companion_11e.pdf

En el PDF cada layout ocupa una página (págs. 9-53), con el tablero en vertical
(44" de ancho x 60" de alto, atacante arriba). Aquí se pasa a nuestro tablero
apaisado de 60" x 44" (origen arriba a la izquierda, x a la derecha, y hacia abajo)
girándolo: (px, py) -> (x, y) = (py, 44 - px). El atacante queda a la izquierda.

Se leen los vectores del PDF (no se calca a ojo):
  - zonas de despliegue: polígonos rojo (atacante) y azul (defensor)
  - áreas de escenografía: contornos grises; se ajusta un rectángulo nominal
    (6x4, 10x2.5, 6x2, 7x11.5, 8x11.5) con posición y giro, y se guarda el contorno
  - elementos de escenografía (ruinas del Battlefields: Armageddon): imágenes
    colocadas; se guarda su rectángulo girado y si son densos (verde) o ligeros (amarillo)
  - objetivos: iconos de casa (atacante/defensor), central y expansión
  - medidas: líneas de cota con su etiqueta
"""
import json
import math
import sys
from pathlib import Path

import pymupdf as fitz

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "layouts.json"

DISPOSITIONS = {
    "TAKE AND HOLD": ("take-and-hold", "th"),
    "PURGE THE FOE": ("purge-the-foe", "pf"),
    "DISRUPTION": ("disruption", "di"),
    "RECONNAISSANCE": ("reconnaissance", "re"),
    "PRIORITY ASSETS": ("priority-assets", "pa"),
}
ORDER = ["take-and-hold", "purge-the-foe", "disruption", "reconnaissance", "priority-assets"]

FOOTPRINTS = [(4, 6), (2.5, 10), (2, 6), (7, 11.5), (8, 11.5)]  # (lado corto, lado largo)

GREY = (0.82, 0.83, 0.83)
RED = (0.62, 0.04, 0.06)
BLUE = (0.0, 0.24, 0.41)
GREEN_OBJ = (0.0, 0.45, 0.38)
EXPANSION = (0.13, 0.57, 0.52)
INK = (0.14, 0.12, 0.13)
WHITE = (1.0, 1.0, 1.0)


def r2(c):
    return tuple(round(x, 2) for x in c) if c else None


def rnd(v, step=0.1):
    return round(round(v / step) * step, 2)


class Frame:
    """Convierte puntos de la página (pt) a pulgadas de nuestro tablero apaisado."""

    def __init__(self, board: fitz.Rect):
        self.b = board
        self.s = board.width / 44.0

    def portrait(self, x, y):
        return ((x - self.b.x0) / self.s, (y - self.b.y0) / self.s)

    def __call__(self, x, y):
        px, py = self.portrait(x, y)
        return (py, 44.0 - px)


def path_points(g, F):
    pts = []
    for it in g["items"]:
        if it[0] == "c":  # curva Bézier: muestrearla
            p0, c1, c2, p3 = it[1:5]
            for i in range(9):
                t = i / 8
                a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
                pts.append(F(a * p0.x + b * c1.x + c * c2.x + d * p3.x, a * p0.y + b * c1.y + c * c2.y + d * p3.y))
            continue
        for q in it[1:]:
            if isinstance(q, fitz.Point):
                pts.append(F(q.x, q.y))
            elif isinstance(q, fitz.Rect):
                pts += [F(q.x0, q.y0), F(q.x1, q.y0), F(q.x1, q.y1), F(q.x0, q.y1)]
            elif isinstance(q, fitz.Quad):
                pts += [F(p.x, p.y) for p in (q.ul, q.ur, q.lr, q.ll)]
    return pts


def dedupe(pts, eps=0.05):
    out = []
    for p in pts:
        if not out or math.dist(p, out[-1]) > eps:
            out.append(p)
    if len(out) > 1 and math.dist(out[0], out[-1]) <= eps:
        out.pop()
    return out


def simplify(pts, tol=0.15):
    """Douglas-Peucker sobre un contorno cerrado."""
    if len(pts) < 4:
        return pts

    def dp(seq):
        if len(seq) < 3:
            return seq
        a, b = seq[0], seq[-1]
        ax, ay = a
        bx, by = b
        L = math.dist(a, b) or 1e-9
        idx, dmax = 0, -1.0
        for i in range(1, len(seq) - 1):
            px, py = seq[i]
            d = abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / L
            if d > dmax:
                idx, dmax = i, d
        if dmax > tol:
            return dp(seq[: idx + 1])[:-1] + dp(seq[idx:])
        return [a, b]

    far = max(range(len(pts)), key=lambda i: math.dist(pts[0], pts[i]))
    return dp(pts[: far + 1])[:-1] + dp(pts[far:] + [pts[0]])[:-1]


def rot(p, deg):
    t = math.radians(deg)
    c, s = math.cos(t), math.sin(t)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def fit_footprint(g, F):
    """Rectángulo nominal (x, y, w, h, rotación) que mejor encaja con un contorno gris."""
    pts = dedupe(path_points(g, F))
    # Ángulo dominante a partir de los tramos rectos (los bordes reales; el escombro va en curvas).
    hist = {}
    segs = []
    allsegs = []
    for it in g["items"]:
        if it[0] != "l":
            continue
        a, b = F(it[1].x, it[1].y), F(it[2].x, it[2].y)
        L = math.dist(a, b)
        if L < 0.4:
            continue
        ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) % 90
        allsegs.append((ang, L))
        k = round(ang) % 90
        hist[k] = hist.get(k, 0) + L
        segs.append((a, b))
    theta = max(hist, key=hist.get) if hist else 0
    if theta > 45:
        theta -= 90
    # Al marco alineado: girar -theta.
    q = [rot(p, -theta) for p in pts]
    xs, ys = [p[0] for p in q], [p[1] for p in q]
    bx0, bx1, by0, by1 = min(xs), max(xs), min(ys), max(ys)
    dw, dh = bx1 - bx0, by1 - by0
    short, long_ = sorted((dw, dh))
    # Áreas grandes: el 8x11.5 (polígono) mide ~8.1" de ancho con el escombro; el 7x11.5, ~7.6".
    if long_ > 9.5 and short > 5:
        cands = [(8, 11.5)] if short > 7.85 else [(7, 11.5)]
    else:
        cands = [f for f in FOOTPRINTS if f[1] < 11]
    nominal = min(cands, key=lambda f: abs(short - f[0]) + abs(long_ - f[1]))
    W, H = (nominal[0], nominal[1]) if dw <= dh else (nominal[1], nominal[0])
    # Los tramos rectos marcan bordes reales: probar las posiciones candidatas y quedarse con la
    # que deja más longitud de tramo recto sobre el borde del rectángulo.
    rsegs = [(rot(a, -theta), rot(b, -theta)) for a, b in segs]
    xc, yc = {(bx0 + bx1 - W) / 2, bx0, bx1 - W}, {(by0 + by1 - H) / 2, by0, by1 - H}
    for a, b in rsegs:
        if abs(a[0] - b[0]) < 0.05:
            x = (a[0] + b[0]) / 2
            xc |= {x, x - W}
        elif abs(a[1] - b[1]) < 0.05:
            y = (a[1] + b[1]) / 2
            yc |= {y, y - H}
    xc = [x for x in xc if bx0 - 0.3 <= x and x + W <= bx1 + 0.3]
    yc = [y for y in yc if by0 - 0.3 <= y and y + H <= by1 + 0.3]

    def score(x0, y0):
        tot = 0.0
        for a, b in rsegs:
            L = math.dist(a, b)
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            vert = abs(a[0] - b[0]) < 0.05
            hor = abs(a[1] - b[1]) < 0.05
            if vert and min(abs(mx - x0), abs(mx - x0 - W)) < 0.12 and y0 - 0.2 <= my <= y0 + H + 0.2:
                tot += L
            elif hor and min(abs(my - y0), abs(my - y0 - H)) < 0.12 and x0 - 0.2 <= mx <= x0 + W + 0.2:
                tot += L
        return tot

    x0, y0 = max(
        ((x, y) for x in (xc or [(bx0 + bx1 - W) / 2]) for y in (yc or [(by0 + by1 - H) / 2])),
        key=lambda c: (score(*c), -abs(c[0] + W / 2 - (bx0 + bx1) / 2) - abs(c[1] + H / 2 - (by0 + by1) / 2)),
    )
    cx, cy = rot((x0 + W / 2, y0 + H / 2), theta)
    label = {(4, 6): "6x4", (2.5, 10): "10x2.5", (2, 6): "6x2", (7, 11.5): "7x11.5", (8, 11.5): "8x11.5 polygon"}[nominal]
    return {
        "kind": "other" if nominal == (8, 11.5) else "ruin",
        "footprint": label,
        "x": rnd(cx - W / 2),
        "y": rnd(cy - H / 2),
        "w": W,
        "h": H,
        "rotation": rnd(theta, 1),
        "outline": [[rnd(x), rnd(y)] for x, y in simplify(pts)],
    }


def image_density(doc, xref, cache={}):
    """'dense' si la pieza es verde, 'light' si es amarilla, None si es textura gris."""
    if xref in cache:
        return cache[xref]
    pix = fitz.Pixmap(doc, xref)
    if pix.n - pix.alpha >= 3:
        pix = fitz.Pixmap(fitz.csRGB, pix) if pix.colorspace and pix.colorspace.n != 3 else pix
    s = pix.samples
    n = pix.n
    gsum = ysum = total = 0
    for i in range(0, len(s) - n + 1, n * 7):
        r, g, b = s[i], s[i + 1], s[i + 2]
        if pix.alpha and s[i + n - 1] < 128:
            continue
        total += 1
        if g > r + 25 and g > b + 10:
            gsum += 1
        elif r > b + 40 and g > b + 25 and abs(r - g) < 70:
            ysum += 1
    if total == 0 or (gsum + ysum) < 0.04 * total:
        res = None  # textura gris del área de escenografía, no es un elemento
    else:
        res = "dense" if gsum >= ysum else "light"
    cache[xref] = res
    return res


def opaque_box(doc, xref, cache={}):
    """Recuadro opaco de la imagen (fracciones u0, v0, u1, v1) según su máscara de transparencia."""
    if xref in cache:
        return cache[xref]
    box = None  # sin máscara: foto opaca (textura del suelo), no es un elemento
    key = doc.xref_get_key(xref, "SMask")
    if key[0] == "xref":
        m = fitz.Pixmap(doc, int(key[1].split()[0]))
        W, H, n, s = m.width, m.height, m.n, m.samples
        cols, rows = [], []
        for y in range(H):
            row = s[y * W * n:(y + 1) * W * n:n]
            xs = [x for x, a in enumerate(row) if a > 60]
            if xs:
                rows.append(y)
                cols += [xs[0], xs[-1]]
        opaque = sum(1 for a in s[::n] if a > 60) / (W * H)
        if rows and opaque < 0.85:  # casi todo opaco = textura del suelo del área, no un elemento
            box = (min(cols) / W, rows[0] / H, (max(cols) + 1) / W, (rows[-1] + 1) / H)
    cache[xref] = box
    return box


def extract_page(doc, pno):
    page = doc[pno]
    infos = page.get_image_info(xrefs=True)
    boards = [i for i in infos if 300 < fitz.Rect(i["bbox"]).width < 400 and 430 < fitz.Rect(i["bbox"]).height < 500]
    if not boards:
        return None
    board = fitz.Rect(boards[0]["bbox"])
    F = Frame(board)
    inside = lambda r: (fitz.Rect(r) + (-0.5, -0.5, 0.5, 0.5)).intersects(board)

    # Cabecera: disposiciones (izquierda, derecha) y letra del layout.
    names, option = [], None
    for blk in page.get_text("dict")["blocks"]:
        for ln in blk.get("lines", []):
            for sp in ln["spans"]:
                t = sp["text"].strip().upper()
                if t in DISPOSITIONS and sp["bbox"][1] < board.y0:
                    names.append((sp["bbox"][0], t))
                if t.startswith("LAYOUT ") and len(t) == 8:
                    option = t[-1]
    names.sort()
    a, b = DISPOSITIONS[names[0][1]], DISPOSITIONS[names[-1][1]]

    terrain, deployment, objectives, measures, halfway = [], [], [], [], None
    lines = []
    for g in page.get_drawings():
        if not inside(g["rect"]):
            continue
        f, c = r2(g.get("fill")), r2(g.get("color"))
        w = g["rect"].width / F.s
        h = g["rect"].height / F.s
        centre = F((g["rect"].x0 + g["rect"].x1) / 2, (g["rect"].y0 + g["rect"].y1) / 2)
        if f == GREY and c == INK:
            terrain.append(fit_footprint(g, F))
        elif f in (RED, BLUE) and g["type"] == "f" and max(w, h) > 20:
            pts = dedupe(path_points(g, F))
            deployment.append(
                {"side": "attacker" if f == RED else "defender", "points": [[rnd(x), rnd(y)] for x, y in simplify(pts, 0.05)]}
            )
        elif g["type"] == "f" and 3.0 < w < 4.0 and abs(w - h) < 0.2 and f in (RED, BLUE, GREEN_OBJ, EXPANSION):
            kind = {RED: "home-attacker", BLUE: "home-defender", GREEN_OBJ: "central", EXPANSION: "expansion"}[f]
            objectives.append({"type": kind, "x": rnd(centre[0]), "y": rnd(centre[1])})
        elif g["type"] == "s" and c == INK and g.get("dashes", "").strip("[] 0") and (g.get("width") or 0) > 1:
            it = g["items"][0]
            halfway = [[rnd(v) for v in F(it[1].x, it[1].y)], [rnd(v) for v in F(it[2].x, it[2].y)]]
        elif g["type"] == "s" and c in (INK, WHITE) and abs((g.get("width") or 0) - 0.6) < 0.05 and len(g["items"]) == 1:
            it = g["items"][0]
            if it[0] == "l":
                lines.append((F(it[1].x, it[1].y), F(it[2].x, it[2].y)))

    # Etiquetas de medidas -> línea más cercana.
    labels = []
    for blk in page.get_text("dict")["blocks"]:
        for ln in blk.get("lines", []):
            for sp in ln["spans"]:
                t = sp["text"].strip()
                if t.endswith('"') and fitz.Rect(sp["bbox"]).intersects(board + (-30, -30, 30, 30)):
                    x0, y0, x1, y1 = sp["bbox"]
                    labels.append((t, F((x0 + x1) / 2, (y0 + y1) / 2)))

    def seg_dist(p, a, b):
        ax, ay = a
        bx, by = b
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy or 1e-9
        t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L2))
        return math.dist(p, (ax + t * dx, ay + t * dy))

    used = set()
    for t, p in labels:
        best = min(
            (i for i in range(len(lines)) if i not in used),
            key=lambda i: seg_dist(p, *lines[i]),
            default=None,
        )
        if best is None or seg_dist(p, *lines[best]) > 2.5:
            continue
        used.add(best)
        (x1, y1), (x2, y2) = lines[best]
        clamp = lambda v, hi: rnd(min(max(v, 0), hi))
        measures.append({"from": [clamp(x1, 60), clamp(y1, 44)], "to": [clamp(x2, 60), clamp(y2, 44)], "label": t})

    # Elementos de escenografía (imágenes colocadas dentro del tablero).
    features = []
    for im in infos:
        r = fitz.Rect(im["bbox"])
        if im is boards[0] or not inside(r) or r.width > board.width * 0.9:
            continue
        A, B_, C, D, E, Fm = im["transform"]
        box = opaque_box(doc, im["xref"])
        if box is None:
            continue
        u0, v0, u1, v1 = box
        corners = [F(A * u + C * v + E, B_ * u + D * v + Fm) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        w = math.dist(corners[0], corners[1])
        h = math.dist(corners[1], corners[2])
        if w < 0.5 or h < 0.5:
            continue
        cx = sum(p[0] for p in corners) / 4
        cy = sum(p[1] for p in corners) / 4
        ang = math.degrees(math.atan2(corners[1][1] - corners[0][1], corners[1][0] - corners[0][0]))
        density = image_density(doc, im["xref"])
        if density is None:
            continue
        features.append(
            {
                "density": density,
                "x": rnd(cx - w / 2),
                "y": rnd(cy - h / 2),
                "w": rnd(w),
                "h": rnd(h),
                "rotation": rnd(ang, 1) % 360,
                "corners": [[rnd(x), rnd(y)] for x, y in corners],
            }
        )

    if halfway is None:
        # Sin línea discontinua: la mitad del tablero perpendicular al eje de despliegue.
        att = next(d for d in deployment if d["side"] == "attacker")["points"]
        ax = sum(p[0] for p in att) / len(att)
        ay = sum(p[1] for p in att) / len(att)
        halfway = [[30, 0], [30, 44]] if abs(ax - 30) / 30 > abs(ay - 22) / 22 else [[0, 22], [60, 22]]

    pair = sorted([a, b], key=lambda d: ORDER.index(d[0]))
    return {
        "id": f"{pair[0][1]}-{pair[1][1]}-{option.lower()}",
        "pair": [pair[0][0], pair[1][0]],
        "option": option,
        "sourcePage": pno + 1,
        "terrain": terrain,
        "features": features,
        "objectives": objectives,
        "deployment": deployment,
        "halfwayLine": halfway,
        "measures": measures,
    }


def main():
    pdf = Path(sys.argv[1]).expanduser()
    doc = fitz.open(pdf)
    layouts = []
    for pno in range(len(doc)):
        lay = extract_page(doc, pno)
        if lay:
            layouts.append(lay)
    layouts.sort(key=lambda l: (ORDER.index(l["pair"][0]), ORDER.index(l["pair"][1]), l["option"]))
    # Un layout por línea: diffs legibles sin inflar el bundle.
    body = ",\n".join("  " + json.dumps(l, separators=(",", ":"), ensure_ascii=False) for l in layouts)
    OUT.write_text('{"source":"Warhammer 40,000 Event Companion (11th ed.), Games Workshop","layouts":[\n' + body + "\n]}\n")
    for l in layouts:
        print(
            f'{l["id"]:10} p{l["sourcePage"]:>2}  terrain {len(l["terrain"]):2}  features {len(l["features"]):2}  '
            f'objectives {len(l["objectives"])}  deploy {len(l["deployment"])}  measures {len(l["measures"]):2}'
        )
    print(len(layouts), "layouts ->", OUT)


if __name__ == "__main__":
    main()
