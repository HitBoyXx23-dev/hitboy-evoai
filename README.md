## 1.0.0-rc.5 | Local language routing

Run run.bat on Windows with Node 24 and npm installed. The launcher runs npm ci if the runtime package is missing. On Linux use npm ci and npm start. Use /models for active profiles and /model-options coding for candidate names. MODELS.md lists all nine categories.

The default local chat and code paths use only 32B or 72B models. First use downloads one complete Q4_K_M file (19.85 or 47.42 GB) into models and verifies its pinned size and SHA-256. Review licenses on the linked model pages. Set EVOAI_AUTO_INSTALL=0 to disable automatic language downloads. Disk space and free host RAM matter. The router estimates a 4 GiB runtime reserve on top of the file. GPU memory is not counted in that estimate. A low-memory machine will report a capacity error. The model is memory mapped. Active dense layers still require their weights. Model switches release the previous context.

With no local benchmark results, text starts with Qwen2.5 32B, simple coding prefers Qwen2.5 Coder 32B and complex requests prefer 72B when memory permits. A configured provider can override local routing. Media still uses the separate RC2 backends. Candidate lists, old setup utilities and research tools do not control automatic language selection.

### Local calibration

Use npm run models:install -- text --accept-download or substitute coding. The all option downloads about 87 GB. To compare installed checkpoints, run the following from the project folder and restart chat.

    node src-nodejs/index.js --calibrate coding cases.json

Use text for text tasks. Supply an array such as the following, replacing examples with representative held-out cases.

    [{"id":"js1","prompt":"Output only the result of JavaScript typeof null.","answer":"object"}]

Each verified eligible checkpoint is tested sequentially with the same prompts. Scores in quality-scores.json include dataset hash, accuracy and mean elapsed time including initial loading. Complex requests prioritize accuracy. Simple requests prefer the fastest measured model within two percentage points of the best. Remove the scores file to restore default routing. No model scores ship with this release.

### Historical notes

The earlier instructions below describe prior builds. The RC3 instructions above supersede language model, installation and collaboration defaults.
## v1.0.0-rc.2: automatic provisioning (supersedes older instructions below)

Run `run.bat` (Node.js 22+) and type `hi`, `/text hi`, `Write a JavaScript function`, or `Create a video of a cat walking`. Missing text/coding weights are downloaded automatically and verified against pinned size/SHA-256. The first chat request installs the Node language runtime with `npm ci` when needed. The lightweight text and coding defaults are SmolLM2-360M and Qwen2.5-Coder-0.5B; complex prompts can install a second role-matched checkpoint and combine its useful output with the first through a synthesis pass. Simple requests use one checkpoint. This is output-level collaboration, not learned tensor fusion or a benchmark-proven best model. Configured external text providers remain opt-in; `strategy: auto` collaborates on complex requests, `fallback` uses a single answer, and `collaborate` attempts multiple drafts on all requests. There is no need for `/use`.

Automatic local video setup is opt-in: set `EVOAI_AUTO_VIDEO_DOWNLOAD=1` before a video request. On Linux x64 with system `/usr/bin/ffmpeg`, `/usr/bin/ffprobe` and `/usr/bin/unzip`, EvoAI installs the selected pinned CPU archive and the three Wan2.1 preview components only when needed (up to 4.33 GB total). It verifies exact size and SHA-256 before extracting only known flat runtime files into a temporary directory. Existing ComfyUI/native configurations take precedence. Windows x64 can opt into the same request-triggered setup using the pinned upstream CPU ZIP and Gyan FFmpeg 9.1 essentials ZIP (140.17 MB tools, up to 4.44 GB including weights). The ZIP readers extract only separately verified executable/DLL members. Trusted absolute overrides still work. Packaging was verified on Linux; Windows execution and inference were not tested. Set `EVOAI_AUTO_DOWNLOAD=0` or `EVOAI_AUTO_INSTALL=0` to disable this automatic path. The local compatibility profile is a short, experimental 384×256 silent AVI, not a top-quality or likeness guarantee.

