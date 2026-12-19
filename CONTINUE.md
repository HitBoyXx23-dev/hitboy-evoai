# EvoAI 0.10.80 handoff

Use `/model-options` or `/model-options video` (also music, speech, image, vision, text, coding, transcribe). Entries are research candidates, not installed or verified models. Music includes general audio models; some video models require an image.

`/video` now requires a real configured video backend. `/preview` explicitly requests animated stills. Existing native-mp4 configuration remains supported. Speech now attempts Kokoro on non-Windows too. Existing Windows fallback remains.

Next: verify repositories, licenses, weights and per-model inference adapters; run real GPU inference and decode output with ffprobe. No weights bundled.

## 0.10.81: ComfyUI workflow integration
Install and start ComfyUI separately, install the model weights and nodes required by your chosen workflow, and export the workflow in API format (not the editor format). Copy `media-backends.comfy.example.json` to `media-backends.json` and adjust each workflow path, prompt node, prompt field and output node to match your exported graph. Remove unused entries. Restart EvoAI. Use `/video`, `/music`, `/speech` or `/image`. The configured workflow determines the actual model. No weights or custom nodes are bundled. Cancellation stops local waiting, not the remote job. The existing preflight display may report executable-related warnings for ComfyUI; use actual generation to verify. Live GPU generation is not tested.

## v0.10.82
- Fixed ComfyUI media preflight: it checks workflow JSON and node references instead of requiring an executable.
- Added `npm run media:doctor` to inspect configuration and ComfyUI HTTP reachability.
- Added `tests/media-preflight-comfy.test.js`. Run `node --test tests/media-preflight-comfy.test.js`.
- No GPU inference was run. Model catalog entries remain candidates, not verified working models.

## v0.10.83
- ComfyUI model selection: configure `models` on a media backend, keyed by a model ID. Each entry overrides `workflow`, `promptNode`, `promptField`, and `outputNode`. Invoke backend with `{model: "model-id"}`; unknown IDs fail closed. Default uses the top-level workflow.
- Generation progress callbacks report submitting, queued, running and complete.
- Cancellation/timeout attempts to remove only the submitted queued prompt; an already running remote generation may continue.
- Live model inference and hardware compatibility remain unverified.

## v0.10.84
- Added `npm run media:models` to audit the default and every configured ComfyUI model profile individually.
- Audit checks workflow files, API graph shape, prompt input and output node. It deliberately does not claim model weights are installed or inference works.
- Added `npm run test:media` and regression test for valid and missing workflows.
- Next: real model-specific workflow installation and GPU generation smoke tests.

## v0.10.85
- Added safe per-model ComfyUI workflow parameter mappings. A profile can declare `parameterNodes` mapping names such as `seed`, `steps`, `width`, `height`, or `duration` to exported workflow node input fields. This is opt-in, not automatic inference of workflow topology.
- Backend invocation accepts `{parameters:{seed:42}}`; unknown parameters, wrong types and out-of-range values are rejected before submitting to ComfyUI. Per-model overrides are supported.
- Added an offline mocked HTTP integration test for submitting mapped parameters and saving a WAV output. Run `npm run test:media`.
- Actual GPU model inference and model weights remain unverified.

## v0.10.86
- Optional `requiredWeights` array can be specified at the category backend or model profile level. Each item must contain an absolute local `path`, and may contain `minBytes` and `sha256` (64 hexadecimal characters). Example: `"requiredWeights":[{"path":"C:\\ComfyUI\\models\\checkpoints\\example.safetensors","minBytes":1000000}]` (replace with actual installed file). This is an explicit inventory, not automatic discovery of nodes or hidden model dependencies.
- `npm run media:models` now distinguishes missing weights, invalid checksums, no manifest, and weights present with inference still unverified. Hashing large files is optional and may take time. No downloads or model weights are bundled.
- `npm run test:media` covers missing, undersized, corrupt and valid local weight manifests.
- Next: inspect ComfyUI `/object_info` and exported workflow dependencies, implement approved downloads with license checks, and run GPU inference with output decoding.

## v0.10.87
- The media audit now exits 1 for missing declared local weights as well as invalid configurations.
- Validates the full weight manifest before inspecting any file. Invalid metadata can no longer be hidden by a missing earlier entry.
- Follow-up: run a live model-specific inference smoke test on a configured ComfyUI installation. No weights, downloads, or GPU results are bundled.

