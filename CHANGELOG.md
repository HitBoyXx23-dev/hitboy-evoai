# Changelog

## 1.0.0-rc.7

Performance and model-routing candidate.

- Added adaptive host-memory planning for inference context and batch size.
- Added allocation fallback across smaller context and batch combinations.
- Preserved memory-mapped GGUF loading and one-resident-model runtime behavior.
- Added tests for memory planning and allocation fallback candidate generation.
- Updated package, lockfile, runtime identity, and README version metadata.
- Enforced strict model-size tiers: 2/4/8 GiB hosts use sub-1B models; hosts above 8 GiB use 1B+ models.
- Added adaptive 1B+ GGUF discovery for higher-memory hosts and sub-1B catalog fallbacks for low-memory systems.
- Applied the same RAM-tier checks to manual installs, calibration, the secondary router, and imported GGUF selection.
- Removed automatic low-refusal model selection for ordinary greetings and requests.

This is a release candidate, not the stable 1.0.0 release. Run `npm ci` and `npm test` on each target platform and benchmark representative models before promoting it.
