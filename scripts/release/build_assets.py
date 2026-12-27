#!/usr/bin/env python3
"""Render the listing, launcher, splash and familiar exports from their sources.

Needs Python with Playwright (Chromium) and Pillow. Run from the repo root:
  python3 scripts/release/build_assets.py [--frames]
--frames also rebuilds the in-app portrait frames in src/assets/familiars.
"""
import asyncio
import base64
import io
import json
import pathlib
import sys

from PIL import Image
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
PACK = ROOT / 'release/assets'
SOURCE = PACK / 'source'
NAMES = ['vesper', 'cinder', 'orison', 'mirren', 'lyra', 'argus']
FORMS = {'light': 'pic', 'moderate': 'moderate', 'full': 'full'}
# lids (0 open, 1 shut), gaze (-1 left, 1 right), smile
FRAMES = {
    'idle': (0, 0, 0.08), 'half': (0.55, 0, 0.08), 'closed': (1, 0, 0.08), 'left': (0, -0.9, 0.08),
    'right': (0, 0.9, 0.08), 'smile': (0.12, 0, 1), 'concerned': (0, 0, -0.65),
}
RENDER = '''async ([url, name, index, lids, gaze, smile]) => {
  const image = new Image(); image.src = url; await image.decode();
  const surface = document.createElement('canvas'); surface.width = surface.height = 300;
  const context = surface.getContext('2d', {willReadFrequently: true});
  context.drawImage(image, 0, 0, 300, 300);
  const rig = portraitRigs[name][index], original = context.getImageData(0, 0, 300, 300).data;
  for (const eye of rig.eyes) portraitEye(context, original, eye)(lids, gaze);
  portraitMouth(context, original, rig.mouth || rig.snout, !rig.mouth)(smile);
  return surface.toDataURL('image/webp', 0.88);
}'''
# one natural loop: rest, blink, glance, smile
LOOP = [('idle', 1400), ('half', 60), ('closed', 90), ('half', 70), ('idle', 900), ('right', 800), ('idle', 700), ('smile', 1300)]


async def main():
    manifest = []

    def record(path, note):
        with Image.open(path) as image:
            manifest.append({'file': str(path.relative_to(PACK)), 'width': image.width, 'height': image.height,
                             'format': image.format, 'mode': image.mode, 'bytes': path.stat().st_size, 'use': note})

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()

        async def draw(markup_or_path, width, height, target, alpha=True, dark=False, note=''):
            page = await browser.new_page(viewport={'width': width, 'height': height})
            if isinstance(markup_or_path, pathlib.Path):
                await page.goto(markup_or_path.as_uri())
                if dark:
                    await page.evaluate("document.body.className = 'dark'")
            else:
                await page.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{width}px;height:{height}px}}</style>{markup_or_path}')
            await page.evaluate('document.fonts.ready')
            shot = Image.open(io.BytesIO(await page.screenshot(omit_background=True)))
            shot.convert('RGBA' if alpha else 'RGB').save(target)
            await page.close()
            record(target, note)

        for size, name in ((512, 'play/icon-512.png'),):
            await draw((SOURCE / 'icon.svg').read_text(), size, size, PACK / name, note='Play Store icon. Upload square; Play rounds it.')
        await draw(SOURCE / 'feature-graphic.html', 1024, 500, PACK / 'play/feature-graphic-1024x500.png', alpha=False, note='Play feature graphic')
        for file, label in (('foreground-light', 'Adaptive foreground'), ('foreground-dark', 'Dark foreground'), ('monochrome', 'Themed-icon layer')):
            await draw((ROOT / f'scripts/app-icon/{file}.svg').read_text(), 432, 432, PACK / f'launcher/{file}-432.png', note=f'{label}, 108dp at xxxhdpi')
            (PACK / f'launcher/{file}.svg').write_text((ROOT / f'scripts/app-icon/{file}.svg').read_text())
        Image.new('RGB', (432, 432), '#181516').save(PACK / 'launcher/background-432.png')
        record(PACK / 'launcher/background-432.png', 'Adaptive background, 108dp at xxxhdpi')
        await draw(SOURCE / 'splash.html', 1440, 3200, PACK / 'splash/splash-light-1440x3200.png', alpha=False, note='Splash art, light')
        await draw(SOURCE / 'splash.html', 1440, 3200, PACK / 'splash/splash-dark-1440x3200.png', alpha=False, dark=True, note='Splash art, dark')

        page = await browser.new_page()
        await page.goto((SOURCE / 'icon.svg').parent.joinpath('splash.html').as_uri())
        await page.add_script_tag(content='function portraitSurface(){}' + (SOURCE / 'portrait-rig.js').read_text() + ';window.portraitRigs=portraitRigs')
        for name in NAMES:
            for index, (form, file) in enumerate(FORMS.items()):
                art = SOURCE / f'portraits/{name}-{file}.webp'
                url = 'data:image/webp;base64,' + base64.b64encode(art.read_bytes()).decode()
                frames = {}
                for frame, values in FRAMES.items():
                    data = base64.b64decode((await page.evaluate(RENDER, [url, name, index, *values])).split(',')[1])
                    frames[frame] = Image.open(io.BytesIO(data)).convert('RGB')
                    if '--frames' in sys.argv:
                        (ROOT / f'src/assets/familiars/{name}_{form}_{frame}.webp').write_bytes(data)
                still = PACK / f'familiars/{name}-{form}.png'
                Image.open(art).convert('RGB').save(still)
                record(still, f'{name.title()}, {form} form portrait')
                loop = PACK / f'familiars/{name}-{form}-loop.webp'
                pictures = [frames[key] for key, _ in LOOP]
                pictures[0].save(loop, save_all=True, append_images=pictures[1:], duration=[ms for _, ms in LOOP], loop=0, quality=86)
                record(loop, f'{name.title()}, {form} form animation loop')
        await browser.close()
    (PACK / 'manifest.json').write_text(json.dumps(manifest, indent=1) + '\n')
    print(len(manifest), 'exports')


asyncio.run(main())
