# HitBoy EvoAI 0.10.91 preview validation

Release hold: this build does not meet 21 distinct working models per category. No GitHub commit, tag or release has been published.

- Offline: `npm test`, 10 tests passed, including a mocked ComfyUI workflow and the model verification matrix. Mocked tests are not live inference.
- Fresh Node 24.24.0 Linux x64 workspace: `npm install --no-audit --no-fund` succeeded with Node llama.cpp 3.22.4.
- Live CPU text: through the interactive CLI, selected the imported, checksum-verified [Qwen2.5 0.5B Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/main/qwen2.5-0.5b-instruct-q4_k_m.gguf). The CLI returned “Paris” and reported the loaded model. One live text model smoke test.
- Live CPU code: through the interactive `/code` command, registered the checksum-verified [Qwen2.5 Coder 0.5B Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/blob/main/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf). It returned the requested JavaScript `double(n)` function and reported the loaded coding model. The generated source was inspected, not executed. One live coding model smoke test.
- `npm run models:verify` with empty profile/fixture objects listed all nine categories and correctly refused release (exit 1).
- No ready live ComfyUI backend, 3D workflow plus weights, or GPU was available in the test environment. Model weights are not bundled. ComfyUI, vision and Windows inference are not verified by these tests.
- The package still references the selected HBL-1.0-020 draft. Confirm the exact license text and third-party notices before an external release; no licensing change is made here.

To reproduce the CPU tests, use the README's GGUF import for chat and register a local coding model in `local-models.json` with an ID starting `local-`, `tasks:["coding"]`, the GGUF path, upstream repo, and parameter count. Set `NAVURYX_DEVICE=cpu` and `GPU_LAYERS=0` before `npm start`.

The reusable CPU verification command in `tools/verify-cpu-inference.mjs` also passed with these two existing local GGUFs. Both smoke checks ran through the interactive CLI without model downloads or execution of generated JavaScript. No live media or Windows evidence was added.

## Live CPU transcription and edition parity

