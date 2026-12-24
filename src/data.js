import { MON_STATS } from './monstats.js';

export const CHAPTERS = [
  { id: 1, name: '铁锈回廊', from: 1, to: 5, boss: '铁锈骑士 · 维恩' },
  { id: 2, name: '蚀骨深窖', from: 6, to: 10, boss: '腐心巫祝 · 塞蕾' },
  { id: 3, name: '霜封水道', from: 11, to: 15, boss: '冰封歌者 · 伊瑟' },
  { id: 4, name: '镜影长廊', from: 16, to: 20, boss: '无面画师 · 洛可' },
  { id: 5, name: '齿轮钟楼', from: 21, to: 25, boss: '停摆钟匠 · 奥托' },
  { id: 6, name: '熔心锻炉', from: 26, to: 30, boss: '熔炉巨人 · 巴隆' },
  { id: 7, name: '无字书库', from: 31, to: 35, boss: '无名司书' },
  { id: 8, name: '灰烬王庭', from: 36, to: 40, boss: '灰烬王' },
];
export const chapterOf = f => Math.ceil(f / 5);

// f 首次出现的楼层；t 目标回合；df 防御占玩家攻击的比例；w 伤害权重；其余是词条
export const MONSTERS = {
  slime:   { name: '绿黏菌', f: 2, t: 3, df: .15, w: .7, sp: 'slime' },
  bat:     { name: '暮蝠', f: 2, t: 2, df: .1, w: .8, sp: 'bat' },
  slimeR:  { name: '赤黏菌', f: 3, t: 4, df: .2, w: 1, sp: 'slime', hue: 'red' },
  skel:    { name: '锈骨兵', f: 3, t: 4, df: .35, w: 1.25, sp: 'skelet' },
  goblin:  { name: '窃火地精', f: 4, t: 3, df: .35, w: 1.2, first: 1, sp: 'goblin' },
  rustg:   { name: '铁锈卫', f: 5, t: 5, df: .5, w: 1.6, first: 1, sp: 'masked_orc' },
  zombie:  { name: '腐尸', f: 6, t: 5, df: .2, w: 1, sp: 'zombie' },
  leech:   { name: '噬血蝠', f: 6, t: 3, df: .25, w: .8, drain: .04, sp: 'bat', hue: 'red' },
  muddy:   { name: '沼泽泥怪', f: 7, t: 6, df: .15, w: 1.15, sp: 'muddy' },
  shaman:  { name: '蚀骨巫医', f: 7, t: 3, df: .3, w: 1.1, mag0: .6, sp: 'orc_shaman' },
  digger:  { name: '掘墓者', f: 9, t: 5, df: .45, w: 1.5, sp: 'ogre' },
  icez:    { name: '冻尸', f: 11, t: 5, df: .3, w: 1, sp: 'ice_zombie' },
  iceskel: { name: '冰棘骨兵', f: 11, t: 4, df: .4, w: 1.2, first: 1, sp: 'skelet', hue: 'ice' },
  yeti:    { name: '雪蛮', f: 11, t: 6, df: .4, w: 1.7, sp: 'big_zombie', hue: 'ice' },
  crab:    { name: '霜甲蟹', f: 12, t: 12, df: .5, w: 1.1, solid: 1, sp: 'crab' },
  wisp:    { name: '霜灵', f: 13, t: 3, df: .3, w: 1.1, mag0: 1, sp: 'ghost', hue: 'ice' },
  shard:   { name: '镜灵', f: 16, t: 4, df: .35, w: 1, reflect: .1, sp: 'shard' },
  shade:   { name: '影子', f: 16, t: 5, df: .45, w: 1.3, shadow: 1, sp: 'ghost', hue: 'dark' },
  mknight: { name: '镜骑士', f: 17, t: 5, df: .5, w: 1.5, double: 1, sp: 'knight_m', hue: 'violet' },
  mage:    { name: '幻术师', f: 18, t: 3, df: .35, w: 1.2, mag0: .8, sp: 'wizzard_m', hue: 'violet' },
  mimic:   { name: '拟形箱', f: 18, t: 6, df: .4, w: 1.6, first: 1, sp: 'chest_mimic' },
  gearbug: { name: '齿轮甲虫', f: 21, t: 12, df: .5, w: 1, solid: 1, sp: 'crab', hue: 'brass' },
  clockw:  { name: '发条兵', f: 21, t: 4, df: .45, w: 1.2, double: 1, sp: 'masked_orc', hue: 'brass' },
  sentry:  { name: '钟楼哨兵', f: 22, t: 4, df: .5, w: 1.4, first: 1, sp: 'knight_f', hue: 'brass' },
  spark:   { name: '电火花', f: 23, t: 3, df: .3, w: 1.1, mag0: 1, sp: 'ghost', hue: 'gold' },
  automaton:{ name: '铜傀儡', f: 23, t: 5, df: .5, w: 1.6, ramp: 1, sp: 'golem', hue: 'brass' },
  imp:     { name: '熔岩小鬼', f: 26, t: 3, df: .3, w: 1, ramp: 1, sp: 'imp' },
  chort:   { name: '炎角魔', f: 26, t: 5, df: .45, w: 1.3, sp: 'chort' },
  golem:   { name: '黑曜傀儡', f: 26, t: 12, df: .5, w: 1.3, solid: 1, sp: 'golem' },
  flame:   { name: '烈焰术士', f: 26, t: 4, df: .35, w: 1.3, mag0: .7, aura: .12, sp: 'wizzard_f', hue: 'fire' },
  magma:   { name: '熔岩黏菌', f: 27, t: 6, df: .35, w: 1.4, sp: 'slime', hue: 'fire' },
  book:    { name: '噬字书', f: 31, t: 3, df: .4, w: 1, curse: 1, sp: 'book' },
  ink:     { name: '墨灵', f: 31, t: 4, df: .3, w: 1.1, mag0: .7, drain: .03, sp: 'muddy', hue: 'ink' },
  reader:  { name: '无面读者', f: 31, t: 5, df: .45, w: 1.3, reflect: .1, sp: 'necromancer' },
  warden:  { name: '书库守卫', f: 32, t: 5, df: .5, w: 1.6, first: 1, double: 1, sp: 'orc_warrior', hue: 'violet' },
  eye:     { name: '注视之眼', f: 34, t: 4, df: .4, w: 1.2, aura: .12, sp: 'eye' },
  ash:     { name: '灰烬行者', f: 36, t: 5, df: .35, w: 1, sp: 'zombie', hue: 'ash' },
  ashk:    { name: '王庭骑士', f: 36, t: 5, df: .5, w: 1.4, first: 1, double: 1, sp: 'knight_m', hue: 'ash' },
  ashm:    { name: '余烬祭司', f: 36, t: 4, df: .35, w: 1.2, mag0: .7, aura: .1, sp: 'necromancer', hue: 'fire' },
  wraith:  { name: '守夜亡魂', f: 37, t: 5, df: .45, w: 1.4, drain: .04, reflect: .08, sp: 'ghost', hue: 'ash' },
  demon:   { name: '焚世魔', f: 38, t: 7, df: .5, w: 2, ramp: 1, sp: 'big_demon' },
  boss1:   { name: '铁锈骑士 · 维恩', f: 5, t: 9, df: .6, w: 5, first: 1, boss: 1, sp: 'knight_m', hue: 'rust', big: 2 },
  boss2:   { name: '腐心巫祝 · 塞蕾', f: 10, t: 9, df: .5, w: 5, mag0: .4, drain: .12, boss: 1, sp: 'wizzard_f', hue: 'rot', big: 2 },
  boss3:   { name: '冰封歌者 · 伊瑟', f: 15, t: 9, df: .5, w: 5, mag0: 1, boss: 1, sp: 'elf_f', hue: 'ice', big: 2 },
  boss4:   { name: '无面画师 · 洛可', f: 20, t: 10, df: .8, w: 5, mirror: 1, boss: 1, sp: 'knight_f', hue: 'mirror', big: 2 },
  boss5:   { name: '停摆钟匠 · 奥托', f: 25, t: 9, df: .55, w: 5, multi: 4, boss: 1, sp: 'wizzard_m', hue: 'brass', big: 2 },
  boss6:   { name: '熔炉巨人 · 巴隆', f: 30, t: 9, df: .55, w: 5, ramp: 1, boss: 1, sp: 'big_demon', hue: 'fire', big: 1.6 },
  boss7:   { name: '无名司书', f: 35, t: 9, df: .5, w: 5, mag0: .5, curse: 1, boss: 1, sp: 'elf_m', hue: 'ink', big: 2 },
  boss8:   { name: '灰烬王', f: 40, t: 13, df: .6, w: 7, first: 1, mag0: .3, ramp: 1, boss: 1, sp: 'knight_m', hue: 'ash', big: 2.4 },
};
for (const [id, m] of Object.entries(MONSTERS)) Object.assign(m, { id }, MON_STATS[id] || { hp: 10, atk: 5, def: 1, mag: 0, gold: 1 }, m.reflect ? { reflect: m.reflect } : null);

