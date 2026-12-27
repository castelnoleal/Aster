#!/usr/bin/env python3
"""Copy the device test's own captures into the Play listing pack.

Usage: build_store_screenshots.py <evidence folder>. Nothing is retouched.
"""
import json
import pathlib
import sys

from PIL import Image

SHOTS = [
    ('store-dark-offline-reply', 'offline-chat', 'Aster answering a message, with Vesper and the thinking depth choice below'),
    ('store-light-chat', 'vesper', 'The first page: Vesper, a scarlet fox, asking where to begin, above the message box'),
    ('store-light-project', 'project', 'A Garden plan project with a pinned note and two chats'),
    ('store-light-pals', 'familiars', 'The familiars page led by a large portrait of Vesper the fox'),
    ('store-dark-projects', 'all-chats', 'All chats grouped by project, in the dark theme'),
    ('store-light-drawer', 'menu', 'The Aster menu with Chat, Projects, Familiars, Connections, Settings and recent chats'),
    ('store-light-connections', 'connections', 'Connections: models kept on the phone, a ChatGPT plan and a Claude key'),
]

evidence = pathlib.Path(sys.argv[1])
assets = pathlib.Path(__file__).resolve().parents[1]
folder = assets / 'play' / 'phone-screenshots'
folder.mkdir(parents=True, exist_ok=True)
for old in folder.glob('*.png'):
    old.unlink()
build = json.loads((evidence / 'build-info.json').read_text())
manifest = [m for m in json.loads((assets / 'manifest.json').read_text()) if 'phone-screenshots' not in m['file']]
for number, (source, name, alt) in enumerate(SHOTS, 1):
    image = Image.open(evidence / f'{source}.png').convert('RGB')
    short, long = sorted(image.size)
    assert short >= 1080 and long <= 3840 and long <= 2.3 * short, (source, image.size)
    assert len(alt) <= 140, alt
    path = folder / f'{number:02d}-{name}.png'
    image.save(path)
    manifest.append({'file': str(path.relative_to(assets)), 'width': image.width, 'height': image.height, 'format': 'PNG',
                     'mode': 'RGB', 'bytes': path.stat().st_size, 'use': 'Play phone screenshot', 'alt': alt,
                     'capturedFrom': build['sourceCommit']})
(assets / 'manifest.json').write_text(json.dumps(manifest, indent=1) + '\n')
print(f'{len(SHOTS)} screenshots from {build["sourceCommit"][:8]}')
