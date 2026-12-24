# -*- coding: utf-8 -*-
"""烬塔 EmberTower —— 20 层魔塔。

启动：python main.py
自测：python main.py --selftest
"""

import io
import json
import os
import sys
import traceback

# console=False 打包后 sys.stdout 可能是 None，任何 print 都会炸在开窗之前
if sys.stdout is None:
    sys.stdout = io.StringIO()
if sys.stderr is None:
    sys.stderr = io.StringIO()

BASE = os.path.dirname(os.path.abspath(__file__))
if BASE not in sys.path:
    sys.path.insert(0, BASE)

LOG_PATH = os.path.join(os.path.expanduser("~"), "embertower_launch.log")


def boot_log(msg):
    try:
        with open(LOG_PATH, "a", encoding="utf-8") as fh:
            fh.write(str(msg) + "\n")
    except Exception:
        pass


def fatal(msg):
    boot_log("FATAL: " + msg)
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, str(msg)[:1500], "烬塔 启动失败", 0x10)
    except Exception:
        pass


import pygame

from core import battle
from core import floors as F
from core.data import (MONSTERS, ITEMS, ZONES, zone_of, PROLOGUE, FLOOR_TEXT,
                       BOSS_INTRO, BOSS_OUTRO, ENDINGS)
from core.game import Game, shop_offers, SAGE_LINES
from ui import theme as T
from ui import sprites as SP
from ui.widgets import Dialog, Menu, Prompt, InfoSheet

CELL = T.CELL
GX, GY = T.GRID_X, T.GRID_Y
SAVE_PATH = os.path.join(os.path.expanduser("~"), "embertower_save.json")

MOVE_KEYS = {
    pygame.K_UP: "up", pygame.K_w: "up",
    pygame.K_DOWN: "down", pygame.K_s: "down",
    pygame.K_LEFT: "left", pygame.K_a: "left",
    pygame.K_RIGHT: "right", pygame.K_d: "right",
}
DELTA = {"up": (-1, 0), "down": (1, 0), "left": (0, -1), "right": (0, 1)}

TAG_TEXT = [
    ("first", "先攻", "开战白挨一回合"),
    ("double", "连击", "每回合打两次"),
    ("magic", "魔攻", "无视防御，只吃魔防"),
    ("solid", "坚固", "防御恒为你的攻击-1，每回合只掉1点"),
    ("drain", "吸血", "战后按你当前血量再咬一口"),
    ("reflect", "反伤", "按你的攻击反弹"),
    ("ramp", "增伤", "每回合伤害递增"),
    ("curse", "诅咒", "战后损失金币"),
    ("split", "分裂", "死后裂成两只分体"),
]


TAG_COLOR = {
    "first": T.WARN, "double": T.EMBER, "magic": T.GLASS, "solid": (150, 150, 158),
    "drain": T.DANGER, "reflect": (170, 122, 198), "ramp": T.RUST,
    "curse": T.GOLD, "split": T.SAFE,
}


def mon_tags(mon):
    out = []
    for key, name, _d in TAG_TEXT:
        if mon.get(key):
            out.append(name)
    return out


