#!/usr/bin/env python3
"""Makes the speaker the app listens to while record.cjs films Follow my words.

The video itself is silent: this voice only goes into the app as its
microphone, so the prompter really follows a speech. It is macOS
text-to-speech (Daniel).

- build/audio/speaker-16000.wav: 2 s of silence, the first paragraph, a 1.6 s
  pause, the last paragraph (skipping the middle one), then 40 s of silence.
- build/audio/speaker.json: when each paragraph starts and ends.

To use a real voice instead, record a file with the same name and timing."""
import json
import os
import subprocess
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
WORK = os.environ.get('PROMO_WORK') or os.path.join(ROOT, 'marketing', 'video', 'build')
A = os.path.join(WORK, 'audio')
os.makedirs(A, exist_ok=True)

SPEAKER, SPEAKER_RATE = 'Daniel', '160'
PARAGRAPHS = [
    'Good evening, and thank you for coming. Tonight is all about the people who make our city a better place to live.',
    'Before we begin, a big thank you to everyone who helped tonight. Please welcome our first speaker.',
]
LEAD, GAP = 2.0, 1.6


def say(voice, rate, text, aiff):
    subprocess.run(['say', '-v', voice, '-r', rate, '-o', aiff, text], check=True)


def to_wav(src, dst, rate):
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', f'LEI16@{rate}', '-c', '1', src, dst], check=True)


def frames(path):
    with wave.open(path, 'rb') as w:
        return w.readframes(w.getnframes())


RATE = 16000
parts = []
for i, text in enumerate(PARAGRAPHS, 1):
    aiff, wav = os.path.join(A, f'sp{i}.aiff'), os.path.join(A, f'sp{i}.wav')
    say(SPEAKER, SPEAKER_RATE, text, aiff)
    to_wav(aiff, wav, RATE)
    parts.append(frames(wav))
    os.remove(aiff)
    os.remove(wav)

silence = lambda s: b'\x00\x00' * int(RATE * s)
with wave.open(os.path.join(A, 'speaker-16000.wav'), 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(RATE)
    w.writeframes(silence(LEAD) + parts[0] + silence(GAP) + parts[1] + silence(40))
d1, d2 = (len(p) / 2 / RATE for p in parts)
timing = {'para1': [LEAD, LEAD + d1], 'para2': [LEAD + d1 + GAP, LEAD + d1 + GAP + d2]}
json.dump({'texts': PARAGRAPHS, **timing}, open(os.path.join(A, 'speaker.json'), 'w'), indent=1)
print('VOICES_OK', A, json.dumps(timing))
