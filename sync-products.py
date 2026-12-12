"""Scan 'Product images' and append any unlinked images to products.json."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
IMAGES_DIR = ROOT / "Product images"
PRODUCTS_FILE = ROOT / "products.json"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}


def title_from_filename(path: Path) -> str:
    return path.stem.replace("-", " ").replace("_", " ").strip().title() or "New Product"


def main() -> None:
    if not PRODUCTS_FILE.exists():
        raise FileNotFoundError(f"Missing {PRODUCTS_FILE}")

    data = json.loads(PRODUCTS_FILE.read_text(encoding="utf-8"))
    products = data.setdefault("products", [])
    existing_images = {
        str(item.get("image", "")).replace("\\", "/").lower()
        for item in products
    }

    if not IMAGES_DIR.exists():
        print(f"Image folder not found: {IMAGES_DIR}")
        return

    added = 0
    for img_path in sorted(IMAGES_DIR.iterdir()):
        if not img_path.is_file() or img_path.suffix.lower() not in IMAGE_EXTENSIONS:
            continue

        rel_path = f"Product images/{img_path.name}"
        if rel_path.lower() in existing_images:
            continue

        products.append(
            {
                "title": title_from_filename(img_path),
                "image": rel_path,
                "affiliateLink": "https://example.com/replace-with-affiliate-link",
                "category": "General",
                "price": "Check Price",
                "originalPrice": "",
                "discount": "",
                "badge": "",
                "description": "Add a short description for this product.",
            }
        )
        existing_images.add(rel_path.lower())
        added += 1
        print(f"Added: {rel_path}")

    if added > 0:
        PRODUCTS_FILE.write_text(
            json.dumps(data, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        print(f"Updated products.json with {added} new item(s).")
    else:
        print("All images in 'Product images' are already in products.json.")


if __name__ == "__main__":
    main()
