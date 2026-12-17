'use strict';
// Watches which slide PowerPoint is showing. A small helper (AppleScript on a
// Mac, PowerShell on Windows) asks PowerPoint four times a second and prints a
// line only when something changes, plus a heartbeat every few seconds. It
// never starts PowerPoint and only reads: it does not change the show.
//
// Line format: "show\t<slide index>\t<slide id>\t<slide count>\t<file>",
// "none" (no slide show), or "error\t<code>\t<message>".
const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAC_SCRIPT = `
on run
  set lastLine to ""
  set beat to 0
  repeat
    set lineOut to "none"
    try
      if application id "com.microsoft.Powerpoint" is running then
        with timeout of 3 seconds
          tell application id "com.microsoft.Powerpoint"
            if (count of slide show windows) > 0 then
              set slideIndex to slide index of slide of slideshow view of slide show window 1
              set slideNumberId to slide ID of slide of slideshow view of slide show window 1
              set slideCount to count of slides of presentation of slide show window 1
              set fileName to full name of presentation of slide show window 1
              set lineOut to "show" & tab & slideIndex & tab & slideNumberId & tab & slideCount & tab & fileName
            end if
          end tell
        end timeout
      end if
    on error errText number errNumber
      set lineOut to "error" & tab & errNumber & tab & errText
    end try
    set beat to beat + 1
    if lineOut is not lastLine or beat > 15 then
      log lineOut
      set lastLine to lineOut
      set beat to 0
    end if
    delay 0.25
  end repeat
end run
`;

