#!/usr/bin/env bash
# Installs PrompterDeck from an installer the way a user does, starts the
# installed app and checks that it serves Control, the prompter and the
# speech page. Used on clean GitHub machines (Windows, Apple silicon and
# Intel Macs). Usage: scripts/install-check.sh <Setup.exe | .dmg> [arch]
#
# OLD_INSTALLER=<file>  installs that version first, writes a script in it and
#                       checks that the script is still there after the update.
# KEEP_INSTALLED=1      leaves the app installed and puts its path in
#                       $GITHUB_ENV as PROMPTLINE_APP_EXE, for further checks.
set -euo pipefail
INSTALLER="$1"
ARCH="${2:-}"
PORT=17951
APPS="${APPS_DIR:-/Applications}"   # another folder for a local run
DATA="${RUNNER_TEMP:-/tmp}/pd-install-check"
rm -rf "$DATA"
export PROMPTLINE_USER_DATA="$DATA" PROMPTLINE_PORT=$PORT PROMPTLINE_NO_AUTO_DOWNLOAD=1

install() {
  case "$1" in
    *.exe)
      # The one-click installer installs for the current user; /S is silent.
      powershell -NoProfile -Command "Start-Process -Wait -FilePath '$(cygpath -w "$1")' -ArgumentList '/S'"
      sleep 3
      taskkill //IM PrompterDeck.exe //F > /dev/null 2>&1 || true
      BIN=$(ls "$LOCALAPPDATA"/Programs/*/PrompterDeck.exe | head -1)
      test -n "$BIN" || { echo "not installed"; exit 1; }
      echo "ok - installed at $BIN"
      ls "$USERPROFILE/Desktop/PrompterDeck.lnk" > /dev/null && echo "ok - desktop shortcut"
      ;;
    *.dmg)
      MOUNT=$(hdiutil attach -nobrowse -readonly "$1" | tail -1 | cut -f3-)
      test -d "$MOUNT/PrompterDeck.app"
      test -L "$MOUNT/Applications"
      test -f "$MOUNT/.background.tiff"
      rm -rf "$APPS/PrompterDeck.app"   # Finder: Replace
      ditto "$MOUNT/PrompterDeck.app" "$APPS/PrompterDeck.app"
      hdiutil detach -quiet "$MOUNT"
      BIN="$APPS/PrompterDeck.app/Contents/MacOS/PrompterDeck"
      echo "ok - copied to Applications ($(lipo -archs "$BIN"))"
      codesign --verify --deep "$APPS/PrompterDeck.app" && echo "ok - signature is intact"
      ;;
    *) echo "Give a Setup.exe or a .dmg"; exit 2 ;;
  esac
}
start() {
  if [ -n "$ARCH" ]; then arch "-$ARCH" "$BIN" & else "$BIN" & fi
  PID=$!
  for _ in $(seq 1 120); do curl -sf "http://127.0.0.1:$PORT/api/state" > state.json && return; sleep 1; done
  echo "not ok - the installed app did not answer within 2 minutes"; exit 1
}
stop() {
  kill $PID 2>/dev/null || true
  if [ "${OS:-}" = "Windows_NT" ]; then taskkill //IM PrompterDeck.exe //F > /dev/null 2>&1 || true; fi
  for _ in $(seq 1 20); do curl -sf "http://127.0.0.1:$PORT/api/state" > /dev/null || return 0; sleep 1; done
}

if [ -n "${OLD_INSTALLER:-}" ]; then
  echo "-- the older version first"
  install "$OLD_INSTALLER"
  start
  node -e "const ws = new WebSocket('ws://127.0.0.1:$PORT/ws?role=control'); ws.onopen = () => { ws.send(JSON.stringify({ cmd: 'script', value: { title: 'Kept', text: 'Kept after the update. Čuvaj.' } })); ws.send(JSON.stringify({ cmd: 'settings', value: { speed: 9 } })); setTimeout(() => process.exit(0), 1500); }"
  stop
  echo "-- now the update"
fi

install "$INSTALLER"
start
node -e "const s=require('./state.json'); if (!s.settings || s.settings.speechLanguage !== 'auto' || !('speechSet' in s.settings)) { console.error('unexpected state'); process.exit(1); } console.log('ok - the installed app runs (' + process.platform + (process.argv[1] ? ' ' + process.argv[1] : '') + ')')" "$ARCH"
if [ -n "${OLD_INSTALLER:-}" ]; then
  node -e "const s=require('./state.json'); if (s.script.text !== 'Kept after the update. Čuvaj.' || s.settings.speed !== 9) { console.error('not ok - lost in the update', s.script, s.settings.speed); process.exit(1); } console.log('ok - the script and settings are still there after the update')"
fi
curl -sf "http://127.0.0.1:$PORT/prompter?role=obs" > /dev/null && echo "ok - serves the prompter"
curl -sf "http://127.0.0.1:$PORT/speech" | grep -q whisper-large-v3-turbo && echo "ok - serves the speech page with the best model"
curl -sf "http://127.0.0.1:$PORT/vendor/transformers.min.js" > /dev/null && echo "ok - the speech engine is installed"
stop

if [ -n "${KEEP_INSTALLED:-}" ]; then
  if [[ "$INSTALLER" == *.exe ]]; then BIN=$(cygpath -w "$BIN"); fi
  echo "PROMPTLINE_APP_EXE=$BIN" >> "${GITHUB_ENV:-/dev/null}"
elif [[ "$INSTALLER" == *.exe ]]; then
  sleep 2
  UNINSTALL=$(ls "$(dirname "$BIN")"/Uninstall*.exe | head -1)
  powershell -NoProfile -Command "Start-Process -Wait -FilePath '$(cygpath -w "$UNINSTALL")' -ArgumentList '/S'"
  sleep 3
  test ! -e "$BIN" && echo "ok - uninstalls"
fi
echo INSTALL_OK
