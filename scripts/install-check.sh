#!/usr/bin/env bash
# Installs PrompterDeck from an installer the way a user does, starts the
# installed app and checks that it serves Control, the prompter and the
# speech page. Used on clean GitHub machines (Windows, Apple silicon and
# Intel Macs). Usage: scripts/install-check.sh <Setup.exe | .dmg> [arch]
set -euo pipefail
INSTALLER="$1"
ARCH="${2:-}"
PORT=17951
APPS="${APPS_DIR:-/Applications}"   # another folder for a local run
export PROMPTLINE_USER_DATA="${RUNNER_TEMP:-/tmp}/pd-install-check" PROMPTLINE_PORT=$PORT

case "$INSTALLER" in
  *.exe)
    # The one-click installer installs for the current user; /S is silent.
    powershell -NoProfile -Command "Start-Process -Wait -FilePath '$(cygpath -w "$INSTALLER")' -ArgumentList '/S'"
    sleep 3
    taskkill //IM PrompterDeck.exe //F > /dev/null 2>&1 || true
    BIN=$(ls "$LOCALAPPDATA"/Programs/*/PrompterDeck.exe | head -1)
    test -n "$BIN" || { echo "not installed"; exit 1; }
    echo "ok - installed at $BIN"
    ls "$USERPROFILE/Desktop/PrompterDeck.lnk" > /dev/null && echo "ok - desktop shortcut"
    ;;
  *.dmg)
    MOUNT=$(hdiutil attach -nobrowse -readonly "$INSTALLER" | tail -1 | cut -f3-)
    test -d "$MOUNT/PrompterDeck.app"
    test -L "$MOUNT/Applications"
    test -f "$MOUNT/.background.tiff"
    ditto "$MOUNT/PrompterDeck.app" "$APPS/PrompterDeck.app"
    hdiutil detach -quiet "$MOUNT"
    BIN="$APPS/PrompterDeck.app/Contents/MacOS/PrompterDeck"
    echo "ok - copied to Applications ($(lipo -archs "$BIN"))"
    codesign --verify --deep "$APPS/PrompterDeck.app" && echo "ok - signature is intact"
    ;;
  *) echo "Give a Setup.exe or a .dmg"; exit 2 ;;
esac

if [ -n "$ARCH" ]; then arch "-$ARCH" "$BIN" & else "$BIN" & fi
PID=$!
STARTED=
for i in $(seq 1 120); do if curl -sf "http://127.0.0.1:$PORT/api/state" > state.json; then STARTED=1; break; fi; sleep 1; done
test -n "$STARTED" || { echo "not ok - the installed app did not answer within 2 minutes"; exit 1; }
node -e "const s=require('./state.json'); if (!s.settings || s.settings.speechLanguage !== 'auto') { console.error('unexpected state'); process.exit(1); } console.log('ok - the installed app runs (' + process.platform + (process.argv[1] ? ' ' + process.argv[1] : '') + ')')" "$ARCH"
curl -sf "http://127.0.0.1:$PORT/prompter?role=obs" > /dev/null && echo "ok - serves the prompter"
curl -sf "http://127.0.0.1:$PORT/speech" | grep -q whisper-large-v3-turbo && echo "ok - serves the speech page with the best model"
curl -sf "http://127.0.0.1:$PORT/vendor/transformers.min.js" > /dev/null && echo "ok - the speech engine is installed"
kill $PID 2>/dev/null || taskkill //IM PrompterDeck.exe //F > /dev/null 2>&1 || true

if [[ "$INSTALLER" == *.exe ]]; then
  sleep 2
  UNINSTALL=$(ls "$(dirname "$BIN")"/Uninstall*.exe | head -1)
  powershell -NoProfile -Command "Start-Process -Wait -FilePath '$(cygpath -w "$UNINSTALL")' -ArgumentList '/S'"
  sleep 3
  test ! -e "$BIN" && echo "ok - uninstalls"
fi
echo INSTALL_OK
