#!/bin/sh
# Copies just the app's own files into www/, the folder Capacitor packs into the iPhone app.
# Left out: the step-layout lab (cards.html, js/lab.js, css/cards.css), the storyboard and the mockups, which are for
# working on the design, not for people using the app.
set -e
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www/css www/js
cp index.html www/
cp css/style.css www/css/
for f in js/*.js; do [ "$f" = "js/lab.js" ] || cp "$f" www/js/; done
echo "www/ ready: $(ls www/js | wc -l | tr -d ' ') scripts"
