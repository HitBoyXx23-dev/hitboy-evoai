# Changelog

## 1.0.0-rc.7

Performance and model-routing candidate.

- Added adaptive host-memory planning for inference context and batch size.
- Added allocation fallback across smaller context and batch combinations.
- Preserved memory-mapped GGUF loading and one-resident-model runtime behavior.
- Added tests for memory planning and allocation fallback candidate generation.
- Updated package, lockfile, runtime identity, and README version metadata.
- Retained the uncensored/abliterated model discovery work from rc.6 development.

This is a release candidate, not the stable 1.0.0 release. Run `npm ci` and `npm test` on each target platform and benchmark representative models before promoting it.
