#!/bin/bash
# Opens the game in a browser that is already on Ubuntu
d="$(cd "$(dirname "$0")" && pwd)"
f="$d/index.html"; [ -f "$f" ] || f="$d/dist/index.html"
[ -f "$f" ] || { echo "index.html not found - extract the whole zip and try again."; exit 1; }
h=""; u="$f"; [ "$1" = test ] && { h="#test"; u="file://$f#test"; }   # ./play.sh test = menu with a level picker
for b in google-chrome google-chrome-stable chromium chromium-browser brave-browser; do command -v $b >/dev/null && exec "$b" --new-window --autoplay-policy=no-user-gesture-required "--app=file://$f$h" >/dev/null 2>&1; done
command -v firefox >/dev/null && exec firefox --new-window "$u" >/dev/null 2>&1
exec xdg-open "$u" >/dev/null 2>&1