The model-options catalog lists 21+ candidates per major category, but only three text/coding checkpoints are wired to the pinned language runtime. Other existing modality-specific engines and candidate entries have varying levels of verification. 21+ working models per category and selective cross-architecture weight extraction remain unimplemented. No fictitious ranking or integration claims. Test results are local unit/integration fixtures and loopback HTTP; live Hugging Face download and Windows/real video inference remain unverified (DNS failed in the build environment). This is a release candidate, not stable.

# HitBoy EvoAI

Engine v1.0.0-rc.2 (release candidate, not stable). Windows app v0.0.1 remains planned. We are working on transforming Node.js into Rust and Hust; src-nodejs is the active implementation.

Run `run.bat` with Node.js 22+. No NSIS or manual Python installation.

Text and coding automatically route among the pinned files you install locally. `/image prompt` uses automatic Windows diffusion setup. `/music prompt` attempts automatic Transformers.js installation and MusicGen ONNX download, CPU inference and WAV export. This new path is experimental and has not been verified against live model assets. `/speech text` uses Windows SAPI. Video, sound effects, transcription and voice cloning are not yet automatically integrated. Internal JSON is retained where required.

Selected custom draft license: HBL-1.0-020 (https://github.com/HitBoyXx23-dev/HBL-Licenses). Include applicable license and notices before redistribution.
Third-party models and dependencies retain their own terms.

New: `/transcribe path-to-file.wav` automatically prepares Whisper tiny English ONNX for local speech recognition. Accepts mono/stereo 16-bit PCM WAV up to 120 seconds. Live model inference remains unverified.


### v0.10.81 media update
Music uses the dedicated MusicGen model class rather than the speech pipeline. Neural speech attempts Kokoro first, with Windows SAPI fallback; `/speech --voice am_michael Hello` selects a voice. `/preview` is an animated still, never a substitute for a requested generated video. Windows inference and package availability are not verified for these changes.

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
- Set `EVOAI_SHAPE_MODEL_DIR` to the absolute local directory containing the exact [official OpenAI Shap-E revision](https://huggingface.co/openai/shap-e/tree/7bd337afdea1c17842e1c3cc45c4e268356dba40). Preserve the relative paths for the three `*.fp16.safetensors` files and the JSON/tokenizer files listed in `src-nodejs/shap-e-cpu.py`. Do not download the legacy `.bin` files for this command. The sidecar checks sizes and SHA-256s, runs offline, and takes the prompt over standard input.
- The CPU preview uses eight inference steps, guidance 15, seed 42, and a 64³ signed field. It extracts the learned surface with scikit-image Marching Cubes, because the official renderer safetensors omit two **nonlearned** lookup buffers. The vertex colors are still predicted by Shap-E. Output is checked for real, nonplanar indexed triangles before it is exposed. Expect simple forms and allow several minutes and ample RAM, not production asset quality. No Windows execution or 21-model coverage is claimed.

If Blender is already installed, its own headless interpreter can independently import a generated mesh and save three transparent PNG views: `blender -b -P tools/verify-shape-views.py -- <mesh.glb> <output-prefix>`. This verification helper renders imported vertex colors; it does not add or alter the mesh. A returned model is proof of local surface generation, not a guarantee that details, topology, or colors match every prompt.

## Optional local image-to-3D pilot

`/shape-image "photo.png"` directly conditions the separate [official image Shap-E checkpoint](https://huggingface.co/openai/shap-e-img2img/tree/0e0aba80f08d368aaf6af9cb93583707481cc29b) on the pixels of a still local PNG or JPEG (up to 12 MiB and 16 megapixels). It does not convert the picture to a caption, call a text model, upload the photo, or generate a depth relief. EXIF orientation is applied and transparency is composited on white. Use a centered single subject on a plain background. Results are approximate 3D predictions: unseen surfaces, edges and small details can be wrong.

Reuse the **optional** CPU Python sidecar from `/shape-local`. Set `EVOAI_SHAPE_IMAGE_MODEL_DIR` to an absolute local model folder preserving the separate official vision, image processor, prior, renderer and scheduler paths in `IMAGE_FILES` in `src-nodejs/shap-e-cpu.py`. Only the three specified safetensors and pinned config files are read; do not use the legacy pickle files. Text Shap-E keeps its own `EVOAI_SHAPE_MODEL_DIR`. Ordinary Node commands do not require Python. The image pilot runs offline, float32 CPU, eight steps, guidance 3 and a 64³ geometry grid; it may take a few minutes. No Windows or 21-per-category verification is implied.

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

## Optional CPU video

`/video <prompt>` uses your configured ComfyUI or native video backend first. If neither is configured, install the optional Wan2.1 CPU preview below. It uses local files, does not download models or upload prompts, and never substitutes an animated still for a generated clip.

Set these environment variables to absolute paths:

- `EVOAI_WAN_EXECUTABLE`: the trusted stable-diffusion.cpp `sd-cli` CPU executable from [master-1266-da36a8e](https://github.com/leejet/stable-diffusion.cpp/releases/tag/master-1266-da36a8e), with its native libraries.
- `EVOAI_WAN_FFMPEG` and `EVOAI_WAN_FFPROBE`: trusted local FFmpeg and ffprobe executables.
- `EVOAI_WAN_MODEL_DIR`: a directory with these exact files (keep the filenames):
  - [Wan2.1-T2V-1.3B-Q4_K_M.gguf](https://huggingface.co/samuelchristlie/Wan2.1-T2V-1.3B-GGUF/blob/5a512b15fc35d1b67a074cfe55a591be9e9ef9b5/Wan2.1-T2V-1.3B-Q4_K_M.gguf)
  - [umt5-xxl-encoder-Q3_K_M.gguf](https://huggingface.co/city96/umt5-xxl-encoder-gguf/blob/db97465c7a8802499269bbeba8e001281a206d35/umt5-xxl-encoder-Q3_K_M.gguf)
  - [wan_2.1_vae.safetensors](https://huggingface.co/Comfy-Org/Wan-2.1/blob/8b96ba84321ae30862bd32cd3b527ffd4630fa42/split_files/vae/wan_2.1_vae.safetensors)

The files total about 4.3 GB and are checked against pinned sizes and SHA-256 hashes. Restart EvoAI in CPU or auto mode and try `/video A person eating spaghetti at a restaurant table, lifting a fork in a fixed medium shot`. The preview writes a silent 384×256 AVI, 17 frames at 8 fps (about 2 seconds), under `outputs/`. Allow several minutes and at least 8 GiB of free RAM. Expect visual glitches; this is not a reliable way to reproduce a person's likeness. Linux CPU is the tested environment, not Windows. No model weights or runtimes are included.

### Optional SmolVLM2 image questions

`/ask-image --model smolvlm2 "photo.png" What color is the object?` selects the pinned [SmolVLM2-256M-Video-Instruct checkpoint](https://huggingface.co/HuggingFaceTB/SmolVLM2-256M-Video-Instruct/tree/95f00dd555fa20204e1b1839ad20e4f4da919e12) on CPU. EvoAI uses **one still local image** with this profile; the upstream checkpoint name does not mean EvoAI reads video or generates it here. First use may download approximately 260 MB of q8 model files. The question and image stay local. With no model flag, `/ask-image` keeps the original SmolVLM profile. Name the object and ask a specific question; a small model can misidentify details or shapes.

Full developer ZIPs include `node tools/verify-smolvlm-integrity.mjs --smolvlm2` to check all three cached q8 files against the pinned upstream SHA-256s.

### Optional offline Kokoro speech

`/speech --model kokoro The blue bicycle is standing next to the red door.` uses the pinned Kokoro-82M v1.0 q8 CPU model with the stock `af_heart` voice. It writes 24 kHz mono PCM WAV. This explicit selection does not use a cloud service, download anything, or fall back to Windows speech. The unflagged `/speech` behavior is unchanged.

1. Install the optional runtime into the project: `npm install --ignore-scripts --no-save --no-package-lock kokoro-js@1.2.1 @huggingface/transformers@3.7.2`.
2. From the [pinned Kokoro model revision](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231), save `config.json`, `tokenizer.json`, `tokenizer_config.json`, and `onnx/model_quantized.onnx` to a local directory, keeping the `onnx/` subdirectory.
3. Set `EVOAI_KOKORO_MODEL_DIR` to that absolute directory and restart EvoAI. The command verifies the model, metadata, and runtime-provided stock voice before generating speech.

Linux CPU was tested on short English sentences. This profile does not take voice samples or imitate people. No model, voices, or runtime files are bundled with EvoAI.

### Optional offline VITS LJSpeech

`/speech --model vits-ljs The blue bicycle is standing next to the red door.` uses a separate, single-speaker VITS LJSpeech INT8 model on CPU. It does not download files, use a voice sample, or fall back to a cloud service or system voice. It writes 22.05 kHz mono 16-bit PCM WAV to `outputs/`. The unflagged speech, Kokoro, and Piper paths do not change.

- Set `EVOAI_VITS_LJS_EXECUTABLE` to the absolute path of the trusted Sherpa-ONNX `sherpa-onnx-offline-tts` executable. The official [v2.0.4 Linux x64 shared CPU release](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v2.0.4) was tested; keep its accompanying libraries in place.
- Set `EVOAI_VITS_LJS_MODEL_DIR` to the absolute path of a folder containing `vits-ljs.int8.onnx`, `lexicon.txt`, and `tokens.txt` from the [pinned model revision](https://huggingface.co/csukuangfj/vits-ljs/tree/7ac337c834f318e45a34037cb3371cc3929187ff). EvoAI checks all three assets before use. Do not download or load the legacy PyTorch pickle.
- Restart EvoAI. Use one short line of English text. The trusted native program receives text via local process arguments, so it may be visible to local process inspection. Windows and broader speech quality were not verified.

See the [maintainer's VITS LJSpeech instructions](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/vits.html) and the model card for provenance and terms. No runtime, weights, lexicon, or audio is bundled here.

### Optional offline Matcha LJSpeech

`/speech --model matcha-ljs The blue bicycle is standing next to the red door.` uses the Icefall-trained Matcha acoustic model with a separate Vocos vocoder. It writes 22.05 kHz mono 16-bit PCM WAV under `outputs/`, without downloading files, using voice samples, or falling back to another speech system.

- Set `EVOAI_MATCHA_EXECUTABLE` to the absolute path of the trusted `sherpa-onnx-offline-tts` CPU executable from the official [Sherpa-ONNX v1.13.8 Linux x64 shared release](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.13.8). Keep its libraries in place. Sherpa 2.x removed eSpeak and is not compatible with this setup.
- Set `EVOAI_MATCHA_MODEL_DIR` to an absolute directory containing `model-steps-3.onnx`, `tokens.txt`, and the complete `espeak-ng-data/` tree from the [pinned Matcha revision](https://huggingface.co/csukuangfj/matcha-icefall-en_US-ljspeech/tree/121fbd19569d54f22612e53d7c90d7ccc8fc4ba8). The newer upstream acoustic export has different bytes and will not pass the pin.
- Put [the pinned `vocos-22khz-univ.onnx`](https://huggingface.co/k2-fsa/sherpa-onnx-models/blob/ee2b68f7463ba647b1d0585a3cddd725473cc40f/vocoder-models/vocos-22khz-univ.onnx) in that same directory. EvoAI verifies the acoustic model, vocoder, tokens and phonemizer tree. Restart EvoAI after setting the paths.

Only short English sentences on Linux CPU were tested. The trusted native CLI receives text via local process arguments, so it may be visible to local process inspection. The Kokoro, VITS, Piper and unflagged speech paths are unchanged. See the [maintainer’s Matcha documentation](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/matcha.html) for model provenance. Weights, runtime, and generated audio are not bundled.

### Automatic local text and coding

Install the Node dependencies with `npm ci`. Save one or more of these exact GGUFs under `models/` using the linked filename; an absolute environment override is optional. Then start the app and type your request. There is no model-selection step. `/code` remains an optional way to mark coding intent, not to pick a model.

| Tested role | Pinned model | Optional override |
| --- | --- | --- |
| General text | [SmolLM2-360M-Instruct Q8_0](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF/blob/593b5a2e04c8f3e4ee880263f93e0bd2901ad47f/smollm2-360m-instruct-q8_0.gguf) | `EVOAI_SMOLLM2_GGUF` |
| Coding | [Qwen2.5-Coder 0.5B Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/blob/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf) | `EVOAI_QWEN25_CODER_GGUF` |
| Fallback | [Qwen2.5 0.5B Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf) | `EVOAI_QWEN25_TEXT_GGUF` |

The router checks each file's expected size and SHA-256 and uses one matching checkpoint per answer. Missing, altered or unusable files can only fall back within the requested category. The CLI prints the model that generated the answer; `/models` and `/status` show route state, provenance and any rejected candidates. Earlier manual selectors have been retired. Unpinned imported GGUFs aren't considered automatically, and no language weights are downloaded for you.

Straightforward natural media requests use the corresponding configured media command, including 3D requests such as “render a 3D model of a chair.” Missing media does not turn into a text answer. Explicit local media commands such as `/draw-local` and `/shape-local` remain available with their own setup. This is verified task routing, not weight fusion, a live ranking of every checkpoint, or proof that all catalog models work. No weights are bundled.

## 1.0.0-rc.2 automatic providers and setup

For offline text and coding, install Node 22+, review the pinned models' licenses above, and run:

```sh
npm ci
npm run models:install -- all --accept-download
npm start
```

The download command selects the same three exact models the automatic router uses (about 1.37 GB total). It verifies sizes and SHA-256, rejects damaged existing files, and does not overwrite a model. Use `text` or `coding` in place of `all` to install just the first model for that category. This does not install media models. You can still manually copy the pinned weights. There is no model picker.

To add your own already-installed or authorized OpenAI-compatible text/coding backends, copy `providers.example.json` to `providers.json`, replace the placeholder model IDs and endpoints with your own, and restart. A local model server must be started separately. An external service requires a valid account/API key and may charge for requests. Use HTTPS for external services and HTTP only for loopback. For credentials, set `keyEnv` to an `EVOAI_*` environment variable containing the key; never put keys into the JSON file. Model IDs are provider-specific. Set `tokenField` to `max_completion_tokens` if the chosen API requires it.

- `roles` specifies text and/or coding. `priority` (0–100) is your ranking, not a measured benchmark. Higher priority is attempted first within a role.
- `localFirst: true` tries the original checksum-verified local router first. `false` tries configured servers before pinned local fallback.
- `strategy: "fallback"` emits the first successful response. `strategy: "collaborate"` generates up to `maxDrafts` (2–4) independent answers and requests a synthesis from one available contributor. If synthesis fails, the first draft is returned. Contributors and synthesis status are visible in `/status`. This is output collaboration, not a neural-weight merge or a guaranteed accuracy improvement.
- Up to 128 configured endpoint/model entries are supported. Catalog research candidates are not live model registrations. No arbitrary provider is contacted without a `providers.json` entry, and no `/use` command is needed.

Privacy: configured servers receive the request, including bounded conversation context. Collaboration can send candidate output to another server and increases latency and cost. Use only providers you trust and disable collaboration or remove the config for local-only behavior. Existing media backends remain separate and need their original setup. This release does not contain or verify 21 models per modality.

See `RELEASE-VALIDATION.md` for current test results and outstanding gates.

For a single non-interactive text or coding request, use `npm start -- --prompt "Your request"`. It returns a nonzero exit status on failure.
