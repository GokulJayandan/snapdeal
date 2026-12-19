"""Check catalog references and bundled image assets."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
products = json.loads((ROOT / 'catalog.json').read_text(encoding='utf-8'))
routes = {row['path'] for row in json.loads((ROOT / 'routes.json').read_text(encoding='utf-8'))}

ids = [product['id'] for product in products]
assert len(ids) == len(set(ids)), 'duplicate product IDs'
assert len(products) == 1066, f'unexpected product count: {len(products)}'
for product in products:
    assert product['route'] in routes, f"unregistered product route: {product['route']}"
    assert product['categoryPath'] in routes, f"unregistered category path: {product['categoryPath']}"
    image_paths = [product['src'], *product.get('gallery', [])]
    for image in image_paths:
        path = image.removeprefix('/')
        assert (ROOT / path).is_file(), f"missing image for {product['id']}: {image}"
    assert len(product['prices']) >= 2 and product['prices'][0] >= product['prices'][1] > 0, (
        f"invalid current/original prices for product {product['id']}"
    )
    assert product['sizes'] and len(product['sizes']) == len(set(product['sizes'])), (
        f"invalid sizes for product {product['id']}"
    )

print(f'PASS {len(products)} unique products, routes, images, prices, and size lists')
