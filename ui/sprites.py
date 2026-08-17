# -*- coding: utf-8 -*-
"""烬塔 - 矢量美术：怪物形态 与 道具图标。

v1.0 的地图上所有东西都是"一个带眼睛的圆圈 + 一个英文字母"，玩家根本分不清
谁是谁。这个模块把两件事分开画：
  * draw_creature —— 按"族群 form"画出轮廓（黏菌/骷髅/幽魂/骑士…），一眼能认；
  * draw_item_icon —— 把 Y/B/R/A/D/… 这些字母换成钥匙、宝石、剑盾、药瓶等真图标。
颜色仍沿用主题里的锈/烬/冷铁，只是把"形"补上。
"""

import math
import pygame
from . import theme as T


# ---------------------------------------------------------------- 怪物族群
# 每只怪归到一个"形"。同族外观一致、靠区域色 + 词条徽章再细分。
FORM_BY_ID = {
    # 一区
    "slime_g": "slime", "bat": "bat", "slime_r": "slime", "skel": "skeleton",
    "skel_a": "archer", "hound": "hound", "rust_guard": "guard", "thief": "thief",
    "boss1": "knight",
    # 二区
    "ghoul": "ghoul", "spore": "slime", "wraith": "wraith", "leech": "leech",
    "bonelord": "skeleton", "warden": "guard", "plaguer": "mage",
    "gravemaw": "maw", "boss2": "mage",
    # 三区
    "wisp": "wisp", "duelist": "duelist", "prism": "prism", "echo": "wraith",
    "silverguard": "guard", "mimic": "mimic", "ripper": "duelist",
    "watcher": "sentinel", "boss3": "knight",
    # 四区
    "ash_soldier": "guard", "cinder_mage": "mage", "ash_knight": "knight",
    "revenant": "skeleton", "obsidian": "prism", "flame_hound": "hound",
    "kingsguard": "knight", "soul_eater": "wraith", "boss4": "knight",
    # 分裂体
    "spore_s": "slime",
}


def mon_form(mid):
    return FORM_BY_ID.get(mid, "slime")


def _eyes(s, cx, cy, dx, col=(250, 236, 214)):
    pygame.draw.circle(s, col, (cx - dx, cy), 2)
    pygame.draw.circle(s, col, (cx + dx, cy), 2)


