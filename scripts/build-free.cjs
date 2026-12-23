'use strict';
// Build from an allowlist in a separate package. In particular, the app
// name also determines the Windows install folder and Chromium profile.
const fs = require('node:fs');
const path = require('node:path');
const { build, Platform, Arch } = require('electron-builder');
const root = path.join(__dirname, '..');
const base = require('../package.json');

async function packageFree(platform) {
  if (!['mac', 'win'].includes(platform)) throw new Error('Expected mac or win');
  const mac = platform === 'mac';
  const output = path.join(root, 'release', 'free', platform);
  fs.mkdirSync(output, { recursive: true });
  const projectDir = fs.mkdtempSync(path.join(output, 'source-'));
  const productName = 'PrompterDeck Trial';
  try {
    for (const file of ['LICENSE', 'src/free', 'ui/free', 'ui/script-format.js', 'assets/icon.png']) {
      fs.cpSync(path.join(root, file), path.join(projectDir, file), { recursive: true });
    }
    fs.writeFileSync(path.join(projectDir, 'package.json'), JSON.stringify({
      name: 'prompterdeck-trial', productName, main: 'src/free/main.cjs', version: base.version,
      author: base.author, license: base.license, homepage: base.homepage,
      description: 'A local teleprompter with adjustable scrolling speed and type size.'
    }));
    await build({
      projectDir, publish: 'never',
      targets: mac ? Platform.MAC.createTarget('dmg', Arch.universal) : Platform.WINDOWS.createTarget('nsis', Arch.x64),
      config: {
        appId: 'io.github.srdjankotarlic.prompterdeck.trial', productName,
        extraResources: base.build.extraResources,
        directories: { output }, electronVersion: base.devDependencies.electron, npmRebuild: false,
        mac: {
          category: base.build.mac.category, minimumSystemVersion: base.build.mac.minimumSystemVersion,
          identity: '-', hardenedRuntime: false, icon: 'assets/icon.png',
          artifactName: 'PrompterDeck-Trial-Mac-universal.${ext}'
        },
        dmg: { title: productName },
        win: {
          icon: 'assets/icon.png', signExecutable: false,
          artifactName: 'PrompterDeck-Trial-Windows-x64.${ext}'
        },
        nsis: { ...base.build.nsis, shortcutName: productName }
      }
    });
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
}
packageFree(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
