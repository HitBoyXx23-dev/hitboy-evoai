# HitBoy EvoAI

Engine v0.10.79. Windows app v0.0.1 remains planned. We are working on transforming Node.js into Rust and Hust; src-nodejs is the active implementation.

Run `run.bat` with Node.js 22+. No NSIS or manual Python installation.

Text and coding download on demand. `/image prompt` uses automatic Windows diffusion setup. `/music prompt` attempts automatic Transformers.js installation and MusicGen ONNX download, CPU inference and WAV export. This new path is experimental and has not been verified against live model assets. `/speech text` uses Windows SAPI. Video, sound effects, transcription and voice cloning are not yet automatically integrated. Internal JSON is retained where required.

Selected custom draft license: HBL-1.0-020 (https://github.com/HitBoyXx23-dev/HBL-Licenses). Include applicable license and notices before redistribution.
Third-party models and dependencies retain their own terms.

New: `/transcribe path-to-file.wav` automatically prepares Whisper tiny English ONNX for local speech recognition. Accepts mono/stereo 16-bit PCM WAV up to 120 seconds. Live model inference remains unverified.

## Local GGUF import
Create a `local-models` folder next to run.bat and place compatible GGUF files there. Start the app, enter `/use` to list models, then `/use local-import-1` (or the displayed ID). No JSON registration is required. Imported model parameter counts are unknown and excluded from totals. Header validation does not guarantee inference compatibility. Use models you have permission to run.

### v0.10.79 media update
Music uses the dedicated MusicGen model class rather than the speech pipeline. Neural speech attempts Kokoro first, with Windows SAPI fallback; `/speech --voice am_michael Hello` selects a voice. Video defaults to a four-second animated still preview if no native video backend is configured; FFmpeg must be installed on PATH. This is not neural video generation. Windows inference and package availability are not verified for these changes.