def draw_creature(s, cx, cy, form, col, size=12, boss=False, t=0.0):
    """在 (cx,cy) 画一只 form 族群的怪。col 为区域主色，size 为半径基准。"""
    r = size
    dark = T.lerp(col, (0, 0, 0), 0.42)
    lite = T.lerp(col, (255, 240, 220), 0.28)
    eye = (255, 214, 150) if boss else (250, 236, 214)
    bob = int(math.sin(t * 0.004 + cx) * 1.4)  # 轻微上下浮动，有生气
    cy += bob

    if form == "slime":
        rect = pygame.Rect(cx - r, cy - r + 3, 2 * r, 2 * r - 3)
        pygame.draw.ellipse(s, dark, rect)
        pygame.draw.arc(s, lite, rect, 0.2, math.pi - 0.2, 2)
        pygame.draw.line(s, dark, (cx - r + 2, cy + r - 1), (cx + r - 2, cy + r - 1), 2)
        _eyes(s, cx, cy, 4, eye)
    elif form == "bat":
        pygame.draw.polygon(s, dark, [(cx - r - 4, cy - 3), (cx - 3, cy - 2),
                                      (cx - 5, cy + 5), (cx - r, cy + 3)])
        pygame.draw.polygon(s, dark, [(cx + r + 4, cy - 3), (cx + 3, cy - 2),
                                      (cx + 5, cy + 5), (cx + r, cy + 3)])
        pygame.draw.circle(s, dark, (cx, cy), r - 3)
        pygame.draw.polygon(s, dark, [(cx - 4, cy - r + 3), (cx - 1, cy - 3),
                                      (cx + 1, cy - 3), (cx + 4, cy - r + 3)])
        _eyes(s, cx, cy - 1, 3, eye)
    elif form in ("skeleton", "archer"):
        pygame.draw.circle(s, (222, 214, 198), (cx, cy - 1), r - 2)
        pygame.draw.rect(s, (222, 214, 198), (cx - 5, cy + r - 6, 10, 5),
                         border_radius=2)
        pygame.draw.circle(s, (30, 24, 22), (cx - 4, cy - 2), 2)
        pygame.draw.circle(s, (30, 24, 22), (cx + 4, cy - 2), 2)
        pygame.draw.line(s, (60, 48, 44), (cx - 3, cy + r - 5),
                         (cx - 3, cy + r - 2), 1)
        pygame.draw.line(s, (60, 48, 44), (cx + 3, cy + r - 5),
                         (cx + 3, cy + r - 2), 1)
        if form == "archer":
            pygame.draw.arc(s, col, (cx + r - 2, cy - r, r + 4, 2 * r),
                            -1.2, 1.2, 2)
    elif form == "hound":
        pygame.draw.ellipse(s, dark, (cx - r, cy - 2, 2 * r, r + 2))
        pygame.draw.circle(s, dark, (cx + r - 3, cy - 3), r - 5)
        pygame.draw.polygon(s, dark, [(cx + r - 6, cy - r + 1),
                                      (cx + r - 2, cy - 6), (cx + r + 1, cy - 5)])
        for lx in (-r + 3, -2, 4, r - 4):
            pygame.draw.line(s, dark, (cx + lx, cy + r - 3),
                             (cx + lx, cy + r + 3), 2)
        pygame.draw.line(s, dark, (cx - r, cy - 1), (cx - r - 5, cy - 5), 2)
        pygame.draw.circle(s, T.DANGER, (cx + r - 2, cy - 4), 2)
    elif form == "guard":
        pygame.draw.rect(s, dark, (cx - r + 1, cy - r, 2 * r - 2, 2 * r),
                         border_radius=4)
        pygame.draw.rect(s, lite, (cx - r + 1, cy - r, 2 * r - 2, 2 * r), 2,
                         border_radius=4)
        pygame.draw.line(s, eye, (cx - 5, cy - 3), (cx + 5, cy - 3), 2)  # 面甲缝
        pygame.draw.polygon(s, lite, [(cx, cy + 1), (cx + 5, cy + 4),
                                      (cx, cy + r - 2), (cx - 5, cy + 4)], 1)
    elif form == "thief":
        pygame.draw.polygon(s, dark, [(cx, cy - r), (cx + r, cy + r),
                                      (cx - r, cy + r)])
        pygame.draw.circle(s, dark, (cx, cy - r + 4), 4)
        pygame.draw.circle(s, T.WARN, (cx - 2, cy - 2), 1)
        pygame.draw.circle(s, T.WARN, (cx + 2, cy - 2), 1)
        pygame.draw.line(s, lite, (cx + r - 3, cy + 2), (cx + r + 3, cy - 3), 2)
    elif form == "knight":
        pygame.draw.rect(s, dark, (cx - r + 2, cy - 4, 2 * r - 4, r + 4),
                         border_radius=3)
        pygame.draw.circle(s, dark, (cx, cy - 6), r - 5)
        pygame.draw.line(s, eye, (cx - 3, cy - 6), (cx + 3, cy - 6), 2)
        pygame.draw.line(s, T.GOLD, (cx, cy - r - 2), (cx, cy + r), 2)  # 竖剑
        pygame.draw.line(s, T.GOLD, (cx - 4, cy + r - 6), (cx + 4, cy + r - 6), 2)
        pygame.draw.polygon(s, T.EMBER, [(cx, cy - r - 3), (cx - 3, cy - r + 3),
                                         (cx + 3, cy - r + 3)])  # 盔缨
    elif form == "ghoul":
        pygame.draw.circle(s, dark, (cx, cy + 1), r)
        pygame.draw.arc(s, (20, 16, 14), (cx - 6, cy, 12, 10), math.pi, 2 * math.pi, 3)
        for tx in (-4, 0, 4):
            pygame.draw.line(s, (230, 220, 205), (cx + tx, cy + 4),
                             (cx + tx, cy + 7), 1)
        _eyes(s, cx, cy - 4, 4, T.DANGER)
        pygame.draw.line(s, dark, (cx - r, cy + r - 2), (cx - r - 4, cy + r + 2), 2)
        pygame.draw.line(s, dark, (cx + r, cy + r - 2), (cx + r + 4, cy + r + 2), 2)
    elif form in ("wraith", "wisp"):
        top = cy - r + 2
        pygame.draw.circle(s, dark, (cx, top + 4), r - 3)
        pts = [(cx - r + 3, top + 4)]
        for i in range(5):
            xx = cx - r + 3 + (2 * r - 6) * i / 4.0
            yy = cy + r + (3 if i % 2 else -2)
            pts.append((xx, yy))
        pts.append((cx + r - 3, top + 4))
        pygame.draw.polygon(s, dark, pts)
        _eyes(s, cx, top + 3, 4, (150, 200, 230) if form == "wisp" else eye)
        if form == "wisp":
            for a in range(0, 360, 60):
                ex = cx + int((r + 3) * math.cos(math.radians(a)))
                ey = top + 4 + int((r + 3) * math.sin(math.radians(a)))
                pygame.draw.circle(s, lite, (ex, ey), 1)
    elif form == "mage":
        pygame.draw.polygon(s, dark, [(cx, cy - r), (cx + r, cy + r),
                                      (cx - r, cy + r)])
        pygame.draw.circle(s, dark, (cx, cy - r + 3), 4)
        pygame.draw.circle(s, T.VERDI, (cx, cy - r + 3), 4, 1)
        pygame.draw.circle(s, lite, (cx + r - 2, cy + 2), 3)      # 法球
        pygame.draw.circle(s, T.GLASS, (cx + r - 2, cy + 2), 3, 1)
        _eyes(s, cx, cy - r + 3, 2, T.GLASS)
    elif form == "duelist":
        pygame.draw.rect(s, dark, (cx - 4, cy - 5, 8, r + 5), border_radius=2)
        pygame.draw.circle(s, dark, (cx, cy - 7), r - 6)
        pygame.draw.line(s, lite, (cx - r - 2, cy + r), (cx + 3, cy - r), 2)
        pygame.draw.line(s, lite, (cx + r + 2, cy + r), (cx - 3, cy - r), 2)
        _eyes(s, cx, cy - 7, 2, T.DANGER)
    elif form == "prism":
        pygame.draw.polygon(s, dark, [(cx, cy - r), (cx + r, cy), (cx, cy + r),
                                      (cx - r, cy)])
        pygame.draw.polygon(s, lite, [(cx, cy - r), (cx + r, cy), (cx, cy + r),
                                      (cx - r, cy)], 1)
        pygame.draw.line(s, lite, (cx, cy - r), (cx, cy + r), 1)
        pygame.draw.line(s, lite, (cx - r, cy), (cx + r, cy), 1)
    elif form == "mimic":
        pygame.draw.rect(s, dark, (cx - r, cy - 2, 2 * r, r + 2), border_radius=2)
        pygame.draw.rect(s, T.GOLD, (cx - r, cy - 2, 2 * r, r + 2), 1, border_radius=2)
        pygame.draw.arc(s, dark, (cx - r, cy - r, 2 * r, r + 6), 0.1, math.pi - 0.1, 3)
        for tx in range(-r + 3, r - 2, 4):
            pygame.draw.polygon(s, (240, 232, 218),
                                [(cx + tx, cy - 1), (cx + tx + 2, cy - 1),
                                 (cx + tx + 1, cy + 3)])
        pygame.draw.circle(s, T.DANGER, (cx - 5, cy - r + 2), 2)
        pygame.draw.circle(s, T.DANGER, (cx + 5, cy - r + 2), 2)
    elif form == "sentinel":
        pygame.draw.circle(s, dark, (cx, cy), r)
        pygame.draw.circle(s, (236, 226, 210), (cx, cy), r - 3)
        pygame.draw.circle(s, T.DANGER, (cx, cy), 4)
        pygame.draw.circle(s, (20, 16, 14), (cx, cy), 2)
        for a in range(0, 360, 45):
            ex = cx + int((r + 3) * math.cos(math.radians(a)))
            ey = cy + int((r + 3) * math.sin(math.radians(a)))
            pygame.draw.line(s, col, (cx, cy), (ex, ey), 1)
    elif form == "maw":
        pygame.draw.circle(s, dark, (cx, cy), r)
        pygame.draw.arc(s, (18, 14, 12), (cx - r + 2, cy - 3, 2 * r - 4, r), 0,
                        math.pi, 4)
        for tx in range(-r + 4, r - 3, 3):
            pygame.draw.polygon(s, (238, 228, 212),
                                [(cx + tx, cy + 2), (cx + tx + 2, cy + 2),
                                 (cx + tx + 1, cy + 6)])
        _eyes(s, cx, cy - 6, 4, T.WARN)
    elif form == "leech":
        for i, off in enumerate((-r + 2, 0, r - 2)):
            pygame.draw.circle(s, dark, (cx + off, cy + (2 if i == 1 else 0)),
                               r - 4 - abs(i - 1))
        pygame.draw.circle(s, T.DANGER, (cx - r + 1, cy), 3, 1)
        _eyes(s, cx + r - 3, cy - 2, 2, eye)
    else:
        pygame.draw.circle(s, dark, (cx, cy), r)
        _eyes(s, cx, cy, 4, eye)

    if boss:
        pygame.draw.circle(s, T.lerp(col, T.GOLD, 0.5), (cx, cy), size + 6, 1)