- Actual interactive `/transcribe` with pinned Transformers.js 3.7.2 and [Xenova Whisper tiny.en](https://huggingface.co/Xenova/whisper-tiny.en) transcribed a synthetic 16 kHz PCM WAV correctly: “The blue bicycle is standing next to the red door.” This is one live English transcription smoke test, not broad audio coverage. No user audio or weights are included.
- The optional CPU audio dependency installer defaults to skipping the unused ONNX CUDA download. Existing explicit environment overrides are preserved.
- Run `node tools/check-edition-parity.mjs <HitBoy-folder> <Navuryx-folder>` with separate trusted copies. It verifies shared code, examples, test commands and locked dependencies; the NeuralSight browser preview has separate themes.

## v0.10.92 CPU speech smoke

- Linux x64, Node.js 24.24.0, kokoro-js 1.2.1 with ONNX Kokoro-82M-v1.0, q8 CPU, default af_heart voice. In this edition’s actual interactive CLI, `/speech The blue bicycle is standing next to the red door.` returned a generated WAV. FFprobe confirmed signed 16-bit PCM, mono, 24 kHz, 3.400 seconds. No Windows SAPI, GPU, or cloud inference service was used. The synthetic WAV, dependencies, and model weights are not bundled.
- 11/11 regression tests in each edition; parity verified across 125 runtime, test, runner, and example files plus matching locked dependencies.
- This verifies one speech model on one fixture only. Live 3D and 21-per-category release coverage remain unverified; not v1.0.0.

## v0.10.93 cancellation regressions

15/15 local tests passed across each edition. Four new mocked cancellation cases cover pre-submit abort, deletion scoped to an acknowledged queued job ID, abort while reading an already-completed job with no saved output, and no deletion when the request was not acknowledged. These tests do not verify a live ComfyUI service or interrupt a remote job that has started. Edition parity passed for 126 checked files. Prior live text, coding, transcription and speech smoke results were recorded on older previews; no new model inference this pass.

## v0.10.94 backend diagnostics

18/18 tests passed in each edition, with parity across 129 checked files. Mock responses verify CPU validation, no redirects, proxy HTML and malformed payload rejection, a bounded response, failed HTTP status handling, and one check per backend origin. No additional live inference was run and no v1.0 gate was cleared. See the [ComfyUI server API](https://docs.comfy.org/development/comfyui-server/comms_routes).

## v0.10.95 local OCR

This edition’s exact interactive CLI ran `/ocr "fixture image.png"` with locally installed Tesseract 5.5.0 and English language data on Linux. It returned the exact text `LOCAL OCR TEST 2026` from a synthetic PNG. No network calls, installations, or model downloads were needed. Both editions passed 20/20 Node tests and the 131-path parity check. This verifies one OCR engine on one image, not general vision, live 3D, or 21 working models per category.

## v0.10.96 JPEG OCR

Exact interactive CLI on Linux Tesseract 5.5.0 read the expected synthetic sentence from both PNG and progressive JPEG in this edition. 21/21 regressions per edition; parity across 131 checked files. These tests are OCR only; no new full vision, 3D or other live model results.

## v0.10.97 live CPU image labels

Exact interactive CLI `/label-image cats.png` on Linux CPU with Transformers.js 3.7.2 and [Xenova ViT](https://huggingface.co/Xenova/vit-base-patch16-224) q8 classified the pinned public [COCO fixture](https://huggingface.co/datasets/huggingface/documentation-images/blob/6c9281a0d8895d8236d4f47ea85cedade950b29e/coco_sample.png) as Egyptian cat (82.1%), tabby (12.2%), then tiger cat (4.5%). ONNX SHA-256: fe13a717a54c0f6ef1a966e0dd67a82e532e0898018fc50f7c37d437c225074a. The image remained local during inference. Both editions passed 23/23 tests and parity across 133 paths. This is one model/fixture, not general vision, live 3D, 21 per category, or v1 readiness. Neither weights nor fixture are included.

## v0.10.98 two CPU classifiers

Exact live interactive CLI results on both Linux previews: default ViT q8 at [66fef68](https://huggingface.co/Xenova/vit-base-patch16-224/commit/66fef688e8dbe77dd9d5aa256353f9ad8b0ef799) returned Egyptian cat (82.1%) on the previous COCO fixture. MobileNetV2 fp32 at [c5903ea](https://huggingface.co/onnx-community/mobilenet_v2_1.0_224/commit/c5903ea5f5bb219f02c85a778af0fedf14f502d8) returned tabby (75.9%) on that fixture and Samoyed (48.2%) on the official [PyTorch MobileNet sample](https://pytorch.org/hub/pytorch_vision_mobilenet_v2/). The MobileNetV2 q8 export misclassified both and is intentionally not exposed. 24/24 Node tests passed each; parity verified across 133 checked paths. No general vision, live 3D, or 21 verified models per category. No weights/fixture bundled.

## v0.10.99 actual CPU depth-relief geometry

On Linux, the exact interactive `/depth-relief bread.png` used pinned [Depth Anything Small](https://huggingface.co/Xenova/depth-anything-small-hf/commit/2e942621ab9f2371c1df9eb223291b5ac31475e6) fp32 through Transformers.js 3.7.2, with the [upstream public bread image](https://huggingface.co/datasets/Xenova/transformers.js-docs/blob/main/bread_small.png). Both CLI builds produced a 63,904-byte GLB with 2,688 finite vertices at distinct relative depths and 5,166 triangles with in-bounds vertex indices. 26/26 tests per edition and parity over 136 paths. This proves one local depth model and actual front-facing relief geometry, not full reconstruction or model quality/scale accuracy. No images, GLBs, installed packages, or model weights are bundled.

## v0.10.100 two live CPU depth models

Both exact interactive Linux CLIs verified V1 and [V2 Small fp32](https://huggingface.co/onnx-community/depth-anything-v2-small-ONNX/commit/c3b67641fd837b2368757101311e5d21e511441e) from the same public bread photo. Each GLB contained 2,688 vertices with distinct finite depths and 5,166 in-bounds triangles, with the chosen model revision in its metadata. Position buffer SHA-256 differs by model (V1 0a025cb5dde8186ea646efd040b156ffd2088f5f09c9a82d12a59cbd67ab39df, V2 9415733a0f5628cc31672afd324e08a5cf6dfefcabca243966adcdc2e8b81cc9) and matches between editions. 27/27 tests each; parity over 136 checked paths. These are two front-facing relief options, not full object reconstruction, general model accuracy validation, or the 21-per-category goal. Assets and model weights are excluded.

## v0.10.101 actual textured mesh and render

Both exact Linux v0.10.101 interactive CLIs generated an 809,300-byte textured GLB through `/depth-relief --model v2 bread.png` with the public test photo and pinned Depth Anything V2 Small FP32 on CPU. Both meshes preserve 2,688 vertices and 5,166 indexed triangles. Each packed 640×424 RGB PNG compared pixel-for-pixel equal to the canonical decoded source. Blender 4.3.2 imported packed texture and UVs, then rendered each with Cycles CPU: 11,008 opaque render pixels and 5,747 distinct rounded RGB colors. The texture is embedded, not an external file reference. 28/28 tests each; parity over 136 checked paths. No full reconstruction, weights, photos or generated GLBs included.

## v0.10.102 live CPU environmental audio labels

Both exact Linux interactive previews ran `/label-audio meow.wav` on the short public [Transformers.js AST demo WAV](https://huggingface.co/docs/transformers.js/en/api/pipelines) (converted to mono 16 kHz PCM) with public [Audio Spectrogram Transformer q8](https://huggingface.co/Xenova/ast-finetuned-audioset-10-10-0.4593/commit/249a1fbf0286b40e7f1ed687a8ae396997bf7dc6). Both returned Meow (57.1%), Cat (22.1%), Domestic animals/pets (10.8%). The clip was only decoded and classified locally. 30/30 tests each; parity across 138 checked files. One sound-label smoke test, not a broad model-quality claim or 1.0 release evidence. No clip, weights, or dependencies are bundled.

## v0.10.103 live CPU semantic embeddings

Both exact Linux CLI builds passed `/similarity ["A cat is asleep on a couch.","How do I change a car tire?","A kitten is sleeping on the sofa."]` with fixed [MiniLM-L6-v2 q8 revision](https://huggingface.co/Xenova/all-MiniLM-L6-v2/commit/751bff37182d3f1213fa05d7196b954e230abad9). The related candidate scored 0.7687 and ranked above the unrelated candidate (−0.0163); results matched between editions. 32/32 Node tests passed each and parity passed for 140 checked paths. Scores are cosine similarity, not probabilities. One synthetic ranking smoke test is not a model-quality benchmark or 1.0 proof. Input stays local; no installed runtime or weights are bundled.

## v0.10.104 live bilingual semantic ranking

Both exact Linux CLI builds passed three local CPU ranking smoke cases: default English MiniLM retained 0.7687 vs −0.0163 on the English cat paraphrase fixture; pinned [multilingual MiniLM-L12-v2 q8](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/commit/2c4055b12046f11709e9df2c122e59ffbdc2f900) scored 0.9536 vs −0.1076 on that same fixture, and ranked an equivalent Spanish train sentence 0.9626 ahead of unrelated Spanish soup text 0.0006. Both editions returned identical outputs. 33/33 tests each; parity across 140 checked files. These synthetic cases do not imply broad multilingual accuracy or translate text. No weights/fixtures/dependencies packaged.

## v0.10.105 local CPU translation

Both exact Linux CLIs passed pinned OPUS-MT q8 translation: [English→Spanish](https://huggingface.co/Xenova/opus-mt-en-es/commit/4b002a4c7edd54a7ced58877258b87f7efd3f892) “The train leaves at eight.” → “El tren sale a las ocho.”; [Spanish→English](https://huggingface.co/Xenova/opus-mt-es-en/commit/eadfd7c658a9d8929ac3b8e996b68a68e2c7d480) “Necesito un vaso de agua.” → “I need a glass of water.” No synthetic text left the inference process. Transformers.js emitted a Marian fast-tokenizer compatibility warning; these short smoke cases do not prove broad quality or additional language coverage. 35/35 tests each and parity across 142 files. No weights/dependencies included or release promoted.

## v0.10.106 live CPU English to French

Both exact Linux CLIs ran `/translate en-fr The train leaves at eight.` on the pinned [OPUS-MT English–French model](https://huggingface.co/Xenova/opus-mt-en-fr/commit/28726206f80896b90035bd99cccd5cc1e151f916) in q8 and returned “Le train part à huit heures.” Existing English↔Spanish routes were preserved and covered by selection regression, not live-retested for this build. 35/35 tests each, parity across 142 files. The Marian fast-tokenizer compatibility warning remains; one fixture is not broader translation quality validation. No weights, dependencies, or user text included.

## v0.10.107 live CPU image captions

Both exact Linux CLIs ran `/caption-image cats.png` using pinned [ViT-GPT2 q8](https://huggingface.co/Xenova/vit-gpt2-image-captioning/commit/077550ae0729f9af280c9d885ea9b0380fc8e815) and the public [COCO sample](https://huggingface.co/datasets/huggingface/documentation-images/blob/6c9281a0d8895d8236d4f47ea85cedade950b29e/coco_sample.png). Both returned “a cat laying on a couch with a cat laying on it.” This generated description is separate from classification; the wording is awkward and one fixture is not broad accuracy evidence. No image was uploaded. 36/36 tests per edition, parity 144 checked paths. No model weights, dependencies or test photos included.

## v0.10.108 live CPU watertight relief

Both exact Linux interactive builds used `/depth-relief --solid bread.png` with the public bread fixture and pinned Depth Anything V1 Small FP32. The textured GLBs have 5,376 vertices, 10,748 triangles, 16,122 manifold edges, and 2,688 distinct front depths. Direct binary inspection verified each shared edge is used twice with opposite winding; Blender independently imported the packed texture and UV layer, confirmed manifold edges and measured positive signed volume 0.1702 normalized units³. This is a single-photo inferred front with flat back and generated side walls, not reconstructed reverse surfaces or physical manufacturing approval. 37/37 tests each, parity 144 paths. No model weights or sample assets included.

## v0.10.109 two live pinned Whisper checkpoints

Both exact Linux CLIs ran the same short synthetic English PCM utterance with the default [Tiny.en q8](https://huggingface.co/Xenova/whisper-tiny.en/commit/79fb389fc764e7c395bd330e9531d9d32ada7049) and `/transcribe --model tiny --language en` using [multilingual Tiny q8](https://huggingface.co/Xenova/whisper-tiny/commit/5332fcc35e32a33b86612b9a57a89be7906102b1). All four real CPU calls returned “The blue bicycle is standing next to the red door.” These are distinct upstream checkpoints, not alternate quantizations. A synthetic Spanish trial did not pass, so only English is exposed. First use may fetch public model files; audio stays local. 38/38 tests per edition, parity 145 paths, no weights, test audio or installed dependencies included.

## v0.10.110 live English Whisper Base.en

Both exact Linux CLIs ran `/transcribe --model base-en` on two synthetic flite WAVs with pinned [Whisper Base.en q8](https://huggingface.co/Xenova/whisper-base.en/commit/95bf40a508535962c6483ead40270b2e32267508), returning “The blue bicycle is standing next to the red door.” and “Please open the window before the train arrives.” SHA-256 of both downloaded ONNX weights matched [published upstream LFS metadata](https://huggingface.co/api/models/Xenova/whisper-base.en/revision/95bf40a508535962c6483ead40270b2e32267508?blobs=true) before the four CLI runs. The machine-readable receipt is `tools/whisper-asr-smoke-evidence.json`. Earlier Tiny/Tiny.en checkpoints remain selectable and passed fixtures on v0.10.109; not live-rerun in this v0.10.110 build. 38/38 tests per edition; parity 147 checked files including evidence. English only; no weights/audio/dependencies bundled.

## v0.10.111 live English Whisper Small.en

Both exact Linux CLIs ran `/transcribe --model small-en` on two synthetic flite WAVs with pinned [Whisper Small.en q8](https://huggingface.co/Xenova/whisper-small.en/commit/fa16a75f5d91e83ecb6a2ccb690f14d91ef00ca4), returning “The blue bicycle is standing next to the red door.” and “Please open the window before the train arrives.” Both ONNX weights matched [published upstream LFS SHA-256 and sizes](https://huggingface.co/api/models/Xenova/whisper-small.en/revision/fa16a75f5d91e83ecb6a2ccb690f14d91ef00ca4?blobs=true) before the four runs. Current receipt: `tools/whisper-small-asr-smoke-evidence.json`. Earlier Tiny, Tiny.en, and Base.en remain selectable but were not live-rerun in this version. 38/38 tests each, parity 149 paths. This does not establish broader quality or language support. No weights, audio or node dependencies included.

## v0.10.112 CPU Visual Q&A

- Actual interactive CLI, Linux x64, Node 24.24.0, Transformers.js 3.7.2, pinned SmolVLM-256M-Instruct q8 CPU with one global image view. Both editions returned 'The square is red.' and 'Blue' to the same square-color question with different PNG fixtures, and 'The shape shown is a circle.' for the shape question.
- All three ONNX files matched upstream LFS size/SHA-256. The full offline unit suite passed 41/41 in each edition. See `tools/smolvlm-vqa-smoke-evidence.json`.
- One checkpoint and three synthetic fixtures, not wider visual accuracy or Windows validation. No fixtures, model files or dependencies bundled. The release hold remains.

## v0.10.113 CPU text-to-image

- Exact interactive CLI on both editions generated actual 512×512 PNGs with the documented SDXS Q8_0 GGUF on Linux CPU: a red studio apple and blue breaking ocean waves. Outputs were visually checked, independently decoded and measured for RGB dominance. Outputs for the same prompt were byte-identical across editions; different prompts produced different image bytes.
- Weight size and SHA-256 matched the pinned upstream LFS metadata. Inference used the official checksum-verified CPU release at commit da36a8e, not the independently attempted source build. Details and output hashes: `tools/sdxs-cpu-smoke-evidence.json`.
- 44/44 tests passed per edition including standard CRC32 vector, corrupt PNG rejection and fail-closed output cleanup. Two prompts do not establish general quality, Windows support, or 21 working models per category. No generated outputs, weight or runtime bundled.

## v0.10.114 local CPU speech

- In both exact 0.10.114 CLIs, two English prompts produced distinct, decoded mono 22.05 kHz signed 16-bit PCM WAVs through trusted Piper 1.9.2 and the checksum-verified pinned LJ Speech medium voice and configuration. Independently transcribed on local CPU by pinned Whisper Tiny.en, all four WAVs matched their target words; punctuation and capitalization were not scored.
- Read scope: the selected local executable, exact model and adjacent config, and WAV created in this app’s outputs directory. Launch scope: one no-shell Piper process, text via stdin, no audio playback, GPU, model fetch, or fallback.
- 47/47 regression tests per edition. Evidence: `tools/piper-cpu-speech-smoke-evidence.json`. No model, generated audio, runtime or reference voice was bundled. Only two English fixtures were tested on Linux CPU. No Windows or 21-per-category release claim.


## v0.10.115 CPU text-to-3D

- Exact interactive CLIs generated actual GLBs from two separate text prompts with the pinned official OpenAI Shap-E checkpoint, CPU only. Vertex/index/buffer validation independently rejected coplanar or invalid meshes; generated meshes were nonplanar. Generated vertex and triangle counts, SHA-256 digests, and independent Blender three-view imports: `tools/shap-e-cpu-smoke-evidence.json`.
- The version-pinned safetensors omit only two nonlearned mesh-lookup buffers; the program extracts real geometry from the learned signed-distance field using standard Marching Cubes instead. No pickle weight or procedural fallback.
- 49/49 tests per edition. One checkpoint, two narrow Linux CPU smoke prompts and three views each. No claim of faithful prompt interpretation, polished topology, Windows verification, or release-level model count. Source archives contain no generated meshes, images, weights, or runtime binaries.


## v0.10.116 CPU image-to-3D

- Each exact interactive edition independently generated a distinct indexed, nonplanar GLB from a different original synthetic PNG through the pinned official image-conditioned checkpoint. The model received pixels only, with no filename or text prompt; fixed seed, steps, shared renderer and decode settings.
- Geometric bounds, binary index validation and generated vertex RGB statistics checked. Actual GLBs imported into Blender with matching counts and rendered from three angles, with differing silhouette masks. This establishes real image-conditioned model output, not exact-object reconstruction, unseen-surface fidelity, or production topology.
- Published LFS hashes matched the vision, image prior and renderer weights. No downloads are made by the command. 51/51 tests per edition, with parity. Evidence: `tools/shap-e-image-cpu-smoke-evidence.json`. No runtime, weights, fixtures or generated meshes included. No Windows or v1.0 model-coverage claim.


## v0.10.117 offline Distil-Whisper

- Both exact interactive CLIs transcribed two known English PCM WAV fixtures on local CPU using both pinned official Distil-Whisper q8 checkpoints. All eight final trials recovered every anchor word and achieved 0% word error rate with case and punctuation ignored (gate: at most 20% for each). Model file sizes and SHA-256 digests matched published LFS metadata; fetch was disabled during inference.
- Distil-small.en initially failed the second phrase in the separate kal synthetic-voice diagnostic (25% word error rate, missing anchor). Rerunning the same words with awb passed; the earlier failure is retained in the evidence as a voice-sensitivity limit, not counted as a pass. See `tools/distil-whisper-cpu-smoke-evidence.json`.
- 52/52 regression tests per edition. This is narrow English synthetic input on Linux x64, not a benchmark or a Windows or 21-model-per-category claim. No model assets or audio fixtures bundled.


## v0.10.118 SDXS-0.9 CPU image generation

- Four actual interactive CLI runs: each edition generated 512×512 PNGs of a red apple and blue ocean waves with the separately trained SDXS-512-0.9 via the pinned maintainer-documented safetensors conversion. The conversion matched its published LFS SHA-256 and the native CPU archive matched its published release digest.
- Images were independently decoded, visually inspected, and checked for red-versus-blue dominance. Each new image differs from the historical DreamShaper output for the same prompt and seed; two prompts are not a benchmark. Evidence: `tools/sdxs-09-cpu-smoke-evidence.json`.
- 53/53 regression tests per edition. No Windows verification, no model counts or v1.0 claims, no model/PNG/runtime bundled. The existing DreamShaper default and its separate model path remain unchanged.


## v0.10.119 Segmind Tiny-SD CPU image generation

- The exact HitBoy interactive CLI produced one red-apple PNG, and the exact Navuryx interactive CLI produced one blue-ocean PNG, each 512×512, using the pinned documented Segmind Tiny-SD conversion. The model file matched its published LFS size and SHA-256 and was read by the checksum-verified official native CPU binary. No pickle load.
- Subject and color were visually checked, independently decoded, and measured; each output differed from historical SDXS DreamShaper and 0.9 outputs for the same prompts. Evidence: `tools/segmind-tiny-sd-cpu-smoke-evidence.json`.
- 54/54 tests per edition. Settings were Euler ancestral, 20 steps, CFG 7, 512², flash attention, and seed 42. Default DreamShaper and SDXS-0.9 remain unchanged. No generated outputs, weights, or runtimes in source ZIPs. No Windows, benchmark, or v1.0 coverage claim.


## v0.10.120 English offline ASR and Wan pilot

- Distil-Whisper large-v3 q8 CPU: both exact interactive edition CLIs transcribed both original synthetic English PCM fixtures. Four real trials, 0% normalized word error and every phrase-specific anchor present. Network fetch was disabled during inference. Published ONNX digests and lengths matched the immutable checkpoint revision. See `tools/distil-large-v3-cpu-smoke-evidence.json`.
- Bounded native Wan2.1 attempt: genuine 17 decoded frames at 256²/8fps and roughly 154 seconds wall, under 8 GiB RSS. It failed visual and motion validation: no recognizable moving car and no red centroid track. No video route or video model count was added. See `tools/wan21-cpu-pilot-failure.json`.
- 55/55 tests in each edition. No source-included models, runtime binaries, WAVs, frames or footage, and no Windows, broad speech quality, or v1.0 claim.
