"""Speech synthesis with Kokoro (runs on this computer, nothing is sent to the internet).
Called by tools/voice.mjs:  tools/.venv/bin/python tools/tts_kokoro.py jobs.json
jobs.json: [{ "text": "...", "voice": "af_heart", "speed": 1.0, "lang": "en-us", "gap": 0.5, "pron": {"Word": "phonemes"}, "out": "/abs/file.wav" }]
Paragraphs (separated by an empty line) are spoken one by one with `gap` seconds of silence between them.
"""
import json, re, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).resolve().parent
kokoro = Kokoro(str(HERE / "kokoro" / "kokoro-v1.0.onnx"), str(HERE / "kokoro" / "voices-v1.0.bin"))

for job in json.loads(Path(sys.argv[1]).read_text()):
    parts = [p.strip() for p in re.split(r"\n\s*\n", job["text"]) if p.strip()]
    chunks, sr = [], 24000
    for i, part in enumerate(parts):
        lang = job.get("lang", "en-us")
        phonemes = kokoro.tokenizer.phonemize(re.sub(r"\s+", " ", part), lang)
        # exact sounds for words the engine misreads: swap its guess for the given phonemes
        for word, target in (job.get("pron") or {}).items():
            guess = kokoro.tokenizer.phonemize(word, lang)
            phonemes = phonemes.replace(guess, target)
        samples, sr = kokoro.create(phonemes, voice=job["voice"], speed=job.get("speed", 1.0), lang=lang, is_phonemes=True)
        if i:
            chunks.append(np.zeros(int(sr * job.get("gap", 0.5)), dtype=np.float32))
        chunks.append(np.asarray(samples, dtype=np.float32))
    sf.write(job["out"], np.concatenate(chunks), sr)
    print("ok", Path(job["out"]).name, flush=True)