# ================================================================ 主程序
class App(object):
    def __init__(self):
        pygame.init()
        pygame.display.set_caption("烬塔 EmberTower")
        self.screen = pygame.display.set_mode((T.WIN_W, T.WIN_H))
        self.clock = pygame.time.Clock()
        self.running = True
        self.scene = "title"
        self.modal = None
        self.g = None
        self.sel_mon = None          # 分析面板锁定的怪 (pos)
        self.aim_tool = None
        self.toast = ""
        self.toast_t = 0
        self.shift_t = 0
        self.title_sel = 0
        self.anim = 0.0
        pygame.key.set_repeat(220, 90)

    # ------------------------------------------------------------ 循环
    def run(self):
        while self.running:
            dt = self.clock.tick(60)
            self.anim += dt
            for ev in pygame.event.get():
                self.on_event(ev)
            if self.modal and hasattr(self.modal, "update"):
                self.modal.update(dt)
            if self.modal is not None and getattr(self.modal, "done", False):
                self.modal = None
            self.toast_t = max(0, self.toast_t - dt)
            self.draw()
            pygame.display.flip()
        pygame.quit()

    def say(self, msg):
        if not msg:
            return
        self.toast = msg
        self.toast_t = 2600
        if self.g:
            self.g.msg(msg)

    # ------------------------------------------------------------ 事件
    def on_event(self, ev):
        if ev.type == pygame.QUIT:
            self.running = False
            return
        if self.modal is not None:
            if self.modal.handle(ev):
                if getattr(self.modal, "done", False):
                    self.modal = None
                return
            if getattr(self.modal, "done", False):
                self.modal = None
            return
        if ev.type != pygame.KEYDOWN:
            return
        if self.scene == "title":
            self.title_keys(ev)
        elif self.scene == "game":
            self.game_keys(ev)
        elif self.scene == "ending":
            if ev.key in (pygame.K_ESCAPE, pygame.K_RETURN, pygame.K_SPACE):
                self.scene = "title"

    # ------------------------------------------------------------ 标题
    def title_keys(self, ev):
        opts = ["新的塔", "读取存档", "玩法说明", "退出"]
        if ev.key in (pygame.K_UP, pygame.K_w):
            self.title_sel = (self.title_sel - 1) % len(opts)
        elif ev.key in (pygame.K_DOWN, pygame.K_s):
            self.title_sel = (self.title_sel + 1) % len(opts)
        elif ev.key in (pygame.K_RETURN, pygame.K_SPACE, pygame.K_KP_ENTER):
            i = self.title_sel
            if i == 0:
                self.new_game()
            elif i == 1:
                self.load_game()
            elif i == 2:
                self.show_help()
            else:
                self.running = False
        elif ev.key == pygame.K_ESCAPE:
            self.running = False

    def new_game(self):
        F._CACHE.clear()
        self.g = Game()
        self.scene = "game"
        self.sel_mon = None
        self.modal = Dialog(PROLOGUE)

    # ------------------------------------------------------------ 游戏按键
    def game_keys(self, ev):
        g = self.g
        if ev.key in (pygame.K_LSHIFT, pygame.K_RSHIFT):
            now = pygame.time.get_ticks()
            if now - self.shift_t < 420:
                self.shift_t = 0
                self.open_cheat()
            else:
                self.shift_t = now
            return
        if ev.key == pygame.K_ESCAPE:
            self.open_menu()
            return
        if ev.key == pygame.K_h:
            self.show_help()
            return
        if ev.key == pygame.K_l:
            self.show_legend()
            return
        if ev.key == pygame.K_i:
            self.show_codex()
            return
        if ev.key == pygame.K_b:
            self.show_bestiary()
            return
        if ev.key == pygame.K_m:
            self.show_manual()
            return
        if ev.key == pygame.K_TAB:
            self.cycle_monster()
            return
        if ev.key == pygame.K_F5:
            self.save_game()
            return
        if ev.key == pygame.K_F9:
            self.load_game()
            return
        if pygame.K_1 <= ev.key <= pygame.K_9:
            self.use_slot(ev.key - pygame.K_1)
            return
        if ev.key in MOVE_KEYS:
            d = MOVE_KEYS[ev.key]
            if self.aim_tool:
                tool, self.aim_tool = self.aim_tool, None
                dr, dc = DELTA[d]
                self.say(g.use_tool(tool, (g.pos[0] + dr, g.pos[1] + dc)))
                return
            self.do_move(d)

    def do_move(self, d):
        g = self.g
        dr, dc = DELTA[d]
        target = (g.pos[0] + dr, g.pos[1] + dc)
        t = g.tile(*target)
        # 首领：先演剧情，再打
        if t and t["t"] == "mon" and MONSTERS[t["id"]].get("boss"):
            bid = t["id"]
            if ("intro", bid) not in g.seen_story:
                g.seen_story.add(("intro", bid))
                self.modal = Dialog(BOSS_INTRO.get(bid, []))
                return
        before_floor = g.floor
        events = g.move(d)
        self.after_events(events, before_floor)

    def after_events(self, events, before_floor):
        g = self.g
        for e in events:
            if e[0] == "floor":
                self.sel_mon = None
                fl = e[1]
                if e[2] and fl in FLOOR_TEXT:
                    self.queue_dialog(FLOOR_TEXT[fl])
            elif e[0] == "boss":
                bid = e[1]
                if bid == "boss4":
                    self.queue_final_choice()
                else:
                    self.queue_dialog(BOSS_OUTRO.get(bid, []))
            elif e[0] in ("cantwin", "lethal"):
                self.sel_mon = None
                rep = e[2]
                mon = MONSTERS[e[1]]
                if e[0] == "cantwin":
                    self.say("砍不动 %s：需要攻击 ≥ %d（现在 %d）"
                             % (mon["name"], rep["need_atk"], g.p["atk"]))
                else:
                    self.say("打不过 %s：预计损失 %d，你只有 %d"
                             % (mon["name"], rep["damage"], g.p["hp"]))
            elif e[0] == "npc":
                self.open_npc(e[1])
            elif e[0] == "blocked":
                if e[1] == "seal":
                    self.say("铁门需要王庭之印。")
                else:
                    self.say("缺一把%s钥匙。" % {"y": "黄", "b": "蓝", "r": "红"}[e[1]])
        if g.p["hp"] <= 0:
            self.scene = "ending"
            self.ending_lines = [("", "你倒在了第 %d 层。" % g.floor),
                                 ("", "塔一点也不意外。")]

    def queue_dialog(self, lines):
        if not lines:
            return
        prev = self.modal
        if isinstance(prev, Dialog) and not prev.done:
            prev.lines.extend(lines)
        else:
            self.modal = Dialog(lines)

    # ------------------------------------------------------------ 结局
    def queue_final_choice(self):
        def pick(v):
            self.modal = None
            self.g.ending = v
            self.scene = "ending"
            self.ending_lines = ENDINGS[v]

        def ask():
            self.modal = Menu(
                "王座后面浮着那颗心。",
                [("取走星陨之心，走出去", "结局 A", "take"),
                 ("把刀插进那颗心", "结局 B", "break")],
                pick,
                note="塔说：拿走它，门就开了。")

        self.modal = Dialog([("灰烬王", "……"),
                             ("灰烬王", "轮到你了。"),
                             ("", "他的甲碎成了灰。")], on_done=ask)

    # ------------------------------------------------------------ 道具栏
    def tool_slots(self):
        g = self.g
        order = ["pierce", "bomb", "freeze", "thunder", "quake", "pick",
                 "mirror", "fly", "sand"]
        return [(k, g.p["tools"][k]) for k in order if g.p["tools"].get(k, 0) > 0]

    def use_slot(self, i):
        slots = self.tool_slots()
        if i >= len(slots):
            return
        tid = slots[i][0]
        if tid in ("bomb", "freeze", "pick", "thunder"):
            self.aim_tool = tid
            self.say("选一个方向：%s" % ITEMS[tid]["name"])
            return
        res = self.g.use_tool(tid)
        if res == "FLY":
            self.open_fly()
        else:
            self.say(res)

    def open_fly(self):
        g = self.g
        items = [("第 %d 层 · %s" % (f, zone_of(f)["name"]), "", f)
                 for f in sorted(g.visited)]

        def pick(f):
            self.modal = None
            self.say(g.fly_to(f))
            self.sel_mon = None
        self.modal = Menu("飞行靴：去哪一层？", items, pick)

    # ------------------------------------------------------------ NPC
    def open_npc(self, npc_id):
        g = self.g
        if npc_id == "sage":
            self.open_sage()
            return
        offers = shop_offers(npc_id, g.floor)
        items = []
        for label, cost, eff in offers:
            items.append((label, "%d 金" % cost, (cost, eff)))

        def pick(v):
            cost, eff = v
            if g.p["gold"] < cost:
                self.say("金币不够。")
                return
            g.p["gold"] -= cost
            g.gain(dict(eff))
            self.say("成交：%d 金币。" % cost)

        title = {"shop_stat": "商人 · 铁与皮",
                 "shop_hp": "药贩 · 血与灰",
                 "shop_key": "锁匠 · 三色钥匙"}.get(npc_id, "商人")
        self.modal = Menu(title, items, pick,
                          note="金币 %d。买完还能接着买，Esc 离开。" % g.p["gold"])

    def open_sage(self):
        """智者：给出这一层的边际收益计算 —— 这游戏真正的'攻略'。"""
        g = self.g
        mons = self.floor_monsters()
        lines = []
        tip = SAGE_LINES.get(g.floor)
        if tip:
            lines.append(("智者", tip))
        if mons:
            ps = g.battle_stats()
            live = [MONSTERS[m] for _p, m in mons]
            total = 0
            for m in live:
                r = battle.simulate(ps, m)
                total += r["damage"] if r["ok"] else 0
            g1 = battle.marginal_value(ps, live, d_atk=1)
            g2 = battle.marginal_value(ps, live, d_def=1)
            lines.append(("智者",
                          "这一层还剩 %d 只。照你现在的攻防，全清要掉 %d 血。"
                          % (len(live), total)))
            if g1 >= battle.INF or g2 >= battle.INF:
                lines.append(("智者", "有些东西你现在还砍不动。先把攻击提上去。"))
            else:
                lines.append(("智者",
                              "再加 1 点攻击，这层能省 %d 血；\n再加 1 点防御，能省 %d 血。"
                              "\n哪个便宜就买哪个——这不是玄学，是算术。" % (g1, g2)))
        else:
            lines.append(("智者", "这层已经空了。上去吧。"))
        self.modal = Dialog(lines)

    # ------------------------------------------------------------ 面板数据
    def floor_monsters(self):
        g = self.g
        out = []
        for r in range(F.H):
            for c in range(F.W):
                t = g.tiles[g.floor][r][c]
                if t and t["t"] == "mon":
                    out.append(((r, c), t["id"]))
        return out

    def cycle_monster(self):
        mons = self.floor_monsters()
        if not mons:
            self.sel_mon = None
            return
        keys = [p for p, _m in mons]
        if self.sel_mon in keys:
            self.sel_mon = keys[(keys.index(self.sel_mon) + 1) % len(keys)]
        else:
            self.sel_mon = keys[0]

    def focus_monster(self):
        """优先显示相邻的怪；没有就显示 TAB 锁定的。"""
        g = self.g
        for d in DELTA.values():
            p = (g.pos[0] + d[0], g.pos[1] + d[1])
            t = g.tile(*p)
            if t and t["t"] == "mon":
                return p, t["id"]
        if self.sel_mon:
            t = g.tile(*self.sel_mon)
            if t and t["t"] == "mon":
                return self.sel_mon, t["id"]
        return None, None

    # ------------------------------------------------------------ 菜单
    def open_menu(self):
        def pick(v):
            self.modal = None
            if v == "save":
                self.save_game()
            elif v == "load":
                self.load_game()
            elif v == "help":
                self.show_help()
            elif v == "legend":
                self.show_legend()
            elif v == "codex":
                self.show_codex()
            elif v == "bestiary":
                self.show_bestiary()
            elif v == "title":
                self.scene = "title"
            elif v == "quit":
                self.running = False
        self.modal = Menu("暂停", [("继续", "Esc", "back"),
                                   ("图例 · 看懂界面", "L", "legend"),
                                   ("道具图鉴", "I", "codex"),
                                   ("怪物图鉴", "B", "bestiary"),
                                   ("玩法说明", "H", "help"),
                                   ("保存进度", "F5", "save"),
                                   ("读取进度", "F9", "load"),
                                   ("回到标题", "", "title"),
                                   ("退出游戏", "", "quit")], pick)

    def show_help(self):
        self.modal = Dialog([
            ("操作", "方向键 / WASD 移动。撞向怪物即开战，撞向门用钥匙开。"),
            ("操作", "数字键 1-9 使用道具；炸弹/霜冻/矿镐 按完数字再按方向选目标。"),
            ("操作", "Tab 锁定怪物看分析，M 看本层怪物，Esc 菜单，F5/F9 存读档。"),
            ("看不懂界面？", "L 图例：地图上每个符号是什么。\nI 道具图鉴：所有道具的作用。 B 怪物图鉴：每只怪的属性与词条。"),
            ("怪物长什么样", "同族的怪外观一致（黏菌/骷髅/幽魂/骑士…），\n身上的彩点代表词条，格子下方的数字是'打完你会掉多少血'。"),
            ("怎么玩", "属性不变时，先打谁后打谁掉的血是一样的。\n所以要想的不是'先打哪只'，而是'钱和宝石花在哪一步'。"),
            ("怎么玩", "攻击的收益是阶梯：加到某个数才会少打一回合。右边面板的\n【攻击临界】就是告诉你那个数是多少。"),
            ("怎么玩", "防御的收益是线性的：每加 1 点防，剩下每只怪每回合都少掉 1。\n临界表右边的【防御收益】直接给你算好。"),
            ("怎么玩", "遇到'坚固'别硬拼攻击——要么防御压过它，要么用破甲之楔。\n遇到'魔攻'加防御没用，要加魔防。"),
            ("提示", "打错了可以用时之沙倒回上一战。连按两下 Shift 有别的东西。"),
        ])

    def show_manual(self):
        g = self.g
        mons = self.floor_monsters()
        if not mons:
            self.say("这一层已经没有怪物了。")
            return
        seen = []
        items = []
        for _p, mid in mons:
            if mid in seen:
                continue
            seen.append(mid)
            mon = MONSTERS[mid]
            rep = g.preview(mid, pos=_p)
            if rep["ok"]:
                sub = "%d回合 掉%d血" % (rep["turns"], rep["damage"])
            else:
                sub = "砍不动（需攻%d）" % rep["need_atk"]
            tags = "·".join(mon_tags(mon))
            label = "%s  %d/%d/%d %s" % (mon["name"], mon["hp"], mon["atk"],
                                         mon["def"], ("[" + tags + "]") if tags else "")
            items.append((label, sub, mid))

        def pick(mid):
            mon = MONSTERS[mid]
            lines = [("图鉴 · " + mon["name"], mon.get("desc", ""))]
            tags = [(n, d) for k, n, d in TAG_TEXT if mon.get(k)]
            if tags:
                lines.append(("词条", "\n".join("%s：%s" % (n, d) for n, d in tags)))
            self.modal = Dialog(lines)
        self.modal = Menu("第 %d 层 · 怪物手册" % g.floor, items, pick,
                          note="血/攻/防 与预计承伤。按数字或回车看详情。")

    # ------------------------------------------------------------ 作弊
    # ---------------- 图例 / 道具图鉴 / 怪物图鉴 ----------------
    def show_legend(self):
        def key_icon(s, cx, cy):
            SP.draw_item_icon(s, cx, cy, ITEMS["key_y"], T.GOLD, 1.0)

        def door_icon(s, cx, cy):
            pygame.draw.rect(s, T.KEYC["b"], (cx - 7, cy - 8, 14, 16), 2,
                             border_radius=2)
            pygame.draw.circle(s, T.KEYC["b"], (cx, cy), 2)

        def npc_icon(s, cx, cy):
            pygame.draw.circle(s, T.GOLD, (cx, cy - 5), 5)
            pygame.draw.polygon(s, T.GOLD, [(cx - 7, cy + 9), (cx + 7, cy + 9),
                                            (cx + 4, cy - 1), (cx - 4, cy - 1)])

        def stair_icon(s, cx, cy):
            for i in range(3):
                w = 16 - i * 4
                pygame.draw.rect(s, T.SAFE, (cx - w // 2, cy + i * 5 - 7, w, 3),
                                 border_radius=1)

        def player_icon(s, cx, cy):
            pygame.draw.circle(s, (240, 226, 205), (cx, cy - 4), 5)
            pygame.draw.rect(s, (222, 200, 170), (cx - 5, cy + 1, 10, 8),
                             border_radius=2)

        def item_of(iid):
            it = ITEMS[iid]
            col = {"tool": T.GLASS, "passive": T.VERDI}.get(it["kind"], T.GOLD)
            return lambda s, cx, cy, _it=it, _c=col: SP.draw_item_icon(
                s, cx, cy, _it, _c, 1.0)

        def dot_of(color):
            def d(s, cx, cy, _c=color):
                pygame.draw.circle(s, _c, (cx, cy), 5)
                pygame.draw.circle(s, (12, 10, 9), (cx, cy), 5, 1)
            return d

        rows = [{"kind": "header", "text": "地图上的格子", "color": T.GOLD},
                {"kind": "row", "icon": player_icon, "name": "你（守夜人 · 灰）",
                 "desc": "方向键 / WASD 移动。撞向怪物开战，撞向门用钥匙。"},
                {"kind": "row", "icon": stair_icon, "name": "楼梯",
                 "desc": "绿色向上、暗色向下，踩上去切换楼层。"},
                {"kind": "row", "icon": door_icon, "name": "彩色门",
                 "desc": "黄 / 蓝 / 红门，各需对应颜色的钥匙。红门后常是本层最值的东西。"},
                {"kind": "row", "icon": npc_icon, "name": "商人 / 智者",
                 "desc": "撞上去对话：买卖道具，或听一句本层提示。"},
                {"kind": "header", "text": "道具图标（原来那些字母的意思）",
                 "color": T.GLASS},
                {"kind": "row", "icon": key_icon, "name": "钥匙 Y/B/R",
                 "desc": "黄 / 蓝 / 红三色钥匙，用来开同色的门。"},
                {"kind": "row", "icon": item_of("hp1"), "name": "血瓶（红心）",
                 "desc": "捡起立刻回血，分小 / 中 / 大 / 巨四档。"},
                {"kind": "row", "icon": item_of("atk1"), "name": "攻击宝石 A（剑）",
                 "desc": "永久增加攻击。"},
                {"kind": "row", "icon": item_of("def1"), "name": "防御宝石 D（盾）",
                 "desc": "永久增加防御。"},
                {"kind": "row", "icon": item_of("mdef1"), "name": "魔防符 M",
                 "desc": "增加魔防，专门减免'魔攻'那种无视防御的伤害。"},
                {"kind": "row", "icon": item_of("gold1"), "name": "金币 $",
                 "desc": "钱袋 / 宝箱，捡起得金币，用来找商人买东西。"},
                {"kind": "row", "icon": item_of("pierce"), "name": "主动道具（符牌）",
                 "desc": "带字母的符牌是可携带的道具，数字键 1-9 使用。逐个说明见"
                         "【道具图鉴 I】。"},
                {"kind": "row", "icon": item_of("book"), "name": "被动徽章",
                 "desc": "捡起永久生效，比如《怪物手册》能解锁完整临界表。"},
                {"kind": "header", "text": "怪物身上的彩点 = 词条（危险机制）",
                 "color": T.EMBER}]
        for key, name, desc in TAG_TEXT:
            rows.append({"kind": "row", "icon": dot_of(TAG_COLOR[key]),
                         "name": name, "desc": desc})
        self.modal = InfoSheet("图例 · 看懂界面", rows,
                               note="地图上每个符号都能在这里查到")

    def show_codex(self):
        order = [("钥匙", T.GOLD, ["key_y", "key_b", "key_r"]),
                 ("恢复", T.DANGER, ["hp1", "hp2", "hp3", "hp4"]),
                 ("攻击宝石", T.RUST, ["atk1", "atk2", "atk3", "atk4"]),
                 ("防御宝石", T.GLASS, ["def1", "def2", "def3", "def4"]),
                 ("魔防", T.VERDI, ["mdef1", "mdef2", "mdef3"]),
                 ("金币", T.GOLD, ["gold1", "gold2", "gold3", "gold4"]),
                 ("主动道具（数字键 1-9 使用）", T.GLASS,
                  ["pierce", "bomb", "freeze", "quake", "fly", "mirror", "pick",
                   "sand", "thunder"]),
                 ("永久被动（捡起即生效）", T.VERDI,
                  ["book", "luck", "holy", "seal", "vow"])]
        rows = []
        for title, col, ids in order:
            rows.append({"kind": "header", "text": title, "color": col})
            for iid in ids:
                it = ITEMS[iid]
                ic = {"tool": T.GLASS, "passive": T.VERDI}.get(it["kind"], T.GOLD)
                rows.append({"kind": "row",
                             "icon": (lambda s, cx, cy, _it=it, _c=ic:
                                      SP.draw_item_icon(s, cx, cy, _it, _c, 1.0)),
                             "name": it["name"], "color": col,
                             "desc": it.get("desc", "")})
        self.modal = InfoSheet("道具图鉴", rows,
                               note="所有道具与它们的作用")

    def show_bestiary(self):
        zones = [("一区 · 铁锈回廊", 1, 5), ("二区 · 蚀骨深窖", 6, 10),
                 ("三区 · 镜影长廊", 11, 15), ("四区 · 灰烬王庭", 16, 20)]
        rows = []
        for zname, lo, hi in zones:
            rows.append({"kind": "header", "text": zname,
                         "color": T.ZONE_TINT[(lo - 1) // 5]})
            for mid, mon in MONSTERS.items():
                if not (lo <= mon["floor"] <= hi) or mid == "spore_s":
                    continue
                zi = min(3, (mon["floor"] - 1) // 5)
                col = T.ZONE_TINT[zi]
                boss = bool(mon.get("boss"))
                icon = (lambda s, cx, cy, _f=SP.mon_form(mid), _c=col, _b=boss:
                        SP.draw_creature(s, cx, cy, _f, _c,
                                         size=12 if _b else 10, boss=_b))
                desc = mon.get("desc", "")
                tags = [n for k, n, _d in TAG_TEXT if mon.get(k)]
                if tags:
                    desc += "\n词条：" + " · ".join(tags)
                rows.append({"kind": "row", "icon": icon,
                             "name": mon["name"],
                             "tag": "%d/%d/%d" % (mon["hp"], mon["atk"], mon["def"]),
                             "color": T.GOLD if boss else T.INK, "desc": desc})
        self.modal = InfoSheet("怪物图鉴", rows,
                               note="血量 / 攻击 / 防御，以及每只怪的危险词条")

    def open_cheat(self):
        def run(cmd):
            self.modal = None
            g = self.g
            parts = cmd.upper().split()
            if not parts:
                return
            op = parts[0]
            num = int(parts[1]) if len(parts) > 1 and parts[1].lstrip("-").isdigit() else 1
            if op == "SKIP":
                target = min(20, g.floor + num)
                fl = F.get_floor(target)
                g.floor = target
                g.pos = fl.entry_down or fl.start
                g.visited.add(target)
                self.say("跳到第 %d 层。" % target)
            elif op == "GOTO":
                target = max(1, min(20, num))
                fl = F.get_floor(target)
                g.floor = target
                g.pos = fl.entry_down or fl.start
                g.visited.add(target)
                self.say("传送到第 %d 层。" % target)
            elif op == "ATK":
                g.p["atk"] += num
                self.say("攻击 +%d" % num)
            elif op == "DEF":
                g.p["dfn"] += num
                self.say("防御 +%d" % num)
            elif op == "HP":
                g.p["hp"] += num
                self.say("生命 +%d" % num)
            elif op == "GOLD":
                g.p["gold"] += num
                self.say("金币 +%d" % num)
            elif op == "KEY":
                for k in ("y", "b", "r"):
                    g.p["keys"][k] += num
                self.say("三色钥匙各 +%d" % num)
            elif op == "TOOL":
                for k, v in ITEMS.items():
                    if v["kind"] == "tool":
                        g.p["tools"][k] = g.p["tools"].get(k, 0) + num
                self.say("所有道具 +%d" % num)
            elif op == "REVEAL":
                g.revealed = getattr(g, "revealed", set())
                g.revealed.add(g.floor)
                self.say("本层已点亮。")
            elif op == "GOD":
                g.p["hp"] += 999999
                g.p["atk"] += 3000
                g.p["dfn"] += 3000
                g.p["mdef"] += 3000
                self.say("你成了塔本身。")
            else:
                self.say("不认识的指令。")
        self.modal = Prompt("作弊台", run, hint="SKIP n / GOTO n / ATK n / DEF n / "
                                                 "HP n / GOLD n / KEY n / TOOL n / REVEAL / GOD")

    # ------------------------------------------------------------ 存档
    def save_game(self):
        g = self.g
        try:
            data = dict(
                p=g.p, floor=g.floor, pos=list(g.pos),
                visited=sorted(g.visited),
                seen=[list(x) if isinstance(x, tuple) else x for x in g.seen_story],
                kills=g.kills, steps=g.steps,
                mined=getattr(g, "mined", []),
                weak={"%d,%d,%d" % k: v for k, v in g.weak.items()},
                tiles={str(k): v for k, v in g.tiles.items()},
            )
            with open(SAVE_PATH, "w", encoding="utf-8") as fh:
                json.dump(data, fh, ensure_ascii=False)
            self.say("已保存到 %s" % SAVE_PATH)
        except Exception as exc:
            self.say("保存失败：%s" % exc)

    def load_game(self):
        if not os.path.exists(SAVE_PATH):
            self.say("没有找到存档。")
            return
        try:
            with open(SAVE_PATH, encoding="utf-8") as fh:
                data = json.load(fh)
            F._CACHE.clear()
            g = Game()
            g.p.update(data["p"])
            g.floor = data["floor"]
            g.pos = tuple(data["pos"])
            g.visited = set(data["visited"])
            g.seen_story = set(tuple(x) if isinstance(x, list) else x
                               for x in data.get("seen", []))
            g.kills = data.get("kills", 0)
            g.steps = data.get("steps", 0)
            g.mined = data.get("mined", [])
            for fl, r, c in g.mined:
                lay = F.get_floor(fl)
                lay.walls.discard((r, c))
                lay.grid[r][c] = "."
            g.tiles = {int(k): v for k, v in data["tiles"].items()}
            g.weak = {tuple(int(x) for x in k.split(",")): v
                      for k, v in data.get("weak", {}).items()}
            self.g = g
            self.scene = "game"
            self.sel_mon = None
            self.say("读取成功。")
        except Exception as exc:
            self.say("读取失败：%s" % exc)

    # ============================================================ 绘制
    def draw(self):
        self.screen.fill(T.BG)
        if self.scene == "title":
            self.draw_title()
        elif self.scene == "game":
            self.draw_game()
        elif self.scene == "ending":
            self.draw_ending()
        if self.modal:
            self.modal.draw(self.screen)
        if self.toast_t > 0 and self.scene == "game":
            self.draw_toast()

    # ---------------- 标题 ----------------
    def draw_title(self):
        s = self.screen
        w, h = s.get_size()
        for i in range(h):
            t = i / float(h)
            pygame.draw.line(s, T.lerp((24, 19, 16), (9, 8, 7), t), (0, i), (w, i))

        # 右侧：一座用横砖堆出来的塔，越往上越冷
        cx = int(w * 0.72)
        base_y = h - 70
        for i in range(20):
            ww = 230 - i * 8
            y = base_y - i * 15
            col = T.lerp(T.RUST, (58, 62, 72), i / 19.0)
            pygame.draw.rect(s, col, (cx - ww // 2, y, ww, 11), border_radius=2)
            pygame.draw.rect(s, (12, 10, 9), (cx - ww // 2, y, ww, 11), 1,
                             border_radius=2)
        top_y = base_y - 19 * 15
        pulse = abs((pygame.time.get_ticks() % 2400) - 1200) / 1200.0
        r = 6 + int(3 * pulse)
        pygame.draw.circle(s, (220, 150 + int(50 * pulse), 90), (cx, top_y - 16), r)
        pygame.draw.circle(s, (90, 50, 30), (cx, top_y - 16), r + 6, 1)

        # 左侧：标题与菜单
        lx = int(w * 0.26)
        T.text(s, "烬  塔", lx, 150, 58, T.INK, bold=True, center=True)
        T.text(s, "E M B E R   T O W E R", lx, 222, 16, T.RUST, center=True)
        T.text(s, "二十层 · 一个能用算术打通的故事", lx, 250, 14, T.DIM, center=True)
        pygame.draw.line(s, T.LINE, (lx - 120, 284), (lx + 120, 284))

        opts = ["新的塔", "读取存档", "玩法说明", "退出"]
        y = 312
        for i, o in enumerate(opts):
            sel = (i == self.title_sel)
            r2 = pygame.Rect(lx - 110, y, 220, 36)
            if sel:
                pygame.draw.rect(s, (36, 29, 25), r2, border_radius=3)
                pygame.draw.rect(s, T.RUST, r2, 1, border_radius=3)
                T.text(s, "›", r2.x + 14, y + 7, 19, T.RUST)
            T.text(s, o, lx, y + 8, 19, T.INK if sel else T.DIM, center=True)
            y += 44
        T.text(s, "↑↓ 选择    回车 确定", lx, h - 62, 14, T.FAINT, center=True)

    # ---------------- 结局 ----------------
    def draw_ending(self):
        s = self.screen
        w, h = s.get_size()
        s.fill((12, 10, 9))
        y = 90
        for who, line in getattr(self, "ending_lines", []):
            for ln in T.wrap(line, 20, w - 240):
                T.text(s, ln, w // 2, y, 20, T.INK if who == "" else T.GOLD,
                       center=True)
                y += 32
            y += 10
        if self.g:
            T.text(s, "步数 %d   击杀 %d   最高第 %d 层"
                   % (self.g.steps, self.g.kills, max(self.g.visited)),
                   w // 2, h - 90, 16, T.DIM, center=True)
        T.text(s, "按空格回到标题", w // 2, h - 50, 15, T.FAINT, center=True)

    # ---------------- 游戏主界面 ----------------
    def draw_game(self):
        s = self.screen
        g = self.g
        z = zone_of(g.floor)
        tint = T.ZONE_TINT[ZONES.index(z)]

        # 顶栏
        pygame.draw.rect(s, T.PANEL, (0, 0, T.WIN_W, 44))
        pygame.draw.line(s, T.LINE, (0, 44), (T.WIN_W, 44))
        T.text(s, "烬塔", 18, 11, 20, T.INK, bold=True)
        T.text(s, "第 %d 层 · %s" % (g.floor, z["name"]), 96, 13, 18, tint)
        T.text(s, "Tab 分析  L 图例  I 道具  B 图鉴  M 本层  Esc 菜单",
               T.WIN_W - 18, 15, 14, T.FAINT, right=True)

        self.draw_stats()
        self.draw_map(tint)
        self.draw_analysis()
        self.draw_log()

    def draw_stats(self):
        s = self.screen
        g = self.g
        p = g.p
        box = pygame.Rect(14, 58, 262, 434)
        T.panel(s, box)
        x = box.x + 16
        y = box.y + 14
        T.text(s, "灰 · 第五位守夜人", x, y, 16, T.GOLD)
        y += 30

        T.text(s, "生命", x, y, 15, T.DIM)
        T.text(s, "%d" % p["hp"], box.right - 16, y - 1, 19, T.INK, right=True)
        y += 24
        cap = max(p["hp"], 1000 * (1 + g.floor))
        T.bar(s, x, y, box.w - 32, 7, p["hp"] / float(cap), T.DANGER)
        y += 22

        rows = [("攻击", p["atk"], T.RUST), ("防御", p["dfn"], T.GLASS),
                ("魔防", p["mdef"] + (120 if "holy" in p["passive"] else 0), T.VERDI),
                ("金币", p["gold"], T.GOLD)]
        for name, val, col in rows:
            T.text(s, name, x, y, 15, T.DIM)
            T.text(s, "%d" % val, box.right - 16, y - 1, 18, col, right=True)
            y += 26
        y += 6
        pygame.draw.line(s, T.LINE, (x, y), (box.right - 16, y))
        y += 12

        T.text(s, "钥匙", x, y, 15, T.DIM)
        kx = x + 56
        for col in ("y", "b", "r"):
            pygame.draw.rect(s, T.KEYC[col], (kx, y + 1, 13, 15), border_radius=2)
            T.text(s, "x%d" % p["keys"][col], kx + 17, y, 15, T.INK)
            kx += 56
        y += 30

        T.text(s, "道具", x, y, 15, T.DIM)
        y += 22
        slots = self.tool_slots()
        if not slots:
            T.text(s, "（空）", x + 6, y, 14, T.FAINT)
            y += 22
        for i, (tid, n) in enumerate(slots):
            it = ITEMS[tid]
            r = pygame.Rect(x, y, box.w - 32, 22)
            if self.aim_tool == tid:
                pygame.draw.rect(s, (52, 34, 26), r, border_radius=2)
            T.text(s, "%d" % (i + 1), r.x + 2, r.y + 2, 14, T.RUST, bold=True)
            T.text(s, it["name"], r.x + 20, r.y + 2, 15, T.INK)
            T.text(s, "x%d" % n, r.right - 4, r.y + 2, 14, T.DIM, right=True)
            y += 23
        y += 6
        if p["passive"] and y < box.bottom - 40:
            T.text(s, "常驻", x, y, 15, T.DIM)
            y += 21
            cx = x + 4
            for pid in p["passive"]:
                name = ITEMS[pid]["name"]
                w = T.font(13).size(name)[0] + 12
                if cx + w > box.right - 14:
                    cx = x + 4
                    y += 22
                if y > box.bottom - 22:
                    break
                pygame.draw.rect(s, (30, 44, 36), (cx, y, w, 18), border_radius=3)
                T.text(s, name, cx + 6, y + 1, 13, T.VERDI)
                cx += w + 6

    # ---------------- 地图 ----------------
    def draw_map(self, tint):
        s = self.screen
        g = self.g
        lay = g.layout()
        board = pygame.Rect(GX - 6, GY - 6, F.W * CELL + 12, F.H * CELL + 12)
        T.panel(s, board, (16, 14, 12), T.LINE)

        for r in range(F.H):
            for c in range(F.W):
                x, y = GX + c * CELL, GY + r * CELL
                rect = pygame.Rect(x, y, CELL - 1, CELL - 1)
                if lay.is_wall(r, c):
                    pygame.draw.rect(s, (12, 10, 9), rect)
                    pygame.draw.rect(s, T.lerp((26, 22, 19), tint, 0.14),
                                     (x + 2, y + 2, CELL - 5, CELL - 5))
                    pygame.draw.line(s, (12, 10, 9), (x + 2, y + CELL // 2),
                                     (x + CELL - 3, y + CELL // 2))
                    continue
                base = T.lerp((74, 64, 55), tint, 0.12)
                pygame.draw.rect(s, base, rect)
                if (r + c) % 2 == 0:
                    pygame.draw.rect(s, T.lerp(base, (0, 0, 0), 0.09), rect)
                ch = lay.grid[r][c]
                if ch == "<":
                    self.draw_stairs(x, y, True)
                elif ch == ">":
                    self.draw_stairs(x, y, False)
                t = g.tile(r, c)
                if t:
                    self.draw_tile(t, x, y, (r, c))

        pr, pc = g.pos
        # 邻近道具旁注名字（解决"地图上的字母看不懂"）
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                rr, cc = pr + dr, pc + dc
                if not (0 <= rr < F.H and 0 <= cc < F.W):
                    continue
                tt = g.tile(rr, cc)
                if tt and tt["t"] == "item":
                    nm = ITEMS[tt["id"]]["name"]
                    lx = GX + cc * CELL + CELL // 2
                    ly = GY + rr * CELL + CELL - 4
                    ww = T.font(12).size(nm)[0]
                    pygame.draw.rect(s, (12, 10, 9),
                                     (lx - ww // 2 - 3, ly, ww + 6, 15),
                                     border_radius=2)
                    T.text(s, nm, lx, ly + 1, 12, T.INK, center=True)

        # 玩家
        px, py = GX + pc * CELL, GY + pr * CELL
        pygame.draw.circle(s, (240, 226, 205), (px + CELL // 2, py + CELL // 2 - 3), 9)
        pygame.draw.rect(s, (222, 200, 170),
                         (px + CELL // 2 - 7, py + CELL // 2 + 4, 14, 12),
                         border_radius=3)
        pygame.draw.circle(s, tint, (px + CELL // 2, py + CELL // 2 - 3), 9, 2)

        # 瞄准提示
        if self.aim_tool:
            for d in DELTA.values():
                rr, cc = pr + d[0], pc + d[1]
                if 0 <= rr < F.H and 0 <= cc < F.W:
                    pygame.draw.rect(s, T.WARN, (GX + cc * CELL, GY + rr * CELL,
                                                 CELL - 1, CELL - 1), 2)

    def draw_stairs(self, x, y, up):
        s = self.screen
        col = T.SAFE if up else T.FAINT
        cx, cy = x + CELL // 2, y + CELL // 2
        for i in range(3):
            w = 18 - i * 4
            yy = cy + (i * 6 - 8 if up else 8 - i * 6)
            pygame.draw.rect(s, col, (cx - w // 2, yy, w, 4), border_radius=1)

    def draw_tags(self, mon, x, y):
        """怪物格子左上角画一排词条彩点：一眼看出它有什么危险机制。"""
        tags = [k for k, _n, _d in TAG_TEXT if mon.get(k)]
        px, py = x + 5, y + 4
        for k in tags[:5]:
            pygame.draw.circle(self.screen, TAG_COLOR.get(k, T.INK), (px, py), 3)
            pygame.draw.circle(self.screen, (12, 10, 9), (px, py), 3, 1)
            px += 8

    def draw_tile(self, t, x, y, pos):
        s = self.screen
        g = self.g
        cx, cy = x + CELL // 2, y + CELL // 2
        if t["t"] == "door":
            col = T.KEYC[t["color"]]
            pygame.draw.rect(s, T.lerp(col, (0, 0, 0), 0.45),
                             (x + 3, y + 3, CELL - 7, CELL - 7), border_radius=3)
            pygame.draw.rect(s, col, (x + 3, y + 3, CELL - 7, CELL - 7), 2,
                             border_radius=3)
            pygame.draw.circle(s, col, (cx, cy), 4)
            pygame.draw.rect(s, col, (cx - 1, cy, 3, 8))
        elif t["t"] == "item":
            it = ITEMS[t["id"]]
            col = {"tool": T.GLASS, "passive": T.VERDI}.get(it["kind"], T.GOLD)
            SP.draw_item_icon(s, cx, cy, it, col, scale=1.3)
        elif t["t"] == "npc":
            pygame.draw.circle(s, T.GOLD, (cx, cy - 6), 6)
            pygame.draw.polygon(s, T.GOLD, [(cx - 8, cy + 13), (cx + 8, cy + 13),
                                            (cx + 5, cy - 1), (cx - 5, cy - 1)])
        elif t["t"] == "mon":
            mon = MONSTERS[t["id"]]
            boss = mon.get("boss")
            zi = min(3, (mon["floor"] - 1) // 5)
            col = T.ZONE_TINT[zi]
            SP.draw_creature(s, cx, cy - 2, SP.mon_form(t["id"]), col,
                             size=14 if boss else 11, boss=bool(boss), t=self.anim)
            self.draw_tags(mon, x, y)
            # 承伤预览：这游戏的灵魂就是这个数
            rep = g.preview(t["id"], pos=pos)
            if rep["ok"]:
                d = rep["damage"]
                frac = d / float(max(1, g.p["hp"]))
                col2 = T.SAFE if frac < 0.15 else (T.WARN if frac < 0.45 else T.DANGER)
                label = str(d)
            else:
                col2, label = T.DANGER, "×"
            box = pygame.Rect(x + 1, y + CELL - 15, CELL - 3, 13)
            pygame.draw.rect(s, (16, 13, 12), box, border_radius=2)
            T.text(s, label, box.centerx, box.y - 1, 13, col2, center=True)

    # ---------------- 分析面板（招牌） ----------------
    def draw_analysis(self):
        s = self.screen
        g = self.g
        box = pygame.Rect(790, 58, 220, 470)
        T.panel(s, box)
        x, y = box.x + 14, box.y + 12

        pos, mid = self.focus_monster()
        if not mid:
            T.text(s, "战斗分析", x, y, 16, T.GOLD)
            y += 28
            mons = self.floor_monsters()
            live = [g.mon_data(m, p) for p, m in mons]
            T.text(s, "本层剩余 %d 只" % len(live), x, y, 15, T.DIM)
            y += 26
            if live:
                ps = g.battle_stats()
                tot = 0
                block = 0
                for m in live:
                    r = battle.simulate(ps, m)
                    if r["ok"]:
                        tot += r["damage"]
                    else:
                        block += 1
                T.text(s, "全清预计掉血", x, y, 14, T.DIM)
                T.text(s, "%d" % tot, box.right - 14, y - 2, 18, T.DANGER, right=True)
                y += 26
                if block:
                    T.text(s, "其中 %d 只现在砍不动" % block, x, y, 14, T.WARN)
                    y += 24
                g1 = battle.marginal_value(ps, live, d_atk=1)
                g2 = battle.marginal_value(ps, live, d_def=1)
                pygame.draw.line(s, T.LINE, (x, y), (box.right - 14, y))
                y += 12
                T.text(s, "边际收益（对本层）", x, y, 14, T.DIM)
                y += 22
                for label, val, col in (("+1 攻", g1, T.RUST), ("+1 防", g2, T.GLASS)):
                    T.text(s, label, x, y, 15, col)
                    T.text(s, "省 %s 血" % ("∞" if val >= battle.INF else val),
                           box.right - 14, y, 15, T.INK, right=True)
                    y += 22
                y += 6
                for line in T.wrap("哪个便宜买哪个。魔塔从来不是手快，是算得清。",
                                   13, box.w - 28):
                    T.text(s, line, x, y, 13, T.FAINT)
                    y += 18
            T.text(s, "Tab 锁定一只怪看临界表", x, box.bottom - 30, 13, T.FAINT)
            return

        mon = g.mon_data(mid, pos)
        rep = g.preview(mid, pos=pos)
        T.text(s, mon["name"], x, y, 18, T.GOLD, bold=True)
        y += 26
        T.text(s, "血 %d   攻 %d   防 %d" % (mon["hp"], mon["atk"], mon["def"]),
               x, y, 14, T.DIM)
        y += 20
        tags = mon_tags(mon)
        if tags:
            T.text(s, "词条：" + "·".join(tags), x, y, 14, T.WARN)
            y += 20
        pygame.draw.line(s, T.LINE, (x, y + 2), (box.right - 14, y + 2))
        y += 14

        if not rep["ok"]:
            T.text(s, "现在砍不动它", x, y, 16, T.DANGER)
            y += 24
            T.text(s, "需要攻击 ≥ %d（差 %d）"
                   % (rep["need_atk"], rep["need_atk"] - g.p["atk"]), x, y, 15, T.INK)
            y += 30
        else:
            T.text(s, "回合数", x, y, 14, T.DIM)
            T.text(s, "%d" % rep["turns"], box.right - 14, y - 2, 17, T.INK, right=True)
            y += 24
            T.text(s, "预计掉血", x, y, 14, T.DIM)
            frac = rep["damage"] / float(max(1, g.p["hp"]))
            col = T.SAFE if frac < 0.15 else (T.WARN if frac < 0.45 else T.DANGER)
            T.text(s, "%d" % rep["damage"], box.right - 14, y - 3, 20, col, right=True)
            y += 26
            detail = []
            if rep["phys"]:
                detail.append("物理 %d/回合" % rep["phys"])
            if rep["magic"]:
                detail.append("魔法 %d/回合" % rep["magic"])
            for d in rep.get("effects", {}):
                detail.append({"drain": "吸血", "curse": "掉金币"}.get(d, d))
            if detail:
                T.text(s, "  ".join(detail), x, y, 13, T.FAINT)
                y += 22

        pygame.draw.line(s, T.LINE, (x, y), (box.right - 14, y))
        y += 12
        if rep["ok"] and rep["damage"] == 0:
            T.text(s, "零伤", x, y, 16, T.SAFE)
            y += 24
            for ln in T.wrap("你的防御已经完全压过它，怎么打都不掉血。"
                             "把钱花在别处。", 13, box.w - 28):
                T.text(s, ln, x, y, 13, T.FAINT)
                y += 18
            return
        has_book = "book" in g.p["passive"]
        T.text(s, "攻击临界", x, y, 15, T.RUST)
        y += 22
        ps = g.battle_stats()
        crit = battle.crit_atk_table(ps, mon, count=4 if has_book else 2)
        if not crit:
            T.text(s, "已是一回合秒杀", x + 4, y, 14, T.FAINT)
            y += 20
        for need, save in crit:
            T.text(s, "攻 %d" % need, x + 4, y, 14, T.INK)
            if save >= battle.INF:
                T.text(s, "才能打得动", box.right - 14, y, 14, T.WARN, right=True)
            else:
                T.text(s, "省 %d 血" % save, box.right - 14, y, 14, T.SAFE, right=True)
            y += 20
        y += 6
        T.text(s, "防御收益", x, y, 15, T.GLASS)
        y += 22
        dtab = battle.crit_def_table(ps, mon, count=3 if has_book else 2)
        if not dtab:
            T.text(s, "（现在算不了）", x + 4, y, 14, T.FAINT)
        for step, save in dtab:
            T.text(s, "防 +%d" % step, x + 4, y, 14, T.INK)
            T.text(s, "省 %d 血" % save, box.right - 14, y, 14, T.SAFE, right=True)
            y += 20
        if not has_book:
            yy = box.bottom - 52
            for ln in T.wrap("找到《怪物手册》后，这里会给出完整临界表。", 12,
                             box.w - 28):
                T.text(s, ln, x, yy, 12, T.FAINT)
                yy += 16

    # ---------------- 日志 ----------------
    def draw_log(self):
        s = self.screen
        g = self.g
        box = pygame.Rect(14, 500, 262, 162)
        T.panel(s, box)
        T.text(s, "记事", box.x + 14, box.y + 10, 15, T.DIM)
        y = box.y + 34
        for line in g.log[-6:]:
            for ln in T.wrap(line, 13, box.w - 28)[:2]:
                T.text(s, ln, box.x + 12, y, 13, T.DIM)
                y += 18
            if y > box.bottom - 20:
                break

        # 底部提示条
        hint = pygame.Rect(286, 548, 496, 114)
        T.panel(s, hint)
        pos, mid = self.focus_monster()
        if self.aim_tool:
            msg = "按方向键选择目标（Esc 取消）"
        elif mid:
            msg = MONSTERS[mid].get("desc", "")
        else:
            msg = "撞向怪物开战，撞向门用钥匙。数字键用道具，Tab 看分析。"
        y = hint.y + 12
        for ln in T.wrap(msg, 15, hint.w - 28)[:3]:
            T.text(s, ln, hint.x + 14, y, 15, T.DIM)
            y += 22
        T.text(s, "步数 %d   击杀 %d" % (g.steps, g.kills),
               hint.right - 14, hint.bottom - 26, 13, T.FAINT, right=True)

    def draw_toast(self):
        s = self.screen
        w = 496
        surf = pygame.Surface((w, 34), pygame.SRCALPHA)
        a = min(255, int(self.toast_t))
        surf.fill((30, 24, 20, min(230, a)))
        s.blit(surf, (286, 508))
        pygame.draw.rect(s, T.RUST, (286, 508, w, 34), 1)
        T.text(s, T.wrap(self.toast, 15, w - 24)[0], 286 + w // 2, 516, 15, T.INK,
               center=True)


# ================================================================ 自测
def selftest():
    import time
    t0 = time.time()
    ok = True

    def check(name, cond, extra=""):
        global_ok = bool(cond)
        print("[%s] %s %s" % ("PASS" if global_ok else "FAIL", name, extra))
        return global_ok

    from collections import deque
    from core.layouts import LAYOUTS, grid_of

    # 1) 地图完整性
    for i in range(1, 21):
        rows = LAYOUTS[i - 1].strip("\n").split("\n")
        ok &= check("layout-%d-shape" % i,
                    len(rows) == 11 and all(len(r) == 11 for r in rows))
    # 2) 每层连通、有梯、内容齐
    for i in range(1, 21):
        fl = F.get_floor(i)
        cells = set()
        for r in range(F.H):
            for c in range(F.W):
                if not fl.is_wall(r, c):
                    cells.add((r, c))
        start = fl.entry_down or fl.start
        seen = {start}
        q = deque([start])
        while q:
            cur = q.popleft()
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (cur[0] + d[0], cur[1] + d[1])
                if n in cells and n not in seen:
                    seen.add(n)
                    q.append(n)
        ok &= check("floor-%d-connected" % i, len(seen) == len(cells),
                    "%d/%d" % (len(seen), len(cells)))
    # 3) 战斗公式
    p = {"hp": 1000, "atk": 20, "def": 10, "mdef": 0}
    m = {"hp": 30, "atk": 20, "def": 10}
    r = battle.simulate(p, m)
    ok &= check("battle-turns", r["turns"] == 3, str(r["turns"]))
    ok &= check("battle-damage", r["damage"] == 20, str(r["damage"]))
    ok &= check("battle-unwinnable", battle.simulate(p, {"hp": 9, "atk": 1,
                                                         "def": 30})["ok"] is False)
    # 顺序无关性（无特殊词条时）
    mm = [{"hp": 40, "atk": 25, "def": 5}, {"hp": 55, "atk": 18, "def": 12}]
    d1 = sum(battle.simulate(p, x)["damage"] for x in mm)
    d2 = sum(battle.simulate(p, x)["damage"] for x in reversed(mm))
    ok &= check("battle-order-invariance", d1 == d2)
    # 4) 通关验收
    from core.solver import solve
    res = solve()
    ok &= check("tower-solvable", res["win"], res.get("reason", ""))
    if res["win"]:
        print("      终局 HP=%d ATK=%d DEF=%d"
              % (res["player"]["hp"], res["player"]["atk"], res["player"]["dfn"]))
    # 5) 引擎基本操作
    g = Game()
    g.p["atk"] = 9999
    g.p["dfn"] = 9999
    before = len(g.log)
    g.move("down")
    ok &= check("engine-move", len(g.log) >= before)
    ok &= check("engine-save-shape", isinstance(g.snapshot(), tuple))
    print("selftest %.1fs" % (time.time() - t0))
    return 0 if ok else 1


# ================================================================ 入口
def main():
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    try:
        boot_log("start")
        app = App()
    except Exception:
        fatal(traceback.format_exc())
        raise
    try:
        app.run()
    except Exception:
        fatal(traceback.format_exc())
        raise


if __name__ == "__main__":
    main()