## v0.10.88
- Added ComfyUI 3D workflow routing, configuration auditing and standalone `npm run media:3d`, plus interactive `/3d`.
- Existing ComfyUI input images and configured text conditioning are supported. Read the selected SaveGLB output from history and check the GLB v2 container and mesh declaration before saving.
- Nine offline media tests passed, including two 3D tests with mock HTTP responses and a triangle GLB fixture. No configured live backend was available. No model, GPU inference, installation, or output quality is claimed verified.
- The eight earlier catalog categories list 21–22 candidates each; 3D lists three sourced candidates. The requirement of 21 working models in every category remains unverified. Validate one configured backend and real output per model before counting it.

## v0.10.89 release validation
Added a ComfyUI profile-by-profile verification runner and documentation. One checksum-verified CPU text model and one checksum-verified CPU coding model passed separate CLI smoke runs; this is not a benchmark or a multi-model readiness pass. 21 live verified models per category, live 3D, Windows repeatability, and release license/notices remain gates. See TEST-RESULTS.md and MODEL_VERIFICATION.md.

## v0.10.90 preview continuation

Added an opt-in CPU inference smoke command for two explicit local GGUFs. No automatic weight install occurs. Keep independent live evidence for each model and modality; media mock tests do not count toward the 21-per-category release target.

## v0.10.91
Both editions use the same runtime, commands, locked dependencies and tests. Edition parity enforces the same version, distinct names and distribution metadata, and separate NeuralSight colors. The CPU audio first-run installer skips unused CUDA binaries by default. See TEST-RESULTS.md for the live local transcription check.

## v0.10.92

Both editions use the same CPU audio dependency installer environment for transcription, music, and speech. This skips unnecessary CUDA installation by default; an explicit override is respected. See TEST-RESULTS.md for real Kokoro CPU speech validation, distinct from remaining media and model coverage.

## v0.10.93

ComfyUI aborts short-circuit before submit. Cleanup can only request removal of a known accepted job that is not already reported complete. Output transfers check for cancellation before the atomic final move and clean up partial files.

## v0.10.94

`npm run media:doctor` verifies ComfyUI /system_stats JSON instead of trusting a success status. CPU-only status is accepted. Health and generation use the same origin checks. This does not establish model readiness.

## v0.10.95

Added explicit local English PNG OCR with Tesseract when available on PATH. It is an OCR-only modality; leave general vision claims unchanged.

## v0.10.96

Local OCR now supports PNG and JPEG, including progressive JPEG, with header, segment length, and pixel-count checks before launching Tesseract.

## v0.10.97

Added identical local CPU `/label-image` commands using public Xenova ViT ONNX through Transformers.js. Existing configured `/vision` and `/ocr` are unchanged. Do not infer general vision or 21 verified models from this one adapter.

## v0.10.98

Added MobileNetV2 as a second local CPU image classifier and pinned both classifier repository revisions. ViT remains the default command behavior. Neither option is general multimodal vision.

## v0.10.99

Added CPU `/depth-relief` to both flags-identical editions. A pinned depth model produces a bounded non-flat triangulated photo relief in GLB; continue separately on complete 3D assets.

## v0.10.100

Added pinned Depth Anything V2 Small as a second real CPU depth-relief option and embedded model revision in the exported GLB. Both generate photo reliefs, not full 3D reconstructions.

## v0.10.101

Depth relief GLBs embed an oriented, metadata-free source PNG resized to at most 2048 pixels per side and mapped to the mesh by UVs. Transparency is flattened on white; only one uncalibrated surface exists. Images stay local.

## v0.10.102

Added a separate local CPU `/label-audio` command in both editions for short environmental sound clips. It uses publicly pinned AST weights and the existing WAV decoder, independent of speech transcription.

## v0.10.103

Added `/similarity` for local CPU semantic ranking with immutable MiniLM revision. This is a new direct embedding task, separate from text generation; test prompts are synthetic.

## v0.10.104

Added pinned multilingual MiniLM-L12-v2 via `/similarity --model multilingual`, alongside the default English MiniLM-L6-v2. Use independent cross-language and English examples to check quality; this is not a translation feature.

