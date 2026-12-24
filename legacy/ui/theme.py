# -*- coding: utf-8 -*-
"""烬塔 - 视觉基调：锈、烬、冷铁。

不是奇幻游戏惯用的高饱和蓝紫，而是一座烧了三百年、烧到发白的铁塔：
底色是熄了的炭，界面线是冷铁，只有"数字"是亮的 —— 因为这个游戏真正
好看的东西是那几个数。
"""

import os
import sys
import pygame

# ---------------------------------------------------------------- 调色板
BG        = (18, 15, 13)
PANEL     = (28, 24, 21)
PANEL_HI  = (38, 33, 29)
LINE      = (62, 54, 47)
INK       = (232, 220, 203)
DIM       = (140, 124, 106)
FAINT     = (86, 76, 66)

RUST      = (182, 88, 47)
VERDI     = (78, 126, 101)
GLASS     = (104, 118, 168)
EMBER     = (206, 96, 58)
GOLD      = (217, 178, 90)
DANGER    = (196, 70, 62)
SAFE      = (118, 166, 112)
WARN      = (214, 160, 66)
KEYC      = {"y": (214, 184, 74), "b": (96, 138, 200), "r": (192, 76, 68),
             "g": (150, 150, 158)}

ZONE_TINT = [RUST, VERDI, GLASS, EMBER]

CELL = 44
GRID_X, GRID_Y = 292, 58
WIN_W, WIN_H = 1024, 676

_FONT_CACHE = {}
_FONT_PATH = None

CJK_CANDIDATES = [
    "msyh", "microsoftyaheiui", "microsoftyahei", "simhei", "simsun", "dengxian",
    "pingfangsc", "stheiti", "hiraginosansgb", "heiti tc",
    "notosanscjksc", "notosanscjk", "wenquanyimicrohei", "wenquanyizenhei",
    "arialunicodems", "dejavusans",
]


def _find_font():
    global _FONT_PATH
    if _FONT_PATH is not None:
        return _FONT_PATH
    for name in CJK_CANDIDATES:
        try:
            path = pygame.font.match_font(name)
        except Exception:
            path = None
        if path:
            _FONT_PATH = path
            return path
    # 直接翻常见目录
    for d in (r"C:\Windows\Fonts", "/usr/share/fonts", "/Library/Fonts",
              "/System/Library/Fonts"):
        if not os.path.isdir(d):
            continue
        for root, _dirs, files in os.walk(d):
            for fn in files:
                low = fn.lower()
                if low.startswith(("msyh", "simhei", "simsun", "notosanscjk",
                                   "wqy", "dejavusans")) and low.endswith(
                        (".ttf", ".ttc", ".otf")):
                    _FONT_PATH = os.path.join(root, fn)
                    return _FONT_PATH
    _FONT_PATH = ""
    return ""


def font(size, bold=False):
    key = (size, bold)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    path = _find_font()
    try:
        f = pygame.font.Font(path, size) if path else pygame.font.Font(None, size)
    except Exception:
        f = pygame.font.Font(None, size)
    try:
        f.set_bold(bold)
    except Exception:
        pass
    _FONT_CACHE[key] = f
    return f


def text(surf, s, x, y, size=17, color=INK, bold=False, center=False, right=False):
    img = font(size, bold).render(str(s), True, color)
    r = img.get_rect()
    if center:
        r.midtop = (x, y)
    elif right:
        r.topright = (x, y)
    else:
        r.topleft = (x, y)
    surf.blit(img, r)
    return r


def wrap(s, size, width):
    """按像素宽度折行；中英混排都按实际渲染宽度算（英文比中文宽，得留余量）。"""
    f = font(size)
    out = []
    for para in str(s).split("\n"):
        line = ""
        for ch in para:
            if f.size(line + ch)[0] > width and line:
                out.append(line)
                line = ch
            else:
                line += ch
        out.append(line)
    return out


def panel(surf, rect, fill=PANEL, border=LINE, radius=4):
    pygame.draw.rect(surf, fill, rect, border_radius=radius)
    pygame.draw.rect(surf, border, rect, 1, border_radius=radius)


def bar(surf, x, y, w, h, frac, color, back=(46, 40, 35)):
    pygame.draw.rect(surf, back, (x, y, w, h), border_radius=2)
    frac = max(0.0, min(1.0, frac))
    if frac > 0:
        pygame.draw.rect(surf, color, (x, y, int(w * frac), h), border_radius=2)


def lerp(c1, c2, t):
    return tuple(int(a + (b - a) * t) for a, b in zip(c1, c2))