export const TRAITS = {
  first: ['先攻', '开战先挨它一回合'],
  double: ['连击', '每回合打你两次'],
  multi: ['四连击', '每回合打你四次，每停一口钟少一次'],
  magic: ['魔攻', '无视防御，只有魔防挡得住'],
  solid: ['坚固', '防御永远只比你的攻击低 1；碎星锤能砸开'],
  drain: ['吸血', '战后按你当前血量再咬一口，血少时打更划算'],
  reflect: ['反伤', '每回合按你的攻击反弹'],
  ramp: ['增伤', '拖得越久打得越疼'],
  curse: ['诅咒', '战后带走你的一部分金币'],
  aura: ['领域', '走到它上下左右就会掉血'],
  shadow: ['影子', '被光束照到时血量减半'],
  mirror: ['镜像', '你多强它就多强，只有光能让它露出破绽'],
};
export const traitsOf = m => Object.keys(TRAITS).filter(k => k === 'magic' ? m.mag > 0 : m[k]);

export const KEY_NAME = { y: '黄钥匙', b: '蓝钥匙', r: '红钥匙' };
export const ITEMS = {
  a: { name: '攻击宝石', desc: '攻击提升' }, s: { name: '防御宝石', desc: '防御提升' }, m: { name: '魔防宝石', desc: '魔防提升' },
  h: { name: '小血瓶', desc: '恢复生命' }, H: { name: '大血瓶', desc: '恢复大量生命' },
  y: { name: '黄钥匙', desc: '打开黄门' }, b: { name: '蓝钥匙', desc: '打开蓝门' }, r: { name: '红钥匙', desc: '打开红门' },
  $: { name: '钱袋', desc: '一把金币' }, w: { name: '剑', desc: '攻击大幅提升' }, W: { name: '盾', desc: '防御大幅提升' }, Q: { name: '遗物', desc: '某位守夜人留下的东西' },
};
export const SWORDS = { 5: '旧铁剑', 8: '掘墓者短剑', 15: '霜刃', 20: '镜面剑', 25: '秒针', 30: '淬火重剑', 35: '无铭之剑' };
export const SHIELDS = { 5: '旧铁盾', 10: '骨甲盾', 15: '冰纹盾', 20: '无面盾', 25: '钟盘盾', 30: '黑曜盾', 35: '封皮盾' };

