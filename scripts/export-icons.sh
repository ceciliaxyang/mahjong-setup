#!/bin/sh
# Makes every icon file. The app's come from design/app-icon/icon.png; the website's are drawn from design/icons.html
# (its EXPORTS list) by headless Chrome, at their real size and with the real fonts.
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
echo "iPhone and iPad:"
# (the app's icon is one picture, design/app-icon/icon.png, made smaller. It was rendered in the icon playground
#  with design/app-icon/settings.json. No alpha: the App Store won't take it)
for f in "$IOS"/*.png; do
  n=$(sips -g pixelWidth "$f" | awk '/pixelWidth/{print $2}')
  sips -z "$n" "$n" design/app-icon/icon.png --out "$f" >/dev/null; echo "  $f"
done
echo "Website:"
shot web/favicon-16.png 16 icons/favicon-16.png
shot web/favicon-32.png 32 icons/favicon-32.png
shot web/apple-touch-icon.png 180 icons/apple-touch-icon.png
echo "Done."
