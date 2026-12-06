#!/bin/sh
# Copies just the app's own files into www/, the folder Capacitor packs into the iPhone app.
# Left out: the step-layout lab (cards.html, js/lab.js, css/cards.css), and the storyboard, which are for
# working on the design, not for people using the app.
# The app's fonts are bundled (fonts/): its page loads fonts/fonts.css instead of Google Fonts, so it starts at once
# and works offline. (If a tile ever gets a new character, fonts/ needs that character too: see fonts/fonts.css.)
set -e
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www/css www/js www/fonts www/sfx
# (and no pinch-zoom in the app: the website keeps it)
perl -ne 's|initial-scale=1.0, viewport-fit=cover|initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover|; next if /fonts\.(googleapis|gstatic)\.com/; s|(<link rel="stylesheet" href="css/style.css[^"]*">)|<link rel="stylesheet" href="fonts/fonts.css">\n$1|; print' index.html > www/index.html
cp css/style.css www/css/
cp fonts/*.woff2 fonts/fonts.css www/fonts/
cp sfx/*.mp3 www/sfx/   # (the tile, dice and mixing sounds: js/sound.js)
cp -R js/lib www/js/
for f in js/*.js; do [ "$f" = "js/lab.js" ] || cp "$f" www/js/; done
grep -q "googleapis" www/index.html && { echo "build-app: a Google Fonts link is still in www/index.html" >&2; exit 1; }
grep -q "fonts/fonts.css" www/index.html || { echo "build-app: the bundled fonts link is missing from www/index.html" >&2; exit 1; }
echo "www/ ready: $(ls www/js | wc -l | tr -d ' ') scripts, $(ls www/fonts/*.woff2 | wc -l | tr -d ' ') fonts"