export const TOOLS = {
  pick: { name: '破墙镐', desc: '敲掉身边的一堵墙。首领层的墙敲不动。', aim: 1 },
  bomb: { name: '炸弹', desc: '炸掉身边的一只怪，没有金币。对首领无效。', aim: 1 },
  quake: { name: '地震卷轴', desc: '震碎这一层所有的墙。首领层无效。' },
  up: { name: '上楼翼', desc: '飞到上一层的同一个位置，那里必须是空地。' },
  down: { name: '下楼翼', desc: '飞到下一层的同一个位置，那里必须是空地。' },
  holy: { name: '圣水', desc: '恢复等于（攻击 + 防御）三倍的生命，越晚喝越值。' },
  mkey: { name: '万能钥匙', desc: '打开这一层所有的黄门。' },
};
export const TOOL_IDS = Object.keys(TOOLS);

export const ARTS = {
  lantern: { bit: 1, name: '余烬提灯', desc: '撞荆棘把它烧掉，撞火盆把它点亮。暗墙会透出微光。', line: '烛钻了进去，火苗一下子站直了。' },
  glove: { bit: 2, name: '磐石护手', desc: '推动巨石：压机关、填坑、填水。冰面上的巨石会一直滑下去。', line: '石头在你手里轻得像一句话。' },
  frost: { bit: 4, name: '霜语法杖', desc: '走向水面或岩浆就会结冰，每层三次。离开这一层后冰会化开，次数回满。', line: '杖尖碰到水，水忽然安静了。' },
  mirror: { bit: 8, name: '对称之镜', desc: '传送到以楼层中心对称的那一格。用过一次后，换一层才会恢复。', line: '镜子里的你先迈出了一步。', active: 1 },
  hook: { bit: 16, name: '鹰喙钩爪', desc: '隔着坑或水面对准钩桩走过去，就会飞到它跟前。', line: '绳子那头，有东西牢牢咬住了。' },
  hammer: { bit: 32, name: '碎星锤', desc: '砸开裂墙，也砸开「坚固」的壳。', line: '这一锤，前面三十层都听得见。' },
  bell: { bit: 64, name: '双相之铃', desc: '随时摇一下，红蓝方块虚实互换。', line: '铃声响过，书页翻到了背面。', active: 1 },
  wing: { bit: 128, name: '归巢之羽', desc: '飞往任何去过的楼层。', line: '维恩头盔上的那根羽毛，还记得每一级台阶。', active: 1 },
};
export const ART_IDS = Object.keys(ARTS);

