"""Checks the voice-over by ear substitute: transcribes every voice/*.mp3 with a local speech
recogniser (faster-whisper) and compares it with the line it should say.
Run:  /home/Bakai/Projects/BAKAI-RUS-ad/.venv/bin/python tools/check_voice.py
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

ROOT = Path(__file__).resolve().parent.parent
VOICE = ROOT / "voice"
lines = json.loads((VOICE / ".lines.json").read_text())
manifest = json.loads((VOICE / "manifest.json").read_text())
model = WhisperModel("small", device="cpu", compute_type="int8")

def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)

def words(s):
    return re.findall(r"[a-z']+", s.lower().replace("’", "'"))

bad = 0
for lid, text in lines.items():
    entry = manifest.get(lid)
    if not entry:
        print(f"MISSING {lid}"); bad += 1; continue
    audio = load(VOICE / entry["f"])
    peak = float(np.abs(audio).max()) if len(audio) else 0.0
    segs, _ = model.transcribe(audio, language="en", beam_size=3)
    heard = " ".join(s.text.strip() for s in segs)
    want, got = words(text), words(heard)
    gotset = set(got)
    hit = sum(1 for w in want if w in gotset)
    score = hit / max(1, len(want))
    flag = "ok " if score >= 0.85 and peak > 0.1 else "LOW"
    if flag == "LOW": bad += 1
    print(f"{flag} {score:4.0%} {entry['d']:5.1f}s peak {peak:.2f} {lid}: {heard[:110]}")
print(f"\n{len(lines)} lines checked, {bad} need a look")
sys.exit(1 if bad else 0)
