from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':1024,'height':500})
    g.goto('file:///PATH-TO-THIS-FOLDER/feature.html'); g.wait_for_load_state('networkidle'); g.evaluate('document.fonts.ready'); g.screenshot(path='feature.png'); b.close()
Image.open('feature.png').convert('RGB').save('feature.png')
