# HitBoy EvoAI

Engine v0.10.120. Windows app v0.0.1 remains planned. We are working on transforming Node.js into Rust and Hust; src-nodejs is the active implementation.

Run `run.bat` with Node.js 22+. No NSIS or manual Python installation.

Text and coding download on demand. `/image prompt` uses automatic Windows diffusion setup. `/music prompt` attempts automatic Transformers.js installation and MusicGen ONNX download, CPU inference and WAV export. This new path is experimental and has not been verified against live model assets. `/speech text` uses Windows SAPI. Video, sound effects, transcription and voice cloning are not yet automatically integrated. Internal JSON is retained where required.

Selected custom draft license: HBL-1.0-020 (https://github.com/HitBoyXx23-dev/HBL-Licenses). Include applicable license and notices before redistribution.
Third-party models and dependencies retain their own terms.

New: `/transcribe path-to-file.wav` automatically prepares Whisper tiny English ONNX for local speech recognition. Accepts mono/stereo 16-bit PCM WAV up to 120 seconds. Live model inference remains unverified.

## Local GGUF import
Create a `local-models` folder next to run.bat and place compatible GGUF files there. Start the app, enter `/use` to list models, then `/use local-import-1` (or the displayed ID). No JSON registration is required. Imported model parameter counts are unknown and excluded from totals. Header validation does not guarantee inference compatibility. Use models you have permission to run.

### v0.10.81 media update
Music uses the dedicated MusicGen model class rather than the speech pipeline. Neural speech attempts Kokoro first, with Windows SAPI fallback; `/speech --voice am_michael Hello` selects a voice. Video defaults to a four-second animated still preview if no native video backend is configured; FFmpeg must be installed on PATH. This is not neural video generation. Windows inference and package availability are not verified for these changes.

### 0.10.81
See CONTINUE.md for candidate catalog and explicit preview command.

## 0.10.81: ComfyUI workflow integration
Install and start ComfyUI separately, install the model weights and nodes required by your chosen workflow, and export the workflow in API format (not the editor format). Copy `media-backends.comfy.example.json` to `media-backends.json` and adjust each workflow path, prompt node, prompt field and output node to match your exported graph. Remove unused entries. Restart EvoAI. Use `/video`, `/music`, `/speech` or `/image`. The configured workflow determines the actual model. No weights or custom nodes are bundled. Cancellation stops local waiting, not the remote job. The existing preflight display may report executable-related warnings for ComfyUI; use actual generation to verify. Live GPU generation is not tested.

### v0.10.87 media audit

`npm run media:models` exits with code 1 when a declared ComfyUI weight file is missing or the configuration is invalid. An incomplete inventory is no longer reported as a successful audit. Existing workflow-only profiles may still be audited without a manifest; successful audits do not verify GPU inference.

### v0.10.88: ComfyUI 3D generation

1. Run your configured ComfyUI installation. Install the nodes and weights for a 3D workflow you have permission to use. EvoAI does not install nodes or weights for you.
2. Export the workflow as API JSON. Merge `media-backends.3d.example.json` into `media-backends.json` (or copy it if you do not have a config yet). Update the workflow path and input/output node IDs. Use a node that returns a saved GLB in its `3d` history output, such as SaveGLB.
3. For an image workflow, add a PNG, JPEG or WebP to ComfyUI's input list first. Run `npm run media:3d -- "example.png"`, or `/3d example.png` inside EvoAI. For a workflow with actual text conditioning, set `"inputMode": "text"` and map `promptNode` and `promptField` instead.
4. Configure alternate workflows under `3d.models` and select one with `npm run media:3d -- --model your-id "example.png"` or `/3d --model your-id example.png`. Run `npm run media:models` to check configuration.

EvoAI saves a structurally checked GLB from the configured output node. Paths and URLs are not accepted for image-mode prompts, and EvoAI does not upload images automatically. The stock [ComfyUI Hunyuan3D example](https://comfy.org/hub/workflows/hy-3d-2-0-b3437893d89d/) takes an image. `/model-options 3d` shows candidate upstream projects, not installed or verified backends. Candidate counts in any category are not inference results.

### v0.10.89: verification before release

`npm test` runs the offline regression suite. [MODEL_VERIFICATION.md](MODEL_VERIFICATION.md) shows how to run `npm run models:verify -- media-backends.json test-inputs.json` against your configured ComfyUI profiles. Candidate names and mocked outputs are not live model checks. This build is not v1.0.0.

## Pre-release CPU inference check

Run `node tools/verify-cpu-inference.mjs <chat.gguf> <coder.gguf>` after installing dependencies. Supply two local compatible instruct GGUFs. It exercises the interactive chat and coding entry points in an isolated workspace and does not run generated code or download weights. Passing is only one smoke test per modality, not a 1.0 release qualification. See [model verification](MODEL_VERIFICATION.md) for the separate ComfyUI workflow checks.

## v0.10.91
Both editions use the same runtime, commands, locked dependencies and tests. Edition parity enforces the same version, distinct names and distribution metadata, and separate NeuralSight colors. The CPU audio first-run installer skips unused CUDA binaries by default. See TEST-RESULTS.md for the live local transcription check.

Kokoro speech has a Linux CPU smoke test in both editions. The audio runtime skips optional CUDA provisioning by default. See TEST-RESULTS.md for scope.

## Local OCR

With Tesseract and its English language data already installed on PATH, run `/ocr "path to image.png"` to read printed English from a local PNG or JPEG. The image stays local. Input limits: 12 MiB and 16 megapixels. OCR does not caption or analyze an image; `/vision` remains a separate configured capability.

## Local AI image labels

`/label-image "photo.jpg"` returns up to three labels from a local quantized ViT image classifier. Use `/label-image --model mobilenet "photo.jpg"` for full-precision MobileNetV2. Both CPU model revisions are pinned. PNG and JPEG file inputs are bounded to 12 MiB and 16 megapixels. First use may download dependencies and public ONNX model files; your image is decoded and classified locally on CPU. This is classification, not general question answering, image captioning, or OCR.

## Local AI depth-relief mesh

`/depth-relief "photo.png"` accepts PNG or JPEG and saves a GLB triangulated surface in `outputs/`. Pinned Depth Anything Small fp32 estimates relative depth on CPU. Use `/depth-relief --model v2 "photo.png"` to select Depth Anything V2 Small. Each GLB identifies the selected repository and revision. First use may download public model/runtime files; the input image is kept local. The GLB is a single UV-mapped photo relief with embedded colors, not 360° reconstruction and not metrically calibrated. Full 3D workflow support remains the separate `/3d` path.

## Local AI sound labels

`/label-audio "clip.wav"` returns the top sound labels from a pinned Audio Spectrogram Transformer on CPU. Use a local 16-bit PCM mono or stereo WAV, at most ten seconds and 4 MiB. The file is resampled to 16 kHz in memory and never uploaded. First use may download public runtime/model files. This predicts sound events, not spoken words.

## Local semantic ranking

`/similarity ["A cat sleeps on a couch.","A kitten naps on a sofa.","How do I change a tire?"]` ranks one to seven candidates using local CPU MiniLM sentence embeddings and cosine similarity. Use `/similarity --model multilingual ["The train leaves this morning.","El tren sale esta mañana."]` for the distinct multilingual model. Both model revisions are fixed. Each input is limited to 512 characters and model token limits apply. Scores range from -1 to 1, not probabilities or proof that the statements mean the same thing. First use may fetch public model files; input text is not uploaded.

## Local translation

`/translate en-es The train leaves at eight.` and `/translate es-en Necesito un vaso de agua.` translate short text up to 512 characters with fixed OPUS-MT models on CPU. The first use of each direction may download its public model files. Text generation happens locally, and input is not sent to a provider. Use `/translate en-fr The train leaves at eight.` for English to French. This is a three-direction preview, not broad language or translation quality certification.

## Local image caption

`/caption-image "photo.png"` generates one short English description from a local PNG or JPEG using a pinned ViT-GPT2 model on CPU. First use downloads public runtime/model files; the input stays local. Captions may be inaccurate and are separate from OCR, labels, and general visual Q&A.

### Closed depth-relief mesh

`/depth-relief --solid "photo.png"` adds a flat base and connected side walls while preserving the model-inferred front and embedded photo. The default remains a single open surface. This is a closed front-photo relief with a flat back, not inferred reverse-side geometry or proof that the file meets a physical manufacturing spec.

## Local Whisper model choice

`/transcribe clip.wav` uses pinned English-only Tiny.en. To use the distinct multilingual Tiny checkpoint for English, run `/transcribe --model tiny --language en "clip.wav"`. Only English is exposed in this preview. Input remains local; first use may fetch public model files. The CLI does not automatically translate or claim support for untested language directions.

To select the distinct pinned English Base.en checkpoint, use `/transcribe --model base-en "clip.wav"`. After the public files are cached, `node tools/verify-whisper-base-integrity.mjs` checks both q8 ONNX weights against upstream byte lengths and SHA-256 digests. It checks the model files only, not transcription accuracy.

Use `/transcribe --model small-en "clip.wav"` to select the pinned Small.en model, roughly 249 MB of ONNX weights, with higher CPU/memory requirements. It is not the default. Run `node tools/verify-whisper-small-integrity.mjs` after caching to compare the two Small.en model files to upstream SHA-256 and byte lengths. English only.

## Local visual questions

`/ask-image "photo.png" What color is the object?` runs the pinned SmolVLM-256M-Instruct q8 model on CPU. It accepts a local PNG or JPEG (up to 12 MiB and 16 megapixels), a plain-text question, and does not substitute a text model. First use may download public files (~260 MB for ONNX weights); the image and question stay on your machine. Use `node tools/verify-smolvlm-integrity.mjs` to compare the cached ONNX files against their published upstream hashes. It uses one global image view to bound CPU cost, so it may miss fine details. Answers can be wrong; this is not OCR or a general-accuracy guarantee.

## Local CPU image generation

`/draw-local a studio photograph of a red apple` generates one 512×512 PNG using SDXS-512-DreamShaper, not a procedural or text fallback. Set `EVOAI_SDXS_EXECUTABLE` and `EVOAI_SDXS_MODEL` to absolute paths. The executable must be your trusted **CPU build** of [stable-diffusion.cpp at the verified revision](https://github.com/leejet/stable-diffusion.cpp/tree/da36a8e152bca4e6fcf10a9c11af5445082b1067). The model is [the upstream-maintainer-documented community Q8_0 GGUF conversion](https://huggingface.co/concedo/sdxs-512-tinySDdistilled-GGUF/blob/3144d898d61492f8382ffcabec055733fc5b2a0e/sdxs-512-tinySDdistilled_Q8_0.gguf) (683 MB). Review the respective licenses and model terms before using or redistributing them. Nothing is fetched by this command: it verifies the model size and SHA-256, sends the prompt to the local executable, and validates the PNG. It does not authenticate your local executable. Do not configure an untrusted program.

Linux x64 inference was checked against the checksum-verified [official CPU archive](https://github.com/leejet/stable-diffusion.cpp/releases/tag/master-1266-da36a8e). For a separate local source build, use the GGML submodule pinned in that stable-diffusion.cpp commit and build only the `sd-cli` target with `-DCMAKE_BUILD_TYPE=Release -DSD_BUILD_EXAMPLES=ON -DSD_OPENSSL=OFF -DSD_WEBP=OFF -DSD_WEBM=OFF -DGGML_NATIVE=OFF`. The fixed preview uses 1 step, CFG 1, Euler, and seed 42. Other sizes, custom schedulers and Windows execution are not verified. Existing `/image` configuration is unchanged.


## Local Piper speech

`/speak-local The blue bicycle is standing next to the red door.` writes a 22.05 kHz mono PCM WAV. Configure `EVOAI_PIPER_EXECUTABLE` and `EVOAI_PIPER_MODEL` as absolute paths to your trusted [Piper 1.9.2 CPU installation](https://github.com/OHF-Voice/piper1-gpl/releases/tag/v1.9.2) and [pinned LJ Speech medium ONNX](https://huggingface.co/rhasspy/piper-voices/tree/c6f97394e50f7b497d4c739188a49a0f1b532767/en/en_US/ljspeech/medium). Keep the matching `.onnx.json` next to the model. EvoAI verifies both files before launch. No download, reference recording, embedding, OS speech fallback or cloud inference is used by this command. The program passes short English text via stdin and stores only the generated WAV in `outputs`. The existing `/speech` path is unchanged.

The publisher lists the model repository as MIT and its model card identifies the training data as public-domain LJ Speech. The separately installed Piper runtime is GPL-3.0; nothing from it, no voice samples and no model weights are included in these ZIPs. Linux CPU was verified; Windows and other languages were not tested.

## Optional local text-to-3D pilot

`/shape-local A simple red apple with a short stem` uses the optional CPU Shap-E sidecar to produce an indexed GLB with generated geometry and vertex colors. It is not a depth relief, GIF, turntable of images, or flat texture substitute. Existing Node commands do not need Python; only this opt-in path requires an independently configured trusted Python sidecar environment. The rest of the app, including configured `/3d` backends, is unchanged.

- Set `EVOAI_SHAPE_PYTHON` to the absolute path of a trusted Python 3.12 interpreter in a virtual environment. Configure CPU-only PyTorch `2.9.1+cpu`, Diffusers `0.35.2`, Transformers `4.57.1`, Accelerate `1.11.0`, safetensors `0.6.2`, scikit-image `0.25.2`, and trimesh `4.9.0`; the preview does not install them.
- Set `EVOAI_SHAPE_MODEL_DIR` to the absolute local directory containing the exact [official OpenAI Shap-E revision](https://huggingface.co/openai/shap-e/tree/7bd337afdea1c17842e1c3cc45c4e268356dba40). Preserve the relative paths for the three `*.fp16.safetensors` files and the JSON/tokenizer files listed in `tools/shap-e-cpu.py`. Do not download the legacy `.bin` files for this command. The sidecar checks sizes and SHA-256s, runs offline, and takes the prompt over standard input.
- The CPU preview uses eight inference steps, guidance 15, seed 42, and a 64³ signed field. It extracts the learned surface with scikit-image Marching Cubes, because the official renderer safetensors omit two **nonlearned** lookup buffers. The vertex colors are still predicted by Shap-E. Output is checked for real, nonplanar indexed triangles before it is exposed. Expect simple forms and allow several minutes and ample RAM, not production asset quality. No Windows execution or 21-model coverage is claimed.

If Blender is already installed, its own headless interpreter can independently import a generated mesh and save three transparent PNG views: `blender -b -P tools/verify-shape-views.py -- <mesh.glb> <output-prefix>`. This verification helper renders imported vertex colors; it does not add or alter the mesh. A returned model is proof of local surface generation, not a guarantee that details, topology, or colors match every prompt.

## Optional local image-to-3D pilot

`/shape-image "photo.png"` directly conditions the separate [official image Shap-E checkpoint](https://huggingface.co/openai/shap-e-img2img/tree/0e0aba80f08d368aaf6af9cb93583707481cc29b) on the pixels of a still local PNG or JPEG (up to 12 MiB and 16 megapixels). It does not convert the picture to a caption, call a text model, upload the photo, or generate a depth relief. EXIF orientation is applied and transparency is composited on white. Use a centered single subject on a plain background. Results are approximate 3D predictions: unseen surfaces, edges and small details can be wrong.

Reuse the **optional** CPU Python sidecar from `/shape-local`. Set `EVOAI_SHAPE_IMAGE_MODEL_DIR` to an absolute local model folder preserving the separate official vision, image processor, prior, renderer and scheduler paths in `IMAGE_FILES` in `tools/shap-e-cpu.py`. Only the three specified safetensors and pinned config files are read; do not use the legacy pickle files. Text Shap-E keeps its own `EVOAI_SHAPE_MODEL_DIR`. Ordinary Node commands do not require Python. The image pilot runs offline, float32 CPU, eight steps, guidance 3 and a 64³ geometry grid; it may take a few minutes. No Windows or 21-per-category verification is implied.

## Distilled local English transcription

`/transcribe --model distil-small-en "sample.wav"` and `/transcribe --model distil-medium-en "sample.wav"` select two distinct pinned official Distil-Whisper English checkpoints, using their q8 ONNX exports on CPU. The existing Tiny.en default and Tiny, Base.en and Small.en choices are unchanged. First use may download public files (about 172 MB of ONNX weights for Distil-small.en or 402 MB for Distil-medium.en); the local WAV is not uploaded. The supported input remains a local PCM WAV and neither translated output nor non-English transcription is claimed.

Check the exact downloaded model files with `node tools/verify-distil-whisper-integrity.mjs distil-small-en` or `node tools/verify-distil-whisper-integrity.mjs distil-medium-en`. The small.en export needs compatibility overrides for its legacy task/language metadata; only in-memory per-call options are adjusted, never the official files. Synthesized-voice smoke tests are limited checks, not a quality benchmark.

### SDXS-512-0.9 (optional)

`/draw-local --model sdxs-09 a red apple on a white background` selects the separate SDXS-512-0.9 checkpoint. It uses the same trusted local CPU `EVOAI_SDXS_EXECUTABLE` as DreamShaper, with `EVOAI_SDXS09_MODEL` pointing to the absolute path of the [pinned maintainer-documented safetensors conversion](https://huggingface.co/akleine/sdxs-09/blob/baed838f4d9dadf5ac369570d45ddc72c1cb1ad4/sdxs09.safetensors) (~1.34 GB; OpenRAIL++ terms). The converter credits [IDKiro's separate 0.9 model](https://huggingface.co/IDKiro/sdxs-512-0.9/tree/ac2953cd81085e34e979ce51795a017e7238a4e3). The tested artifact is the conversion, not the author's separate multi-file bundle.

The command checks the selected file's exact size and SHA-256, uses local CPU inference with one step, CFG 1, and 512×512 output, and validates the PNG. It does not download assets or install Python. An unflagged `/draw-local` still uses DreamShaper and its own model path. This preview does not test other platforms or establish general image quality.

### Segmind Tiny-SD (optional)

`/draw-local --model segmind-tiny-sd a red apple on a white background` selects the separate Segmind Tiny-SD profile. Use the same trusted local CPU `EVOAI_SDXS_EXECUTABLE` as the existing draw profiles and set `EVOAI_SEGMIND_TINY_SD_MODEL` to the absolute path of the [pinned documented single-file conversion](https://huggingface.co/turingevo/tiny-sd-safetensors/blob/4764edaaba1ec50aa785f0589532bdc14391337f/segmind_tiny-sd.safetensors) (~1.06 GB). The publisher identifies [Segmind Tiny-SD](https://huggingface.co/segmind/tiny-sd/tree/67b0d28ff1c11ce1002b2ce6377f1c1eda02d779) as the source model. The tested artifact is the conversion, not the author's split checkpoint bundle. Follow the upstream CreativeML OpenRAIL-M terms; model files are not distributed by this preview.

This path uses Euler ancestral, 20 steps, CFG 7, flash attention, seed 42 and 512×512 output. It checks the exact selected file size and SHA-256 and validates the produced PNG without running Python or downloading files during the command. DreamShaper remains the unflagged default and the SDXS-0.9 profile is unchanged. This is a narrow Linux CPU smoke test, not a claim that all prompts or platforms work.

### Distil-Whisper large-v3

`/transcribe --model distil-large-v3 "sample.wav"` selects another distinct [official distilled English checkpoint](https://huggingface.co/distil-whisper/distil-large-v3/tree/8d451f7dd78e428d06b6b2f4ee2b2b43f24932f5), using pinned q8 ONNX weights on CPU. Initial setup may fetch about 767 MB of model weights plus small tokenizer/config files; the PCM WAV stays local. It explicitly transcribes in English even though the export uses the multilingual Whisper token layout. Tiny.en remains the default. Use `node tools/verify-distil-whisper-integrity.mjs distil-large-v3` to verify populated cached weights.

A bounded offline CPU Wan video pilot decoded real frames but did not produce a recognizable moving subject. It is not an exposed command or counted model in this preview. Narrow ASR and failed pilot evidence are under `tools/`; there is no video footage or model bundled.