## v0.10.105

Added `/translate en-es|es-en <short text>` in both editions, backed by separate pinned public OPUS-MT CPU models. Do not count these two directions as generally verified language coverage beyond the recorded smoke evidence.

## v0.10.106

Added one pinned CPU OPUS-MT English→French direction; previous English↔Spanish routes remain. This is not general translation coverage.

## v0.10.107

Added explicit local CPU `/caption-image`, distinct from label-only classification and configured vision.

## v0.10.108

Added `/depth-relief --solid` with backed, watertight modeled topology. Both selected depth models still generate only the front depth; the back is flat, not inferred.

## v0.10.109

Named two distinct pinned Whisper ONNX checkpoints: Tiny.en for the default English path and multilingual Tiny for verified English transcription. Spanish was not verified and is not exposed.

## v0.10.110

Added distinct Whisper Base.en q8 for English with the cache integrity verifier. Keep exact revision and upstream LFS digests together; do not infer Spanish support.

## v0.10.111

Added a fourth distinct upstream English ASR checkpoint, Whisper Small.en, pinned as `small-en`. Keep both Small.en ONNX hashes linked to the exact revision; no other language is enabled.

## v0.10.112

Added opt-in `/ask-image <local PNG or JPEG> <question>` via pinned local SmolVLM-256M-Instruct CPU q8. Keep the model revision and the three ONNX hashes linked; never substitute a text answer when local vision fails.

## v0.10.113

Added opt-in `/draw-local` for the pinned SDXS GGUF with an explicit trusted CPU `sd-cli` installation. The command checks the weight size/SHA-256 before spawning, saves only a structurally validated 512² PNG, and never falls through to another modality. Keep the pinned CPU build revision, conversion revision and weight digest aligned.


## v0.10.114

Added opt-in CPU `/speak-local <English text>` through a separately configured Piper 1.9.2 executable and pinned LJ Speech medium voice/config. No voice uploads or OS fallback. SpeechT5 q8 and fp32 with synthetic conditioning did not meet the repeatable intelligibility gate and were not shipped.

## v0.10.115

Added the optional local CPU `/shape-local` path for the pinned official OpenAI Shap-E text model. The sidecar loads only safetensors, evaluates the learned signed-distance field, and replaces the omitted nonlearned mesh lookup tables with standard Marching Cubes. Node verifies the GLB includes real nonplanar indexed triangles. Keep sidecar opt-in; do not make Python or weights requirements for unrelated commands.

## v0.10.116

Added optional direct pixels-to-3D `/shape-image <local PNG/JPEG>` via the separately pinned image-conditioned Shap-E prior and CLIP vision encoder. No caption/text fallback or flat relief. Both model modes use the same strict indexed nonplanar GLB check, and the CPU sidecar receives only bounded still-image bytes for image mode.

## v0.10.117

Added the pinned official Distil-Whisper small.en and medium.en q8 CPU profiles. Preserve the model revision and published ONNX hashes; these are two actual distilled checkpoints, not aliases for the previously verified full Whisper variants. Distil-small.en requires clearing its inherited task/language flags per call because its published export otherwise looks multilingual to the runtime despite the English-only metadata.

## v0.10.118

Added explicit optional `/draw-local --model sdxs-09 <prompt>`, through the same trusted CPU stable-diffusion.cpp baseline and a separately verified maintainer-documented safetensors conversion of SDXS-512-0.9. Keep a distinct model path, size and SHA-256; no substitutions, weights/runtime bundling, or default DreamShaper change.

## v0.10.119

Added optional `/draw-local --model segmind-tiny-sd <prompt>`, using a pinned documented single-file safetensors conversion and its distinct native sampler profile. Do not reuse either SDXS weight/path, force Python onto the app, or redistribute weights. The published conversion names Segmind Tiny-SD as its base; the author's listed revision is reference provenance, not an assertion that the converter pinned that precise author revision.

## v0.10.120

Added independently pinned official Distil-Whisper large-v3 q8 as a separate English local PCM transcription option. Default stays Tiny.en. A Wan2.1 CPU pilot wrote actual frames but failed visual/motion validation; no Wan command, model coverage or sample is shipped.