export const RELICS = [
  { ch: 1, floor: 1, name: '褪色的剑穗', desc: '维恩出发那天，全村的孩子一人编了一股线。' },
  { ch: 2, floor: 9, name: '干枯的花环', desc: '塞蕾救活的第一个病人送的。花早就干了，结还打得很紧。' },
  { ch: 3, floor: 11, name: '裂开的口琴', desc: '伊瑟只会吹一首曲子，是哄妹妹睡觉的。' },
  { ch: 4, floor: 20, name: '没画完的自画像', desc: '洛可画过所有人，只差自己的眼睛。' },
  { ch: 5, floor: 24, name: '停在三点的怀表', desc: '奥托的女儿出生在三点整。' },
  { ch: 6, floor: 27, name: '孩子的铁皮小马', desc: '巴隆打过一千把剑，只打过一只玩具。' },
  { ch: 7, floor: 32, name: '写着两个名字的书签', desc: '一面是「薇拉」，另一面是你的名字。' },
];

// 祭坛：tier 由所在章决定，价格随总购买次数上涨
export const altarCost = n => 20 + 10 * n;
export const altarGain = f => { const t = Math.floor(chapterOf(f) / 2) + 1; return { hp: potion(f) * 2, atk: 2 * t, def: 3 * t }; };

export const gemValue = f => chapterOf(f);
const SMALL = [70, 160, 270, 390, 530, 690, 860, 1050];
export const potion = (f, big) => { const v = SMALL[chapterOf(f) - 1]; return big ? Math.round(v * 2.6 / 10) * 10 : v; };
export const swordValue = f => 8 + 2 * chapterOf(f);
export const swampDamage = f => Math.round(potion(f) * .15);

export const DIFF = [
  { id: 'easy', name: '旅人', desc: '怪物伤害 ×0.7，为故事而来', mul: .7 },
  { id: 'normal', name: '守夜人', desc: '标准难度，需要算账', mul: 1 },
  { id: 'hard', name: '炉心', desc: '怪物伤害 ×1.2，留给老玩家', mul: 1.2 },
];
