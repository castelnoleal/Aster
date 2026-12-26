import sys,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--allow-file-access-from-files']); g=b.new_page(viewport={'width':1080,'height':1920})
    g.goto('file:///PATH-TO-THIS-FOLDER/shots.html'); g.wait_for_load_state('networkidle'); g.evaluate('document.fonts.ready')
    for e in g.query_selector_all('.s'):
        e.screenshot(path='shots/'+e.get_attribute('id')[1:]+'.png')
    print(g.evaluate("[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)")); b.close()
