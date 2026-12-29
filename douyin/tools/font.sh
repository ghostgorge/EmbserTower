#!/bin/sh
# 按抖音版用到的字裁思源宋体（平台不收 woff2）。需要 fonttools；原始字体 NotoSerifSC[wght].ttf 来自 github.com/google/fonts（OFL 1.1）
# 用法：sh douyin/tools/font.sh <NotoSerifSC[wght].ttf>
set -e; cd "$(dirname "$0")/../.."; T=$(mktemp -d); mkdir -p douyin/fonts
cat douyin/*.js douyin/scenes/*.js src/data.js src/story.js src/hint.js src/floors.js > "$T/t.txt"; printf ' 0123456789+-×/:.,%%#！？，。、：（）·「」『』…—▼　' >> "$T/t.txt"
fonttools varLib.instancer "$1" wght=650 -q -o "$T/n.ttf"; pyftsubset "$T/n.ttf" --text-file="$T/t.txt" --output-file=douyin/fonts/serif.ttf --layout-features='' --no-hinting
rm -rf "$T"; ls -la douyin/fonts
