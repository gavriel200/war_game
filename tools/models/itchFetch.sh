#!/bin/sh
# usage: fetch.sh <itch game url> <out dir>  -- downloads every file of a free itch.io pack
U="$1"; OUT="$2"; mkdir -p "$OUT"; J="$OUT/cookies.txt"
curl -s -c "$J" -b "$J" "$U/purchase" -o "$OUT/purchase.html"
T=$(grep -oE 'csrf_token" value="[^"]+"' "$OUT/purchase.html" | head -1 | sed 's/.*value="//;s/"$//')
curl -s -c "$J" -b "$J" -X POST "$U/download_url" --data-urlencode "csrf_token=$T" -o "$OUT/dl.json"
D=$(python -c "import json,sys;print(json.load(open(sys.argv[1]))['url'])" "$OUT/dl.json")
KEY=$(echo "$D" | sed 's|.*/download/||')
curl -s -c "$J" -b "$J" "$D" -o "$OUT/downloads.html"
T2=$(grep -oE '<meta name="csrf_token" value="[^"]+"' "$OUT/downloads.html" | head -1 | sed 's/.*value="//;s/"$//')
[ -z "$T2" ] && T2=$T
python - "$OUT/downloads.html" > "$OUT/uploads.txt" <<'PY'
import re,sys
s=open(sys.argv[1],encoding='utf8',errors='ignore').read()
for uid,name in re.findall(r'data-upload_id="(\d+)".*?class="name"[^>]*title="([^"]+)"',s,re.S): print(uid+'\t'+name)
PY
while IFS="$(printf '\t')" read -r UPID NAME; do
  curl -s -c "$J" -b "$J" -X POST "$U/file/$UPID?source=game_download&after_download_lightbox=1&as_props=1" -H "X-Requested-With: XMLHttpRequest" --data-urlencode "csrf_token=$T2" -o "$OUT/f.json"
  F=$(python -c "import json,sys;print(json.load(open(sys.argv[1])).get('url',''))" "$OUT/f.json")
  echo "fetch $NAME"; [ -n "$F" ] && curl -sL -o "$OUT/$NAME" "$F"
done < "$OUT/uploads.txt"
ls -la "$OUT"