// Windows PowerShell 5.1. COM references are released after every look, so
// PowerPoint can close normally while PrompterDeck keeps watching.
const WINDOWS_SCRIPT = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$parentId = [int]$env:PROMPTLINE_PARENT_PID
$last = ''
$beat = 0
while ($true) {
  if ($parentId -and -not (Get-Process -Id $parentId -ErrorAction SilentlyContinue)) { exit 0 }
  $line = 'none'
  if (Get-Process -Name POWERPNT -ErrorAction SilentlyContinue) {
    $app = $null; $windows = $null; $window = $null; $view = $null; $slide = $null; $pres = $null; $slides = $null
    try {
      $app = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
      $windows = $app.SlideShowWindows
      if ($windows.Count -gt 0) {
        $window = $windows.Item(1)
        $view = $window.View
        $pres = $window.Presentation
        $slides = $pres.Slides
        $slide = $view.Slide
        $line = "show\`t$($slide.SlideIndex)\`t$($slide.SlideID)\`t$($slides.Count)\`t$($pres.FullName)"
      }
    } catch {
      $code = $_.Exception.HResult
      if ($_.Exception.InnerException) { $code = $_.Exception.InnerException.HResult }
      if ($code -eq -2147221021) { $line = 'none' } else { $line = "error\`t$code\`t$($_.Exception.Message -replace '\\s+', ' ')" }
    } finally {
      foreach ($o in @($slide, $slides, $pres, $view, $window, $windows, $app)) {
        if ($null -ne $o) { try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($o) } catch {} }
      }
    }
  }
  $beat++
  if ($line -ne $last -or $beat -gt 15) {
    [Console]::Out.WriteLine($line)
    [Console]::Out.Flush()
    $last = $line
    $beat = 0
  }
  Start-Sleep -Milliseconds 250
}
`;

// Mac: -1743 = not allowed to control PowerPoint; -600/-609 = PowerPoint quit.
// Windows: busy or the show is on its end screen; these pass in a moment.
const MAC_PERMISSION = new Set([-1743, -10004]);
const MAC_GONE = new Set([-600, -609, -903]);

function parseLine(line, platform = process.platform) {
  // Windows ends lines with \r\n; the \r stays when lines are split at \n.
  const parts = String(line).replace(/[\r\n]+$/, '').split('\t');
  if (parts[0] === 'none') return { status: 'idle' };
  if (parts[0] === 'show' && parts.length >= 5) {
    const number = Number(parts[1]);
    if (!Number.isInteger(number) || number < 1) return { status: 'busy' };
    return { status: 'showing', number, id: Number(parts[2]) || 0, total: Number(parts[3]) || 0, file: parts.slice(4).join('\t') };
  }
  if (parts[0] === 'error') {
    const code = Number(parts[1]);
    if (platform === 'darwin' && MAC_PERMISSION.has(code)) return { status: 'permission', code };
    if (platform === 'darwin' && MAC_GONE.has(code)) return { status: 'idle' };
    return { status: 'busy', code, message: parts.slice(2).join(' ') };
  }
  return null;
}

// PowerPoint reports files kept in OneDrive as web addresses. Personal
// OneDrive files are also on disk; find that copy when there is one.
function localFile(name, { platform = process.platform, env = process.env, home = os.homedir(), exists = fs.existsSync } = {}) {
  const text = String(name || '');
  if (!/^https?:\/\//i.test(text)) return text;
  let url;
  try { url = new URL(text); } catch { return null; }
  if (url.hostname !== 'd.docs.live.net') return null;
  const rest = url.pathname.split('/').slice(2).map((p) => decodeURIComponent(p));
  const roots = platform === 'win32'
    ? [env.OneDriveConsumer, env.OneDrive].filter(Boolean)
    : [path.join(home, 'Library', 'CloudStorage', 'OneDrive-Personal'), path.join(home, 'OneDrive')];
  for (const root of roots) {
    const candidate = path.join(root, ...rest);
    if (exists(candidate)) return candidate;
  }
  return null;
}

class SlideShowWatcher extends EventEmitter {
  constructor({ platform = process.platform, fakeFile = process.env.PROMPTLINE_FAKE_POWERPOINT, spawnImpl = spawn } = {}) {
    super();
    this.platform = platform;
    this.fakeFile = fakeFile || '';
    this.spawnImpl = spawnImpl;
    this.child = null;
    this.running = false;
    this.restartTimer = null;
    this.state = { status: 'starting' };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.state = { status: 'starting' };
    if (this.fakeFile) this.startFake();
    else this.startHelper();
  }

  stop() {
    this.running = false;
    clearTimeout(this.restartTimer);
    clearInterval(this.fakeTimer);
    if (this.child) { try { this.child.kill(); } catch { /* already gone */ } }
    this.child = null;
    this.update({ status: 'off' });
  }

  update(state) {
    if (!state) return;
    const before = JSON.stringify(this.state);
    this.state = state;
    if (JSON.stringify(state) !== before || state.status === 'showing') this.emit('state', state);
  }

  // Tests write helper lines to a file instead of running PowerPoint.
  // Reads the file ten times a second: its last line is what the helper would
  // have printed last.
  startFake() {
    let last = null;
    const read = () => {
      let text = '';
      try { text = fs.readFileSync(this.fakeFile, 'utf8'); } catch { /* not there yet */ }
      if (text === last) return;
      last = text;
      const lines = text.split('\n').filter(Boolean);
      this.update(lines.length ? parseLine(lines[lines.length - 1], this.platform) : { status: 'idle' });
    };
    this.fakeTimer = setInterval(read, 100);
    read();
  }

  startHelper() {
    let child;
    try {
      if (this.platform === 'darwin') {
        child = this.spawnImpl('/usr/bin/osascript', ['-e', MAC_SCRIPT], { stdio: ['ignore', 'ignore', 'pipe'] });
      } else if (this.platform === 'win32') {
        const shell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
        const encoded = Buffer.from(WINDOWS_SCRIPT, 'utf16le').toString('base64');
        child = this.spawnImpl(shell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
          stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, PROMPTLINE_PARENT_PID: String(process.pid) }
        });
      } else {
        this.update({ status: 'unsupported' });
        return;
      }
    } catch (err) {
      this.update({ status: 'error', message: err.message });
      return this.scheduleRestart(5000);
    }
    this.child = child;
    // AppleScript's "log" writes to stderr; PowerShell writes to stdout.
    const stream = this.platform === 'darwin' ? child.stderr : child.stdout;
    let buffer = '';
    let errors = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, i);
        buffer = buffer.slice(i + 1);
        const state = parseLine(line, this.platform);
        if (state) this.update(state);
        else errors = (errors + line).slice(-500);
        this.lastOutput = errors;
      }
    });
    if (this.platform === 'win32') child.stderr.on('data', (d) => { errors = (errors + d).slice(-500); this.lastOutput = errors; });
    child.on('error', (err) => { errors = err.message; });
    child.on('exit', () => {
      if (this.child !== child) return;
      this.child = null;
      if (!this.running) return;
      // PowerPoint for Mac missing: AppleScript cannot even compile the helper.
      if (/-1728|-2741|-10814|Can.t get application|Can’t get application/i.test(errors)) {
        this.update({ status: 'missing' });
        return this.scheduleRestart(30000);
      }
      this.update({ status: 'error', message: errors.trim().slice(-200) });
      this.scheduleRestart(3000);
    });
  }

  scheduleRestart(ms) {
    clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => { if (this.running && !this.child) this.startHelper(); }, ms);
    if (this.restartTimer.unref) this.restartTimer.unref();
  }
}

module.exports = { SlideShowWatcher, parseLine, localFile, MAC_SCRIPT, WINDOWS_SCRIPT };
