# HitBoy EvoAI

**A local-first AI workspace with automatic model routing and multimodal tools.**

HitBoy EvoAI is an experimental AI application focused on running models locally, choosing an appropriate model for each request, and bringing text, coding, and media workflows into one interface.

> **Current release:** `1.0.0-rc.7`  
> **Status:** Release candidate. Not a stable 1.0.0 release.

[Repository](https://github.com/HitBoyXx23-dev/hitboy-evoai) · [Issues](https://github.com/HitBoyXx23-dev/hitboy-evoai/issues) · [Releases](https://github.com/HitBoyXx23-dev/hitboy-evoai/releases)

---

## Contents

- [What is EvoAI?](#what-is-evoai)
- [Current capabilities](#current-capabilities)
- [Getting started](#getting-started)
- [Using EvoAI](#using-evoai)
- [Automatic model routing](#automatic-model-routing)
- [Performance and memory management](#performance-and-memory-management)
- [RAM-based model size policy](#ram-based-model-size-policy)
- [Model calibration](#model-calibration)
- [Media and multimodal tools](#media-and-multimodal-tools)
- [Configuration](#configuration)
- [Privacy and model downloads](#privacy-and-model-downloads)
- [Project status](#project-status)
- [License](#license)

## What is EvoAI?

EvoAI aims to make local AI easier to use. Instead of requiring users to manually choose a model for every request, its language router selects an eligible text or coding model based on the request, available local models, and measured calibration results when available.

The project also provides separate tools and integrations for image, audio, transcription, OCR, 3D, and video workflows. These capabilities have different setup requirements and verification levels. A listed model or backend candidate is not automatically a working integration.

**Design goals**
- Local-first inference for supported workflows.
- Automatic routing between eligible language models.
- Clear model provenance and integrity checks.
- Separate, explicit configuration for media backends.
- Practical commands and understandable setup.
- Honest reporting of tested, experimental, and unfinished features.

## Current capabilities

| Area | Current implementation |
| --- | --- |
| Text generation | Local GGUF inference through the language runtime |
| Coding | Separate coding route with eligible local checkpoints |
| Model selection | Automatic role-based routing |
| Calibration | Compare installed eligible checkpoints against your own test cases |
| Model integrity | Pinned file sizes and SHA-256 verification |
| External providers | Optional, explicitly configured providers |
| Image and audio | Separate local tools and configured media integrations |
| OCR and transcription | Dedicated local workflows with individual requirements |
| 3D | Local preview tools and configurable ComfyUI workflows |
| Video | Configured ComfyUI/native backend or optional experimental CPU path |

Availability depends on the command, installed assets, operating system, and configured backend. See the project documentation and validation files for the exact verification scope.

## Getting started

### Requirements

- Windows or Linux x64.
- Node.js 24 recommended.
- npm.
- Internet access for initial dependency and model downloads.
- Sufficient disk space and RAM for the models you choose.

The package declares Node.js 22 or newer. The current Windows launcher instructions recommend Node.js 24.

### Windows

1. Install Node.js and npm.
2. Download or clone this repository.
3. Open the project folder.
4. Run:

```bat
run.bat
```

The launcher installs the Node dependencies with `npm ci` when the runtime package is missing.

### Linux

From the repository directory:

```bash
npm ci
npm start
```

### First model download

EvoAI chooses a model based on the request, total system RAM, and current free host memory. Its hard parameter-count policy is:

| Total system RAM | Eligible models | Example route |
| --- | --- | --- |
| Below 8 GiB | Below 1B parameters only | SmolLM2 360M for text; Qwen2.5 Coder 0.5B for coding |
| 8 GiB or more | 1B parameters or larger only | Discover compatible 1.5B, 1.7B, 3B, 4B, and larger GGUFs |

On higher-memory systems, EvoAI checks the adaptive model registry and chooses the largest eligible checkpoint whose verified quantized file and runtime headroom fit. The pinned Qwen2.5 32B and 72B checkpoints are considered only when their full selected GGUF files fit. EvoAI verifies file size and SHA-256 before accepting a downloaded checkpoint. Actual storage requirements are higher once dependencies, caches, and other assets are included.

Set `EVOAI_AUTO_INSTALL=0` to disable automatic language-model downloads. Manual `npm run models:install -- text --accept-download` and `coding` commands use the same hardware-aware selector and install only the selected checkpoint for that role.

**Memory behavior:** EvoAI reserves a proportional amount of host RAM (up to 4 GiB) and additional inference headroom. GPU memory is evaluated separately by the native runtime. If a selected checkpoint does not fit, the router tries other eligible models in the same parameter tier. It never crosses the 1B threshold to make a request succeed.

## Using EvoAI

Start the application and enter a normal request. You do not need to manually select a language model for ordinary text or coding requests.

Examples:

```text
Hello!
Explain how async functions work.
Write a JavaScript function that sorts an array.
Review this code and explain the bug.
```

Useful commands:

| Command | Purpose |
| --- | --- |
| `/models` | Inspect active model profiles and routes |
| `/model-options coding` | Inspect coding model candidates |
| `/text <prompt>` | Explicit text request |
| `/code <prompt>` | Mark a request as a coding task |
| `/status` | Inspect routing and provider status |
| `/image <prompt>` | Use the configured image workflow |
| `/video <prompt>` | Use the configured video workflow |
| `/3d <input>` | Use the configured 3D workflow |

Individual commands can have additional options and setup requirements. The examples above are not a guarantee that every media backend is installed.

## Model catalog balance

The selectable model-option catalog maintains **21 candidates in every task category**: text, coding, reasoning, math, image, vision, video, music, speech, audio understanding, transcription, and 3D. A regression test enforces the same count and unique model IDs in each category. The uncensored list is a cross-category opt-in mode, not a separate task category.

These are catalog candidates, not a claim that all 21 are already installed or supported by the active runtime. Before provisioning, each backend must check repository availability, supported format, required auxiliary assets, hardware budget, and runtime compatibility. Failed or incompatible candidates must be skipped without downloading their weights.

## Automatic model routing

EvoAI separates language requests into roles such as general text and coding.

The current default routing behavior is:

- Greetings and simple factual prompts use one compact 1B+ checkpoint (maximum 2.0 GB download on hosts above 8 GiB RAM); EvoAI does not provision a 7B/32B model for `hi`.
- Longer or explicitly complex requests use the larger-model route when resources permit.
- Straightforward coding prefers Qwen2.5 Coder 32B.
- More complex requests can use a 72B checkpoint when the required resources are available.
- Eligible local checkpoints are verified before use.
- Configured external providers can override local routing according to provider configuration.

Routing is based on available eligible models and configured policy. It is not a claim that EvoAI has benchmarked every model in its research catalog.

For a compact request, EvoAI filters the adaptive registry by the 2.0 GB checkpoint-download ceiling, selects the smallest eligible model, and returns only that one candidate. This avoids downloading multiple fallback checkpoints for a greeting. GGUF is still a complete-file format in this path: EvoAI downloads the selected compact GGUF in full, not arbitrary slices of a larger model. Runtime RAM depends on the model, context length, KV cache, and backend; a sub-2 GB download does not guarantee less than 1 GB of RAM use.

### Model candidates versus integrated models

The project maintains a broader model-options catalog, including a curated low-refusal / uncensored / abliterated text-model registry. When a request explicitly asks for an uncensored or less restrictive model, EvoAI checks the allow-listed Hugging Face repositories, reads their current GGUF file metadata, and selects a compatible quantized file that fits the available host-memory budget. It downloads only the selected checkpoint, verifies its published SHA-256, and tries another eligible candidate if loading fails. Discovery metadata is cached for 30 minutes.

The initial allowlist includes Qwen Heretic, Llama Abliterated, Dolphin, Gemma Abliterated, Qwen Abliterated, Muse Glimmer, and DeepSeek-R1 Distill variants. Use `/model-options uncensored` to inspect the catalog. These candidates are opt-in only through the explicit `/uncensored` command prefix. Natural-language mentions, environment preferences, and ordinary greetings never enable this registry. They are never a default or fallback. These are community model labels, not independent guarantees of behavior or quality. Review each model card, license, and provenance before downloading.

For supported GGUF files, the runtime uses memory mapping and configurable GPU-layer offload. This lets the operating system page model data as needed and lets some layers remain in host RAM rather than GPU memory. Supported MoE architectures can route active experts at inference time. These are runtime and quantization optimizations, not arbitrary removal of dense-model weights.

**Important limitations:** the first implementation auto-discovers single-file GGUF quantizations with verifiable SHA-256 metadata. Split GGUF repositories, non-GGUF formats, arbitrary layer extraction, cross-model weight mixing, and every architecture in the community catalog are not automatically supported. A split checkpoint generally requires all shards for the selected quantization. A catalog entry is not proof that the runtime can load it.

The current release does **not** claim 21+ fully working models in every category, automatic extraction of arbitrary components from 21+ models, or universal cross-architecture model fusion.

## Performance and memory management

The 1.0.0-rc.7 candidate includes adaptive inference allocation:

- Memory planning reserves host RAM for the operating system and native runtime before sizing inference.
- Context size scales from 1,024 to 4,096 tokens based on available headroom.
- Batch size scales from 4 to 32 based on available headroom.
- If model/context allocation fails, the loader retries smaller context and batch combinations before moving to a lower GPU-layer configuration.
- GGUF model files use memory mapping where supported, avoiding an unnecessary eager copy of the complete checkpoint into application-managed buffers.
- The runtime pool keeps one model resident at a time to avoid holding multiple full checkpoints in memory.
- Automatic model provisioning downloads only the selected checkpoint rather than the entire candidate catalog.

These are allocation and throughput optimizations, not a guarantee of a particular tokens-per-second result. Actual performance depends on the selected model, quantization, CPU, GPU, drivers, RAM bandwidth, and context length. Compare results with the included benchmark command on the target machine.

## RAM-based model size policy

EvoAI applies a hard parameter-count rule using the machine's **total physical RAM**, then checks current free RAM before choosing or downloading a checkpoint:

| Installed system RAM | Eligible model sizes |
| --- | --- |
| 2 GiB | Below 1 billion parameters |
| 4 GiB | Below 1 billion parameters |
| Below 8 GiB | Below 1 billion parameters |
| More than 8 GiB | 1 billion parameters or larger |

The 8 GiB boundary is intentional: a machine with exactly 8 GiB uses the 1B+ tier. Only machines with less than 8 GiB use the sub-1B tier.

- Low-memory systems use the pinned SmolLM2 360M text model or Qwen2.5 Coder 0.5B / Qwen2.5 0.5B for coding-compatible requests.
- Higher-memory systems discover compatible 1B+ GGUF checkpoints from the adaptive model registry, then select a quantization that fits the current free-memory budget.
- Larger pinned models remain candidates only when their verified file size and runtime headroom fit.
- Uncensored/abliterated models are never selected just because they exist in the catalog. They are considered only when explicitly requested or enabled through `EVOAI_MODEL_PREFERENCE=uncensored`, and they must still pass the RAM-tier rule.
- Manual `models:install` commands use the same selector, so `all` means the selected text and coding checkpoints for this machine, not every catalog entry.

The router fails closed if it cannot find a model in the required parameter tier. It does not silently use a 0.5B model on a system above 8 GiB, or a 1B+ model on a system with less than 8 GiB RAM. A model being listed in the research catalog does not mean its repository, checkpoint, or runtime has been verified; the downloader requires a discovered file size, supported GGUF quantization, pinned revision, and SHA-256.

## Model calibration

You can compare installed eligible checkpoints using your own representative test cases.

Install the relevant models first:

```bash
npm run models:install -- text --accept-download
```

Or use `coding` for the coding route.

Create a JSON array of test cases:

```json
[
  {
    "id": "js1",
    "prompt": "Output only the result of JavaScript typeof null.",
    "answer": "object"
  }
]
```

Run calibration:

```bash
node src-nodejs/index.js --calibrate coding cases.json
```

Use `text` instead of `coding` to calibrate general text models.

Calibration evaluates eligible installed checkpoints sequentially using the same prompts. The generated `quality-scores.json` records the dataset hash, accuracy, and mean elapsed time, including initial model loading.

- Complex requests prioritize measured accuracy.
- Simple requests can prefer the fastest measured model within two percentage points of the best score.
- Calibration results are specific to your test dataset and machine.
- No precomputed benchmark scores ship with this release.

Remove `quality-scores.json` to restore the default routing behavior.

## Media and multimodal tools

Media functionality uses separate integrations and local tools. It is not automatically provided by the text model.

Depending on the workflow, EvoAI includes or supports:

- **Image:** Configured image generation and local image tools.
- **Speech:** Local speech generation and configured speech backends.
- **Transcription:** Local Whisper-family model options.
- **OCR:** Local printed-text recognition using Tesseract.
- **Image understanding:** Dedicated local image-question and classification workflows.
- **Depth and 3D:** Image depth-relief tools, optional Shap-E previews, and configurable 3D workflows.
- **Video:** Configured ComfyUI/native workflows and an optional experimental CPU preview.

### ComfyUI

For ComfyUI workflows:

1. Install and run ComfyUI separately.
2. Install the nodes and model weights required by your workflow.
3. Export the workflow in API format.
4. Copy the relevant example configuration into `media-backends.json`.
5. Update workflow paths, prompt node IDs, input fields, and output node IDs.
6. Restart EvoAI and test the configured command.

EvoAI does not bundle every ComfyUI model or custom node. A valid configuration or successful preflight check does not by itself prove that GPU inference works.

### Experimental features

Some local media tools require independently installed runtimes, model files, or environment variables. Their setup instructions are intentionally kept separate from the basic text installation.

Check the relevant verification documentation before relying on an experimental workflow. In particular, platform support and real inference results must not be assumed from a passing unit test.

## Configuration

### Automatic downloads

Disable automatic language downloads:

```text
EVOAI_AUTO_INSTALL=0
```

Some optional media setup paths have their own environment switches. For example, automatic video setup is separate from language-model provisioning.

### External providers

EvoAI can use explicitly configured OpenAI-compatible text or coding providers.

1. Copy `providers.example.json` to `providers.json`.
2. Configure the endpoint, model ID, and supported roles.
3. Store API credentials in environment variables.
4. Reference the environment variable through the provider's `keyEnv` setting.
5. Restart EvoAI.

Provider priorities are configuration preferences, not benchmark scores.

Provider strategies include:

- `fallback`: use the first successful provider.
- `collaborate`: request multiple drafts and attempt a synthesis response.

Collaboration is output-level cooperation between providers. It is not neural-weight merging, and it does not guarantee better answers.

External providers receive the requests routed to them. Collaboration may send generated drafts to another configured provider and can increase latency and cost.

## Privacy and model downloads

EvoAI is designed to support local workflows, but not every feature is automatically offline.

- Local inference keeps prompts on the machine for that inference path.
- First use may download public model files and runtime dependencies.
- Configured external providers receive the requests sent to them.
- Media backends may run locally or on separately configured services.
- Images and audio used by local tools are processed according to the selected workflow.

Review each model's license and terms before downloading, using, or redistributing it. Verify third-party runtimes and binaries before configuring them.

## Project status

**HitBoy EvoAI 1.0.0-rc.7 is a release candidate.**

The active implementation is in `src-nodejs/`. A future Rust/Hust implementation and a Windows application are not represented as completed deliverables in this release.

The project distinguishes between:

- **Implemented:** present in the codebase.
- **Verified:** exercised by the documented tests or local inference checks.
- **Experimental:** available with limitations or incomplete platform verification.
- **Planned:** not yet implemented.

For current test scope and outstanding release requirements, consult the validation and verification documents in the repository.

Contributions, reproducible bug reports, and focused feature requests are welcome. Include your operating system, Node.js version, command used, relevant logs, and whether the issue can be reproduced with local-only configuration. Never include API keys, tokens, or private model credentials in an issue.

## License

HitBoy EvoAI uses the selected custom draft license **HBL-1.0-020**:

https://github.com/HitBoyXx23-dev/HBL-Licenses

Include the applicable license and notices before redistribution. Third-party dependencies, model weights, runtimes, and media assets retain their own licenses and terms.

---

<p align="center">
  <strong>HitBoy EvoAI</strong><br>
  Local-first AI. Automatic routing. Honest capabilities.
</p>
