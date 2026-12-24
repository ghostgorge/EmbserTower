# 把 0x72 DungeonTileset II（CC0）里用到的帧拼成一张图集：assets/atlas.png + assets/atlas.json
# 用法：python tools/atlas.py <frames 目录>
import sys, json, glob, os
from PIL import Image
src = sys.argv[1]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
names = 'big_demon big_zombie chort goblin ice_zombie imp masked_orc muddy necromancer ogre orc_shaman orc_warrior skelet swampy tiny_zombie wogol zombie elf_f elf_m knight_f knight_m lizard_m wizzard_f wizzard_m'.split()
frames = {}
for n in names:
    a = sorted(glob.glob(f'{src}/{n}_idle_anim_f?.png')); r = sorted(glob.glob(f'{src}/{n}_run_anim_f?.png'))
    frames[n] = a; 
    if r and n in ('knight_m', 'knight_f', 'elf_f', 'elf_m', 'lizard_m'): frames[n + '_run'] = r
frames['chest_mimic'] = sorted(glob.glob(f'{src}/chest_mimic_open_anim_f?.png')); frames['chest'] = sorted(glob.glob(f'{src}/chest_full_open_anim_f?.png'))
for w in 'regular_sword rusty_sword knight_sword big_hammer red_magic_staff golden_sword anime_sword lavish_sword duel_sword katana red_gem_sword'.split(): frames['w_' + w] = [f'{src}/weapon_{w}.png']
frames['flask'] = [f'{src}/flask_red.png']; frames['flask_big'] = [f'{src}/flask_big_red.png']; frames['flask_holy'] = [f'{src}/flask_big_yellow.png']; frames['coin'] = sorted(glob.glob(f'{src}/coin_anim_f?.png'))
W = 256; x = y = h = 0; im = Image.new('RGBA', (W, 1024)); out = {}
for n, fs in sorted(frames.items(), key=lambda kv: -Image.open(kv[1][0]).height):
    out[n] = []
    for f in fs:
        a = Image.open(f).convert('RGBA')
        if x + a.width > W: x = 0; y += h; h = 0
        im.paste(a, (x, y)); out[n].append([x, y, a.width, a.height]); x += a.width; h = max(h, a.height)
im = im.crop((0, 0, W, y + h)); im.save(root + '/atlas.png', optimize=True); json.dump(out, open(root + '/atlas.json', 'w'), separators=(',', ':'))
print(im.size, os.path.getsize(root + '/atlas.png'), len(out))
