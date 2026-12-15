"""Regenerate the whole kit: bodies, hair, outfits, gear, enemies, presets, previews, validation.
Each step exports its assets immediately and updates models/manifest.json."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
STEPS = ["build_bodies.py", "build_hair.py", "build_outfits.py", "build_gear.py", "build_enemies.py",
         "build_presets.py", "render_previews.py", "validate_kit.py"]

if __name__ == "__main__":
    py = sys.executable
    for s in STEPS:
        print(f"=== {s}", flush=True)
        r = subprocess.run([py, os.path.join(HERE, s)], cwd=HERE)
        if r.returncode:
            sys.exit(f"{s} failed ({r.returncode})")
