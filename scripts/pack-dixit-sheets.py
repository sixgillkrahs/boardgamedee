#!/usr/bin/env python3
"""
Pack raw Dixit card images from images/dixit/ into 7 optimized WebP sprite sheets
for BoardGameDee (4 columns x 3 rows = 12 cards per sheet, 84 cards total).

Usage:
  python scripts/pack-dixit-sheets.py
  python scripts/pack-dixit-sheets.py --input images/dixit --output public/sprites/dixit

Input conventions (in images/dixit/):
  - Place up to 84 card images (.jpg, .jpeg, .png, .webp), sorted naturally by filename
    (e.g. 01.jpg .. 84.jpg, or card_01.png .. card_84.png).
  - Optional card back image named back.png / back.jpg / back.webp -> exported to back.webp.
  - Each card is center-cropped to 2:3 portrait aspect ratio and resized to 360x540
    so each 4x3 sheet is 1440x1620 (well under mobile 2048x2048 GPU texture limit).
"""

import argparse
import re
from pathlib import Path
from PIL import Image, ImageOps

COLS = 4
ROWS = 3
CARDS_PER_SHEET = COLS * ROWS
SHEET_COUNT = 7
TOTAL_CARDS = CARDS_PER_SHEET * SHEET_COUNT
CARD_W = 360
CARD_H = 540
SUPPORTED_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def natural_key(path: Path):
    return [
        int(tok) if tok.isdigit() else tok.lower()
        for tok in re.split(r"(\d+)", path.stem)
    ]


def fit_card(img: Image.Image) -> Image.Image:
    rgb = ImageOps.exif_transpose(img).convert("RGB")
    return ImageOps.fit(
        rgb,
        (CARD_W, CARD_H),
        method=Image.Resampling.LANCZOS,
        centering=(0.5, 0.5),
    )


def main():
    parser = argparse.ArgumentParser(
        description="Pack raw Dixit card images into 7 WebP sprite sheets (4x3 = 12 cards/sheet)."
    )
    parser.add_argument("--input", default="images/dixit", help="Input folder containing raw card images")
    parser.add_argument("--output", default="public/sprites/dixit", help="Output folder for WebP sprite sheets")
    parser.add_argument("--quality", type=int, default=86, help="WebP quality (default: 86)")
    args = parser.parse_args()

    in_dir = Path(args.input)
    out_dir = Path(args.output)
    if not in_dir.exists():
        raise SystemExit(f"Input folder does not exist: {in_dir}")

    all_files = sorted(
        [
            p
            for p in in_dir.iterdir()
            if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS
        ],
        key=natural_key,
    )

    back_file = None
    card_files = []
    for p in all_files:
        if p.stem.lower() in {"back", "card_back", "card-back"}:
            back_file = p
        else:
            card_files.append(p)

    if not card_files and not back_file:
        raise SystemExit(f"No supported images found in {in_dir}")

    out_dir.mkdir(parents=True, exist_ok=True)

    if back_file:
        with Image.open(back_file) as im:
            back_out = out_dir / "back.webp"
            fit_card(im).save(back_out, format="WEBP", quality=args.quality, method=6)
            print(f"Saved card back: {back_out}")

    selected = card_files[:TOTAL_CARDS]
    print(f"Found {len(card_files)} card image(s); packing {len(selected)} card(s) into up to {SHEET_COUNT} sheets...")

    for sheet_idx in range(SHEET_COUNT):
        chunk = selected[sheet_idx * CARDS_PER_SHEET : (sheet_idx + 1) * CARDS_PER_SHEET]
        if not chunk:
            break
        sheet = Image.new("RGB", (COLS * CARD_W, ROWS * CARD_H), (18, 22, 46))
        for slot_idx, card_path in enumerate(chunk):
            col = slot_idx % COLS
            row = slot_idx // COLS
            with Image.open(card_path) as im:
                fitted = fit_card(im)
                sheet.paste(fitted, (col * CARD_W, row * CARD_H))

        sheet_out = out_dir / f"sheet-{sheet_idx + 1}.webp"
        sheet.save(sheet_out, format="WEBP", quality=args.quality, method=6)
        size_kb = sheet_out.stat().st_size / 1024
        print(f"Saved {sheet_out} ({len(chunk)} cards, {size_kb:.1f} KB)")

    print("Done! Restart or refresh the browser to see the packed Dixit sprite sheets.")


if __name__ == "__main__":
    main()
