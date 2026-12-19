"""Optional CPU-only Shap-E local sidecar, no network or pickle loaders."""
import hashlib
import json
import os
from pathlib import Path
import sys
import time

FILES = {
    'prior/config.json': (489, 'adc182bfcce5b1f1b311c06c5f8bbc6d4bbbdf29f474460cc7a25815c40ab13f'),
    'renderer/config.json': (496, '34a775996b2412e8703a4a9add265b2cd39b9e4c6b38db4442baaedb0319b220'),
    'scheduler/scheduler_config.json': (276, 'dfbcacfd3b975b08c85c433a17a3d59101733a09ef21deb0d4718d27d6a6564c'),
    'text_encoder/config.json': (626, '2aae30af8293e549e2b0f842c6f4bed27e370921d971882e90c0f1a32cef6e53'),
    'tokenizer/merges.txt': (524619, '9fd691f7c8039210e0fced15865466c65820d09b63988b0174bfe25de299051a'),
    'tokenizer/special_tokens_map.json': (472, 'c4864a9376a8401918425bed71fc14fc0e81f9b59ec45c1cf96cccb2df508eac'),
    'tokenizer/tokenizer_config.json': (737, '19d7b034cb0cc3ce9766c2231373ab8aa8991fc72e2c8f76558bfaae3de0d563'),
    'tokenizer/vocab.json': (1059962, 'e089ad92ba36837a0d31433e555c8f45fe601ab5c221d4f607ded32d9f7a4349'),
    "prior/diffusion_pytorch_model.fp16.safetensors": (631435880, "04ad95e7374796a817f5b5a32b885be457b013ffdadf5da2f99883886f417aac"),
    "renderer/diffusion_pytorch_model.fp16.safetensors": (452597858, "394d52e159447b2bfb944d3bfa4f438180b72ba40644dc4c730282e7a9b62c65"),
    "text_encoder/model.fp16.safetensors": (247324608, "fc42badf529dd83f2f7c3d20fe6bda1e22036162f37c4c668b9e130884e20561"),
}

def main():
    if len(sys.argv) != 3:
        raise ValueError("Expected the pinned model directory and a new output GLB path")
    root, output = map(Path, sys.argv[1:])
    prompt = sys.stdin.read(513).strip()
    if not 1 <= len(prompt) <= 240 or not prompt.isascii() or any(ord(c) < 32 for c in prompt):
        raise ValueError("Expected one printable text line of at most 240 characters")
    if not root.is_dir() or not output.is_absolute() or output.suffix.lower() != ".glb" or output.exists():
        raise ValueError("Invalid model directory or output path")
    for relative, (size, expected) in FILES.items():
        path = root / relative
        if not path.is_file() or path.stat().st_size != size:
            raise ValueError("Unexpected model asset size: " + relative)
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                raise ValueError("Unexpected model asset hash: " + relative)
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    import torch
    import numpy as np
    import trimesh
    from diffusers import HeunDiscreteScheduler, PriorTransformer, ShapEPipeline
    from diffusers.pipelines.shap_e.renderer import MeshDecoderOutput, ShapERenderer
    from skimage.measure import marching_cubes
    from transformers import CLIPTextModelWithProjection, CLIPTokenizer
    torch.set_num_threads(min(6, os.cpu_count() or 1))
    torch.set_num_interop_threads(1)
    device = torch.device("cpu")
    weights = dict(local_files_only=True, use_safetensors=True, variant="fp16", torch_dtype=torch.float32)
    start = time.monotonic()
    # The official renderer safetensors omit the built-in Marching Cubes
    # lookup buffers. Use the established level-set extractor instead of
    # reading the legacy pickle or inventing geometry.
    class SignedFieldMesh(torch.nn.Module):
        def forward(self, field, min_point, size):
            values = field.detach().float().cpu().numpy()
            if not np.isfinite(values).all() or not float(values.min()) < 0 < float(values.max()):
                raise ValueError("Shap-E did not predict a closed zero level set")
            vertices, faces, _, _ = marching_cubes(values, level=0.0, allow_degenerate=False)
            extent = size.detach().float().cpu().numpy()
            minimum = min_point.detach().float().cpu().numpy()
            coordinates = vertices / (np.asarray(values.shape) - 1) * extent + minimum
            return MeshDecoderOutput(verts=torch.tensor(coordinates, dtype=torch.float32),
                                     faces=torch.tensor(faces.copy(), dtype=torch.long), vertex_channels=None)

    renderer, loading = ShapERenderer.from_pretrained(root / "renderer", output_loading_info=True, **weights)
    missing_constant_buffers = {"mesh_decoder.cases", "mesh_decoder.masks"}
    if (set(loading["missing_keys"]) - missing_constant_buffers or loading["mismatched_keys"]
            or loading.get("error_msgs")):
        raise ValueError("Shap-E renderer checkpoint is missing learned fields")
    renderer.mesh_decoder = SignedFieldMesh()
    pipeline = ShapEPipeline(
        prior=PriorTransformer.from_pretrained(root / "prior", **weights),
        text_encoder=CLIPTextModelWithProjection.from_pretrained(root / "text_encoder", **weights),
        tokenizer=CLIPTokenizer.from_pretrained(root / "tokenizer", local_files_only=True),
        scheduler=HeunDiscreteScheduler.from_pretrained(root / "scheduler", local_files_only=True),
        shap_e_renderer=renderer,
    ).to(device)
    pipeline.set_progress_bar_config(disable=True)
    print("Shap-E verified weights loaded on CPU", flush=True)
    with torch.inference_mode():
        latents = pipeline(prompt, guidance_scale=15.0, num_inference_steps=8, output_type="latent",
                           generator=torch.Generator(device=device).manual_seed(42)).images
        print("Shap-E prior generated latent", flush=True)
        mesh = pipeline.shap_e_renderer.decode_to_mesh(latents[0:1], device, grid_size=64)
    vertices = mesh.verts.cpu().numpy()
    faces = mesh.faces.cpu().numpy()
    if len(vertices) < 32 or len(faces) < 32 or not np.isfinite(vertices).all() or min(np.ptp(vertices, axis=0)) <= 1e-4:
        raise ValueError("Generated asset has no valid volume-spanning surface")
    vertex_colors = None
    if all(k in mesh.vertex_channels for k in ("R", "G", "B")):
        vertex_colors = np.clip(np.stack([mesh.vertex_channels[k].cpu().numpy() for k in ("R","G","B")], axis=1), 0, 1)
        vertex_colors = (vertex_colors * 255).astype(np.uint8)
    scene = trimesh.Trimesh(vertices=vertices, faces=faces, vertex_colors=vertex_colors, process=False)
    binary = scene.export(file_type="glb")
    with output.open("xb") as handle:
        handle.write(binary)
    print(json.dumps({"vertices":len(vertices),"faces":len(faces),"extents":np.ptp(vertices,axis=0).tolist(),
                      "seconds":round(time.monotonic()-start,2)},separators=(",",":")), flush=True)
if __name__ == "__main__":
    main()
