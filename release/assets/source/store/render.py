import sys,subprocess,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':1920,'height':1080})
    g.goto('file:///PATH-TO-THIS-FOLDER/film.html'); g.wait_for_load_state('networkidle'); g.evaluate('Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode())])')
    for s in map(int,sys.argv[1:]):
        o=f'seg{s}.mp4'
        if os.path.exists(o): continue
        ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-crf','17','-preset','veryfast','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',f'tmp{s}.mp4'],stdin=subprocess.PIPE)
        for i in range(144):
            g.evaluate(f'seek({s*4.8+i/30})'); ff.stdin.write(g.screenshot(type='jpeg',quality=92))
        ff.stdin.close()
        if ff.wait()==0: os.rename(f'tmp{s}.mp4',o); print(o,flush=True)
    b.close()
