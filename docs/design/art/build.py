"""Builds the self-contained mock-up page ../directions.html.

  python build.py import <sunset> <night> <avatar>   shrink new source images into this folder
  python build.py                                    rebuild the page from template.html

The artwork was generated with ChatGPT for this project (2026-12-16).
"""
import base64
import pathlib
import sys

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent


def cut_out(avatar):
    """Keep real transparency; if the source is on a pure green backdrop, key it out."""
    avatar = avatar.convert("RGBA")
    if avatar.getchannel("A").getextrema()[0] < 20:
        return avatar
    px = np.asarray(avatar, np.float32).copy()
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    spill = g - np.maximum(r, b)
    px[..., 3] = np.clip(1 - (spill - 20) / 160, 0, 1) * 255
    px[..., 1] = np.where(spill > 0, np.maximum(r, b), g)
    return Image.fromarray(px.astype(np.uint8), "RGBA")


def import_images(sunset, night, avatar):
    for source, name in ((sunset, "sunset.jpg"), (night, "night.jpg")):
        img = Image.open(source).convert("RGB")
        img.thumbnail((1600, 1600), Image.LANCZOS)
        img.save(HERE / name, quality=82)
    figure = cut_out(Image.open(avatar))
    figure = figure.crop(figure.getbbox())
    figure.thumbnail((600, 760), Image.LANCZOS)
    figure.save(HERE / "avatar.png", optimize=True)


def build():
    page = (HERE / "template.html").read_text(encoding="utf-8")
    for name, kind in (("sunset.jpg", "jpeg"), ("night.jpg", "jpeg"), ("avatar.png", "png")):
        uri = f"data:image/{kind};base64," + base64.b64encode((HERE / name).read_bytes()).decode()
        page = page.replace("{{" + name + "}}", uri)
    assert "{{" not in page, "an image placeholder was not filled"
    out = HERE.parent / "directions.html"
    out.write_text(page, encoding="utf-8")
    print("built", out.name, round(out.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    if sys.argv[1:2] == ["import"]:
        import_images(*sys.argv[2:5])
    build()
