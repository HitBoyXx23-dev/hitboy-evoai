# HitBoy EvoAI

HitBoy EvoAI is a local AI CLI for chat, coding, images, audio and 3D. **v0.10.120 is a preview.** Models and optional media runtimes are installed separately; not every backend or platform has been verified.

## Run

Install Node.js 22 or newer, then run `npm ci` and `npm start`. On Windows, you can start the CLI with `run.bat` after installing dependencies. Enter `/help` to see the current commands or `/exit` to quit. For an existing compatible GGUF, place it in `local-models/` and run `/use` to find its ID. Some built-in profiles download model files on first use.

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
