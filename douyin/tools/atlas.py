# 把角色贴图写成代码：调色板 + 行程编码。启动时直接画到画布上，不用等图片加载（平台网页预览里图片回调可能一直不来）
# 改了 assets/atlas.png 后重跑：python3 douyin/tools/atlas.py（需要 Pillow）
import json, os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); im = Image.open(R + '/assets/atlas.png').convert('RGBA'); w, h = im.size; px = list(im.getdata()); pal = {}; runs = []
assert all(p[3] in (0, 255) for p in px), '贴图里有半透明像素'
i = 0
while i < len(px):
    j = i; k = px[i] if px[i][3] else None
    while j < len(px) and (px[j] if px[j][3] else None) == k and j // w == i // w: j += 1
    runs += [0 if k is None else pal.setdefault('#%02x%02x%02x' % k[:3], len(pal) + 1), j - i]; i = j
s = ','.join(f'{runs[n]:x}.{runs[n+1]:x}' for n in range(0, len(runs), 2))
open(R + '/douyin/atlas-data.js', 'w').write(f'// 由 tools/atlas.py 生成\nexport default {{ w: {w}, h: {h}, pal: {json.dumps(list(pal))}, runs: "{s}" }};\n'); print(w, h, len(pal), '色', len(s) // 1024, 'KB')
