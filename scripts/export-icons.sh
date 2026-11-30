#!/bin/sh
# Draws every icon file from design/icons.html (its EXPORTS list) with headless Chrome, at its real size and with the
# real fonts, and puts each where it goes: the iPhone app's icon set and the website's icons/ folder.
# Run from the repo: sh scripts/export-icons.sh
set -e
cd "$(dirname "$0")/.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PAGE="file://$PWD/design/icons.html"
IOS=ios/App/App/Assets.xcassets/AppIcon.appiconset
mkdir -p icons
shot() {   # shot <name in EXPORTS> <size> <output file>
  # (headless Chrome's page is about 87px shorter than its window: a taller window, then the icon cut from the top left)
  "$CHROME" --headless=new --allow-file-access-from-files --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --default-background-color=00000000 \
    --window-size="$(($2 < 200 ? 200 : $2)),$(($2 + 200))" --virtual-time-budget=6000 --screenshot="$3" "$PAGE?render=$1" >/dev/null 2>&1
  osascript -l JavaScript scripts/crop-top.js "$3" "$2" "$2" >/dev/null
  echo "  $3"
}
echo "iPhone:"
shot ios/AppIcon-1024.png 1024 "$IOS/AppIcon-1024.png"
for s in "60 2 120" "60 3 180" "40 2 80" "40 3 120" "29 2 58" "29 3 87" "20 2 40" "20 3 60"; do
  set -- $s; shot "ios/Icon-$1@$2x.png" "$3" "$IOS/Icon-$1@$2x.png"
done
# (the App Store's icon may not have an alpha channel)
sips -s format jpeg "$IOS/AppIcon-1024.png" --out /tmp/appicon.jpg >/dev/null && sips -s format png /tmp/appicon.jpg --out "$IOS/AppIcon-1024.png" >/dev/null
echo "Website:"
shot web/favicon-16.png 16 icons/favicon-16.png
shot web/favicon-32.png 32 icons/favicon-32.png
shot web/apple-touch-icon.png 180 icons/apple-touch-icon.png
echo "Done."
