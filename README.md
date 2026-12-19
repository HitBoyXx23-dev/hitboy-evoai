# HitBoy EvoAI

HitBoy EvoAI is a local AI CLI for chat, coding, images, audio and 3D. **v0.10.127 is a preview.** Models and optional media runtimes are installed separately; not every backend or platform has been verified.

## Run

Install Node.js 22 or newer, then run `npm ci` and `npm start`. On Windows, you can start the CLI with `run.bat` after installing dependencies. Enter `/help` to see the current commands or `/exit` to quit. See the local text setup below. Some media profiles download model files on their first use.

## Local media

| Command | What it does |
| --- | --- |
| `/transcribe "clip.wav"` | Local 16-bit PCM WAV transcription; defaults to Tiny.en. Optional profiles include `--model distil-large-v3` for English. |
| `/ocr "photo.png"`, `/label-image "photo.jpg"`, `/caption-image "photo.jpg"` | OCR, image labels and captions. |
| `/ask-image "photo.png" What color is the object?` | Answer a question about a local image using SmolVLM. |
| `/translate en-es Hello`, `/similarity [query,candidate,...]`, `/label-audio "clip.wav"` | Translation, text similarity and audio classification. |
| `/depth-relief "photo.png"` | Photo-based 3D relief, not full 3D reconstruction. |
| `/draw-local a red apple` | Local CPU image generation. Set `EVOAI_SDXS_EXECUTABLE` and `EVOAI_SDXS_MODEL` to the trusted stable-diffusion.cpp binary and pinned model in [the local image profile](src-nodejs/local-sdxs.js). |
| `/speak-local Hello world` | Local Piper speech. Set `EVOAI_PIPER_EXECUTABLE` and `EVOAI_PIPER_MODEL` to your trusted executable and matching model in [the Piper profile](src-nodejs/local-piper.js), keeping its matching configuration next to it. |

### Optional Shap-E

`/shape-local A red apple` and `/shape-image "photo.png"` generate approximate indexed GLB meshes on CPU. Only these commands require a separate Python environment. Point `EVOAI_SHAPE_PYTHON` to a trusted Python 3.12 executable with CPU PyTorch 2.9.1, Diffusers 0.35.2, Transformers 4.57.1, Accelerate 1.11.0, safetensors 0.6.2, scikit-image 0.25.2 and trimesh 4.9.0. Set `EVOAI_SHAPE_MODEL_DIR` or `EVOAI_SHAPE_IMAGE_MODEL_DIR` to the matching local model directory, preserving the relative paths and pinned safetensors in [the shipped inference script](src-nodejs/shap-e-cpu.py). Do not substitute legacy pickle weights. Outputs are approximate and the Windows path has not been verified.

### Optional ComfyUI

Start ComfyUI separately, install the nodes and weights required by your workflow, and export workflow JSON in API format. Create `media-backends.json` in the project root and point each desired entry at its workflow. Match node IDs to your graph. For an image-to-3D workflow, choose a SaveGLB output node:

```json
{
  "image": {
    "protocol": "comfyui",
    "url": "http://127.0.0.1:8188",
    "workflow": "workflows/image.json",
    "promptNode": "6",
    "promptField": "text",
    "outputNode": "9"
  },
  "3d": {
    "protocol": "comfyui",
    "url": "http://127.0.0.1:8188",
    "workflow": "workflows/3d.json",
    "inputMode": "image",
    "imageNode": "6",
    "imageField": "image",
    "outputNode": "9"
  }
}
```

Run `npm run media:doctor` to check configuration. A configured workflow determines the model and output; neither a generated still preview nor a connectivity check verifies neural video generation.

## License

See [LICENSE.md](LICENSE.md). Third-party dependencies, runtimes and model weights have separate terms.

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
