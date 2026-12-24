#!/bin/sh
# 从 Google Fonts 取思源宋体（SIL OFL 1.1），只保留游戏里用到的字。需要 python3 + fonttools + brotli。
set -e; cd "$(dirname "$0")/.."; T="${TMPDIR:-/tmp}/ember-font"; mkdir -p "$T" assets/fonts
node -e "
const fs=require('fs');let s='';for(const f of fs.readdirSync('src'))if(/\.(js|css)$/.test(f))s+=fs.readFileSync('src/'+f,'utf8');s+=fs.readFileSync('index.html','utf8');for(let i=32;i<127;i++)s+=String.fromCharCode(i);
fs.writeFileSync('$T/chars.txt',[...new Set(s)].filter(c=>c>=' ').join(''))"
for w in 600 700; do [ -f "$T/$w.ttf" ] || curl -fsS -A 'Mozilla/5.0' "$(curl -fsS -A 'Mozilla/5.0' "https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@$w" | grep -o 'https://[^)]*' | head -1)" -o "$T/$w.ttf"
python3 -m fontTools.subset "$T/$w.ttf" --text-file="$T/chars.txt" --flavor=woff2 --layout-features='*' --output-file="assets/fonts/ember-$w.woff2"; done; ls -l assets/fonts