# ---------------------------------------------------------------- 道具图标
def draw_item_icon(s, cx, cy, it, col, scale=1.0):
    """把道具画成可辨认的小图标。it 为 ITEMS 里的 dict。"""
    kind = it.get("kind")
    u = 6 * scale

    def R(*a):
        return tuple(int(v) for v in a)

    if kind == "key":
        kc = T.KEYC.get(it.get("key", "y"), T.GOLD)
        pygame.draw.circle(s, kc, R(cx - u * 0.5, cy - u * 0.4), int(u * 0.7), 2)
        pygame.draw.line(s, kc, R(cx - u * 0.1, cy), R(cx + u, cy + u * 0.7), 2)
        pygame.draw.line(s, kc, R(cx + u * 0.6, cy + u * 0.3),
                         R(cx + u, cy + u * 0.1), 2)
    elif kind == "gold":
        pygame.draw.circle(s, T.GOLD, R(cx, cy), int(u), 0)
        pygame.draw.circle(s, T.lerp(T.GOLD, (0, 0, 0), 0.4), R(cx, cy), int(u), 1)
        T.text(s, "$", cx, cy - int(u) + 1, int(11 * scale),
               T.lerp(T.GOLD, (0, 0, 0), 0.5), center=True, bold=True)
    elif kind == "stat" and "hp" in it:
        pygame.draw.polygon(s, T.DANGER, [R(cx, cy + u), R(cx - u, cy - u * 0.2),
                                          R(cx - u * 0.5, cy - u),
                                          R(cx, cy - u * 0.4),
                                          R(cx + u * 0.5, cy - u),
                                          R(cx + u, cy - u * 0.2)])  # 心形血瓶
    elif kind == "stat" and "atk" in it:
        pygame.draw.line(s, T.RUST, R(cx - u * 0.7, cy + u), R(cx + u * 0.7, cy - u), 2)
        pygame.draw.line(s, T.GOLD, R(cx - u, cy + u * 0.5),
                         R(cx - u * 0.3, cy + u * 0.9), 2)  # 剑：护手
    elif kind == "stat" and "dfn" in it:
        pygame.draw.polygon(s, T.GLASS, [R(cx, cy - u), R(cx + u, cy - u * 0.5),
                                         R(cx + u * 0.6, cy + u), R(cx, cy + u * 1.1),
                                         R(cx - u * 0.6, cy + u),
                                         R(cx - u, cy - u * 0.5)], 2)  # 盾
    elif kind == "stat" and "mdef" in it:
        pygame.draw.circle(s, T.VERDI, R(cx, cy), int(u), 1)
        pygame.draw.line(s, T.VERDI, R(cx, cy - u), R(cx, cy + u), 1)
        pygame.draw.line(s, T.VERDI, R(cx - u * 0.7, cy - u * 0.4),
                         R(cx + u * 0.7, cy + u * 0.4), 1)  # 符文
    elif kind == "passive":
        pygame.draw.circle(s, T.VERDI, R(cx, cy), int(u), 0)
        T.text(s, it.get("icon", "?"), cx, cy - int(u) + 1, int(11 * scale),
               (14, 20, 16), center=True, bold=True)
    else:  # tool 及其它：统一"符牌"底 + 字母，靠图鉴解释
        pygame.draw.rect(s, T.lerp(col, (10, 8, 7), 0.3),
                         R(cx - u, cy - u, 2 * u, 2 * u), border_radius=3)
        pygame.draw.rect(s, col, R(cx - u, cy - u, 2 * u, 2 * u), 1, border_radius=3)
        T.text(s, it.get("icon", "?"), cx, cy - int(u) + 1, int(11 * scale), col,
               center=True, bold=True)
