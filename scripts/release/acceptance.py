#!/usr/bin/env python3
"""Drive the release build on a rooted Android 16 emulator and record evidence.

Usage: acceptance.py --apks NEW.apks --bundletool JAR --old OLD.apk --model M.gguf --out DIR

Phases: in-place update with chats and settings kept, offline
inference in airplane mode, permission and voice controls, clean install.
The previous build and the new one are both signed with the public test key.
"""
import argparse
import json
import pathlib
import re
import sqlite3
import subprocess
import time
import traceback
import xml.etree.ElementTree as ET

PKG = 'com.aster.ai'
DATA = f'/data/data/{PKG}'
SESSION, MESSAGE = 'asterkeepsess001', 'asterkeepmsg0001'
TITLE = 'Upgrade keeps this chat'
MODEL_NAME = 'SmolLM2 135M Instruct'
RESULTS = {}
OUT = pathlib.Path('.')
EXPECTED = ''


def adb(*args, check=True, timeout=300):
    done = subprocess.run(['adb', *args], capture_output=True, text=True, timeout=timeout)
    if check and done.returncode:
        raise RuntimeError(f'adb {args}: {done.stdout[-600:]} {done.stderr[-600:]}')
    return done.stdout


def become_root(attempts=5):
    """The emulator can drop its first adb connection just after booting."""
    for attempt in range(attempts):
        adb('wait-for-device')
        adb('root', check=False)
        time.sleep(3)
        adb('wait-for-device')
        if adb('shell', 'id', '-u', check=False).strip() == '0':
            return
        time.sleep(5 * (attempt + 1))
    raise RuntimeError('the emulator never granted root')


def shell(command, check=True):
    return adb('shell', command, check=check)


def shot(name):
    with open(OUT / f'{name}.png', 'wb') as handle:
        subprocess.run(['adb', 'exec-out', 'screencap', '-p'], stdout=handle, check=False)


def tree():
    for _ in range(5):
        shell('uiautomator dump /sdcard/ui.xml', check=False)
        raw = adb('exec-out', 'cat', '/sdcard/ui.xml', check=False)
        try:
            return list(ET.fromstring(raw[raw.index('<?xml'):]).iter('node'))
        except (ValueError, ET.ParseError):
            time.sleep(2)
    return []


def find(test_id=None, text=None):
    for node in tree():
        ident = node.get('resource-id', '')
        label = f"{node.get('text', '')} {node.get('content-desc', '')}"
        if test_id and ident.split('/')[-1] == test_id:
            return node
        if text and re.search(text, label, re.I):
            return node
    return None


def wait(seconds=60, **want):
    end = time.time() + seconds
    while time.time() < end:
        node = find(**want)
        if node is not None:
            return node
        time.sleep(2)
    raise RuntimeError(f'never appeared: {want}')


def tap(node):
    left, top, right, bottom = map(int, re.findall(r'\d+', node.get('bounds')))
    shell(f'input tap {(left + right) // 2} {(top + bottom) // 2}')
    time.sleep(2)


def screen_text():
    return ' | '.join(
        t for n in tree() for t in (n.get('text'), n.get('content-desc')) if t
    )


def engine_name():
    """The model named in the header, which appears once it is loaded."""
    node = find(test_id='header-engine')
    return '' if node is None else node.get('content-desc', '')


def launch(settle=15):
    shell(f'monkey -p {PKG} -c android.intent.category.LAUNCHER 1')
    time.sleep(settle)
    if not adb('shell', 'pidof', PKG, check=False).strip():
        raise RuntimeError('process is not running after launch')


def assert_no_crash():
    crash = adb('logcat', '-b', 'crash', '-d', check=False)
    if PKG in crash and re.search('FATAL EXCEPTION|Fatal signal', crash):
        raise RuntimeError('crash recorded:\n' + crash[-3000:])


def database(kind):
    names = {'chats': 'pocketpalai.db', 'settings': 'RKStorage'}
    paths = shell(f"find {DATA} -name '{names[kind]}'").split()
    if not paths:
        raise RuntimeError(f'{kind} database not found: ' + shell(f'find {DATA} -name "*.db*"', check=False))
    return paths[0]


def pull_db(kind):
    remote = database(kind)
    local = OUT / f'{kind}.sqlite'
    for suffix in ('', '-wal', '-shm'):
        pathlib.Path(f'{local}{suffix}').unlink(missing_ok=True)
        adb('pull', remote + suffix, f'{local}{suffix}', check=False)
    return remote, local


def push_db(remote, local):
    owner = shell(f'stat -c %u:%g {DATA}').strip()
    adb('push', str(local), '/data/local/tmp/seed.db')
    shell(f'rm -f {remote}-wal {remote}-shm {remote}-journal; cp /data/local/tmp/seed.db {remote}; '
          f'chown {owner} {remote}; restorecon {remote}')


def insert_row(db, table, values):
    columns = [c[1] for c in db.execute(f'PRAGMA table_info({table})')]
    row = {c: values.get(c) for c in columns}
    row.update({'_status': 'created', '_changed': ''})
    db.execute(f"INSERT INTO {table} ({','.join(map(chr(34).__add__, (c + chr(34) for c in row)))}) "
               f"VALUES ({','.join('?' * len(row))})", list(row.values()))


def edit_settings(change):
    remote, local = pull_db('settings')
    db = sqlite3.connect(local)
    rows = dict(db.execute('SELECT key, value FROM catalystLocalStorage'))
    for key, update in change.items():
        value = json.loads(rows.get(key) or '{}')
        update(value)
        db.execute('INSERT OR REPLACE INTO catalystLocalStorage (key, value) VALUES (?, ?)', (key, json.dumps(value)))
    db.commit()
    db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
    db.execute('PRAGMA journal_mode=DELETE')
    db.close()
    push_db(remote, local)


class Skipped(Exception):
    pass


def installed():
    line = adb('shell', 'dumpsys', 'package', PKG, check=False)
    return (re.findall(r'versionCode=(\d+)', line) or ['none'])[0]


def phase(name):
    def wrap(function):
        def run(*args):
            print(f'== {name}', flush=True)
            adb('logcat', '-c', check=False)
            try:
                detail = function(*args)
                # A failed install can leave the previous build in place. Its
                # results must never be recorded as this release's.
                if installed() != EXPECTED:
                    raise RuntimeError(f'tested version code {installed()}, not {EXPECTED}')
                RESULTS[name] = {'result': 'PASS', 'versionCode': EXPECTED, 'detail': detail}
            except Skipped as reason:
                RESULTS[name] = {'result': 'SKIPPED', 'detail': f'{reason}'}
            except Exception as error:  # evidence first: record and continue
                RESULTS[name] = {'result': 'FAIL', 'detail': f'{error}'}
                traceback.print_exc()
            slug = re.sub(r'\W+', '-', name.lower())
            shot(slug)
            (OUT / f'{slug}.log').write_text(adb('logcat', '-d', '-v', 'time', check=False)[-400000:])
            (OUT / f'{slug}.txt').write_text(screen_text())
            print(json.dumps(RESULTS[name]), flush=True)
            (OUT / 'results.json').write_text(json.dumps(RESULTS, indent=2))
        return run
    return wrap


def install_new(args):
    done = subprocess.run(['java', '-jar', args.bundletool, 'install-apks', f'--apks={args.apks}'],
                          capture_output=True, text=True)
    if done.returncode:
        raise RuntimeError(done.stdout[-1500:] + done.stderr[-1500:])
    # The phone's own notification question would cover the screens under test.
    shell(f'pm grant {PKG} android.permission.POST_NOTIFICATIONS', check=False)


DEMO = 'am broadcast -a com.android.systemui.demo -e command '


def clean_status_bar(*network):
    """Android's demo mode: a fixed clock and no notification icons."""
    shell('settings put global sysui_demo_allowed 1')
    for command in ('enter', 'clock -e hhmm 0900', 'battery -e level 100 -e plugged false',
                    'notifications -e visible false', *network):
        shell(DEMO + command, check=False)
    time.sleep(1)


def seed_ui(value):
    value['hasCompletedOnboarding'] = True
    value['colorScheme'] = 'dark'


def read_story():
    """Someone updating meets the new introduction once, over their open chat."""
    wait(test_id='onboarding-screen-1', seconds=40)
    time.sleep(2)
    shot('story-1')
    tap(wait(test_id='onboarding-primary'))
    field = wait(test_id='onboarding-name')
    tap(field)
    shell("input text 'Noel'")
    time.sleep(2)
    shot('story-2-typing')
    assert find(test_id='onboarding-primary') is not None, 'the keyboard hides the way on'
    shell('input keyevent KEYCODE_ESCAPE', check=False)
    for page in (2, 3, 4):
        wait(test_id=f'onboarding-screen-{page}')
        time.sleep(1)
        shot(f'story-{page}')
        tap(wait(test_id='onboarding-primary'))
    wait(test_id='menu-button')


@phase('Upgrade keeps chats and settings')
def upgrade(args):
    if not pathlib.Path(args.old).exists():
        install_new(args)
        launch(25)
        shell(f'am force-stop {PKG}')
        edit_settings({'UIStore': lambda v: (seed_ui(v), v.update(storySeen=1))})
        raise Skipped('no previous build was available')
    adb('install', '-r', args.old)
    if not shell(f'pm path {PKG}', check=False).strip():
        # Older builds had another package name, so Android cannot update them.
        # Check an in-place update of this build instead.
        old = re.findall(r'package:(\S*asterai\S*)', shell('pm list packages'))
        for name in old:
            adb('uninstall', name)
        install_new(args)
    before = shell(f'dumpsys package {PKG} | grep -m1 versionCode').strip()
    launch(25)
    shell(f'am force-stop {PKG}')
    remote, local = pull_db('chats')
    db = sqlite3.connect(local)
    old_schema = db.execute('PRAGMA user_version').fetchone()[0]
    now = int(time.time() * 1000)

    def insert(table, values):
        insert_row(db, table, values)

    insert('chat_sessions', {'id': SESSION, 'title': TITLE, 'date': time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime()),
                             'pinned': 1, 'settings_source': 'pal', 'created_at': now, 'updated_at': now})
    insert('completion_settings', {'id': 'asterkeepset0001', 'session_id': SESSION,
                                   'settings': json.dumps({'version': 3, 'temperature': 0.42}), 'created_at': now, 'updated_at': now})
    insert('messages', {'id': MESSAGE, 'session_id': SESSION, 'author': 'y9d7f8pgn', 'text': 'Written before the upgrade',
                        'type': 'text', 'created_at': now, 'metadata': '{"copyable":true}', 'position': 1})
    db.commit()
    db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
    db.execute('PRAGMA journal_mode=DELETE')
    db.close()
    push_db(remote, local)
    edit_settings({'UIStore': seed_ui})
    launch(20)
    shot('previous-build')
    shell(f'am force-stop {PKG}')

    install_new(args)
    after = shell(f'dumpsys package {PKG} | grep -m1 versionCode').strip()
    launch(25)
    assert_no_crash()
    read_story()
    shell(f'am force-stop {PKG}')
    launch(20)
    assert find(test_id='onboarding-screen-1') is None, 'the story came back uninvited'
    shot('chat-dark')
    tap(wait(test_id='menu-button'))
    wait(text=re.escape(TITLE))
    shot('drawer-dark')
    tap(find(text=re.escape(TITLE)))
    time.sleep(4)
    wait(text='Written before the upgrade')
    shot('kept-chat')
    shell(f'am force-stop {PKG}')
    _, local = pull_db('chats')
    db = sqlite3.connect(local)
    schema = db.execute('PRAGMA user_version').fetchone()[0]
    title, pinned = db.execute('SELECT title, pinned FROM chat_sessions WHERE id=?', (SESSION,)).fetchone()
    kept = db.execute('SELECT settings FROM completion_settings WHERE session_id=?', (SESSION,)).fetchone()[0]
    db.close()
    _, local = pull_db('settings')
    db = sqlite3.connect(local)
    ui = json.loads(db.execute("SELECT value FROM catalystLocalStorage WHERE key='UIStore'").fetchone()[0])
    db.close()
    assert title == TITLE and pinned, 'chat row changed'
    assert '0.42' in kept, 'generation settings changed'
    assert ui['colorScheme'] == 'dark' and ui['hasCompletedOnboarding'], 'app settings changed'
    assert ui['masterName'] == 'Noel', 'the name was not kept'
    return {'before': before, 'after': after, 'database_schema': [old_schema, schema]}


@phase('Offline chat in airplane mode')
def offline(args):
    model = pathlib.Path(args.model)
    shell(f'am force-stop {PKG}')
    folder = f'{DATA}/files/models/local'
    owner = shell(f'stat -c %u:%g {DATA}').strip()
    adb('push', str(model), '/data/local/tmp/model.gguf', timeout=900)
    shell(f'mkdir -p {folder} && cp /data/local/tmp/model.gguf {folder}/{model.name} && '
          f'chown -R {owner} {DATA}/files/models && restorecon -R {DATA}/files/models')
    entry = {'id': 'acceptance-model', 'author': '', 'name': MODEL_NAME, 'size': model.stat().st_size, 'params': 0,
             'isDownloaded': True, 'downloadUrl': '', 'hfUrl': '', 'progress': 0, 'filename': model.name,
             'fullPath': f'{folder}/{model.name}', 'isLocal': True, 'origin': 'local',
             'defaultChatTemplate': {'addBosToken': False, 'addEosToken': False, 'bosToken': '', 'eosToken': '',
                                     'chatTemplate': '', 'addGenerationPrompt': True, 'systemPrompt': '', 'name': 'custom'},
             'stopWords': ['<|im_end|>'], 'defaultStopWords': ['<|im_end|>'],
             'defaultCompletionSettings': {'n_predict': 48}, 'completionSettings': {'n_predict': 48}}
    entry['chatTemplate'] = dict(entry['defaultChatTemplate'])

    def add(value):
        value['models'] = [m for m in value.get('models', []) if m['id'] != entry['id']] + [entry]

    # Dictation starts switched off on low-tier devices such as this emulator;
    # this is the same switch a user turns on in Settings.
    edit_settings({'ModelStore': add, 'ASRStore': lambda v: v.update(userASROverride=True)})
    shell('cmd connectivity airplane-mode enable')
    time.sleep(5)
    reachable = subprocess.run(['adb', 'shell', 'ping -c1 -W3 8.8.8.8'], capture_output=True).returncode == 0
    assert not reachable, 'emulator still has a network'
    launch(20)
    if find(test_id='pal-selector') is None:
        raise RuntimeError('chat screen not shown: ' + screen_text()[:600])
    tap(find(test_id='pal-selector'))
    time.sleep(3)
    shot('familiar-picker')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(2)
    if find(test_id='model-selector') is None:
        launch(10)
    tap(wait(test_id='model-selector'))
    time.sleep(3)
    shot('model-picker')
    tap(wait(text=MODEL_NAME))
    end = time.time() + 240
    while time.time() < end:
        for label in ('Continue', 'Load anyway', 'Load Anyway', 'Proceed'):
            button = find(text=f'^\\s*{label}')
            if button is not None:
                tap(button)
        field = find(test_id='chat-input')
        if field is not None and MODEL_NAME in engine_name():
            break
        time.sleep(4)
    time.sleep(8)
    shot('model-loaded')
    field = wait(test_id='chat-input')
    tap(field)
    shell("input text 'Say%shello%sin%sone%sshort%ssentence'")
    time.sleep(2)
    started = time.time()
    tap(wait(test_id='send-button'))
    reply = None
    while time.time() - started < 240:
        time.sleep(6)
        shell(f'cp {database("chats")} /dev/null')
        _, local = pull_db('chats')
        db = sqlite3.connect(local)
        rows = db.execute("SELECT text, metadata, type FROM messages WHERE session_id != ? ORDER BY created_at", (SESSION,)).fetchall()
        db.close()
        turns = [r for r in rows if r[2] == 'assistant_turn']
        if turns and '"timings"' in turns[-1][1] and find(test_id='send-button') is not None:
            reply = turns[-1]
            break
    assert_no_crash()
    if reply is None:
        raise RuntimeError('no completed reply: ' + screen_text()[:800])
    content = re.findall(r'"content":"((?:[^"\\]|\\.)*)"', reply[1])
    assert ''.join(content).strip() or reply[0], 'reply was empty'
    shot('offline-reply')
    clean_status_bar('network -e airplane show', 'network -e wifi hide', 'network -e mobile hide')
    shot('store-dark-offline-reply')
    shell(DEMO + 'exit', check=False)
    return {'model': model.name, 'reply': (''.join(content) or reply[0])[:400], 'seconds': round(time.time() - started)}


@phase('Voice controls')
def voice(_args):
    if find(test_id='chat-input') is None:
        launch(20)
    mic = find(test_id='mic-button') or find(test_id='mic-button-setup')
    opened = {}
    if mic is not None:
        tap(mic)
        time.sleep(3)
        opened['dictation'] = screen_text()[:300]
        shot('voice-dictation')
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK', check=False)
        time.sleep(3)
        assert find(test_id='chat-input') is not None, 'back left the app instead of closing the voice sheet'
    speech = [n for n in tree() if n.get('content-desc') == 'TTS settings']
    assert speech, 'no read-aloud control'
    tap(speech[-1])
    time.sleep(4)
    opened['read aloud'] = screen_text()[:300]
    shot('voice-read-aloud')
    assert_no_crash()
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK', check=False)
    return {'opened': opened, 'dictation_offered_on_this_device': mic is not None,
            'not_covered': 'recording and hearing speech need a physical device'}


@phase('Handoff question')
def handoff(_args):
    if find(test_id='chat-input') is None:
        launch(20)
    tap(wait(test_id='chat-input'))
    shell("input text 'Debug%sthis%spython%scode'")
    time.sleep(2)
    tap(wait(test_id='send-button'))
    accept = wait(test_id='handoff-accept', seconds=30)
    time.sleep(2)
    shot('handoff-question')
    keyboard = 'mInputShown=true' in shell('dumpsys input_method', check=False)
    assert not keyboard, 'the keyboard covers the answers'
    tap(accept)
    name = wait(test_id='active-pal-name', seconds=30)
    label = f"{name.get('text')} {name.get('content-desc')} {screen_text()}"
    assert find(test_id='handoff-dialog') is None and 'Cinder' in label, 'Cinder did not take over: ' + label[:400]
    assert_no_crash()
    return {'keyboard_open': keyboard, 'now_leading': 'Cinder'}


def open_page(page, picture=None):
    tap(wait(test_id='menu-button', seconds=20))
    time.sleep(1)
    if picture:
        shot(picture)
    tap(wait(test_id=f'drawer-item-{page}', seconds=20))
    time.sleep(4)


def scroll_to(test_id, swipes=14):
    """Brings a control into the middle of the screen, away from the edges."""
    height = int(re.findall(r'(\d+)x(\d+)', shell('wm size'))[-1][1])
    # A page opens where it was left, so begin from its top.
    for _ in range(6):
        shell(f'input swipe 540 {int(height * 0.3)} 540 {int(height * 0.85)} 120')
    time.sleep(1)
    for _ in range(swipes):
        node = find(test_id=test_id)
        if node is not None:
            top, bottom = (int(n) for n in re.findall(r'\d+', node.get('bounds'))[1::2])
            if bottom > top and top < height * 0.8:
                return node
        shell(f'input swipe 540 {int(height * 0.72)} 540 {int(height * 0.42)} 350')
        time.sleep(1)
    raise RuntimeError(f'could not scroll to {test_id}: ' + screen_text()[:400])


def check_words(page):
    words = screen_text()
    assert not re.search(r'\bPals?\b|PocketPal|castelnoleal|Star on GitHub', words), f'old wording on {page}: {words[:400]}'
    return words


@phase('Reads a document')
def documents(args):
    """Picks a real PDF through Android's own file picker and asks about it."""
    pdf = OUT / 'garden-notes.pdf'
    pdf.write_bytes(make_pdf(['The greenhouse key hangs behind the blue door.', 'Water the figs on Tuesday.']))
    adb('push', str(pdf), '/sdcard/Download/garden-notes.pdf')
    shell('content call --uri content://media --method scan_volume --arg external_primary', check=False)
    if find(test_id='chat-input') is None:
        launch(20)
    if find(test_id='attach-button') is None:
        raise RuntimeError('no attach button: ' + screen_text()[:400])
    tap(find(test_id='attach-button'))
    time.sleep(1)
    shot('attach-menu')
    tap(wait(test_id='attach-file') if find(test_id='attach-file') is not None else wait(text='File or document'))
    time.sleep(4)
    shot('file-picker')
    choice = find(text='garden-notes')
    if choice is None:
        for label in ('Show roots', 'Downloads'):
            node = find(text=f'^\\s*{label}')
            if node is not None:
                tap(node)
        choice = wait(text='garden-notes', seconds=30)
    tap(choice)
    if find(test_id='file-ready') is None and find(test_id='file-reading') is None:
        for label in ('Select', 'Open', 'Done'):
            node = find(text=f'^\\s*{label}\\s*$')
            if node is not None:
                tap(node)
                break
    wait(test_id='file-ready', seconds=60)
    time.sleep(1)
    shot('file-attached')
    words = screen_text()
    assert 'PDF' in words, words[:400]
    tap(wait(test_id='chat-input'))
    shell("input text 'Where%sis%sthe%skey'")
    time.sleep(1)
    tap(wait(test_id='send-button'))
    wait(test_id='sent-files', seconds=60)
    end = time.time() + 240
    kept = None
    while time.time() < end:
        time.sleep(5)
        _, local = pull_db('chats')
        db = sqlite3.connect(local)
        rows = db.execute("SELECT text, metadata FROM messages WHERE text LIKE 'Where is the key%'").fetchall()
        done = db.execute("SELECT count(*) FROM messages WHERE type='assistant_turn' AND metadata LIKE '%timings%'").fetchone()[0]
        db.close()
        if rows and done >= 2:
            kept = json.loads(rows[-1][1])['files'][0]
            break
    assert_no_crash()
    shot('file-answer')
    assert kept, 'no reply to the file: ' + screen_text()[:400]
    assert 'greenhouse key hangs behind the blue door' in kept['text'], kept['text'][:300]
    return {'kind': kept['kind'], 'pages': kept.get('pages'), 'text': kept['text'][:120]}


def make_pdf(lines):
    """A one-page PDF with plain text, written by hand."""
    text = 'BT /F1 14 Tf 72 720 Td ' + ' '.join(f'({line}) Tj 0 -24 Td' for line in lines) + ' ET'
    objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
               '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R '
               '/Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>',
               f'<< /Length {len(text)} >>\nstream\n{text}\nendstream']
    out, places = b'%PDF-1.4\n', []
    for number, body in enumerate(objects, 1):
        places.append(len(out))
        out += f'{number} 0 obj\n{body}\nendobj\n'.encode()
    start = len(out)
    out += f'xref\n0 {len(objects) + 1}\n0000000000 65535 f \n'.encode()
    out += b''.join(f'{place:010d} 00000 n \n'.encode() for place in places)
    return out + f'trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n'.encode()


def notice_channels():
    """Channels of the notices Aster is showing right now."""
    raw = shell('dumpsys notification --noredact', check=False)
    shown = raw[:raw.find('mArchive')] if 'mArchive' in raw else raw
    return sorted(set(re.findall(rf'NotificationRecord\([^\n]*pkg={re.escape(PKG)}[^\n]*channel=(\w+)', shown)))


@phase('Notices')
def notices(_args):
    """Leaves while a reply is being written, then lets an evening pass."""
    shell(f'am force-stop {PKG}')
    edit_settings({'UIStore': lambda v: v.update(noticeEvening=True, noticesAsked=True)})
    launch(20)
    tap(wait(test_id='model-selector'))
    time.sleep(2)
    tap(wait(text=MODEL_NAME))
    end = time.time() + 120
    while time.time() < end and MODEL_NAME not in engine_name():
        time.sleep(3)
    tap(wait(test_id='chat-input'))
    shell("input text 'Describe%sa%srainy%sday%sin%sten%ssentences'")
    time.sleep(1)
    tap(wait(test_id='send-button'))
    time.sleep(1)
    assert find(test_id='handoff-accept') is None, 'the question went to a handoff instead of a reply'
    shell('input keyevent KEYCODE_HOME')
    time.sleep(12)
    shell('cmd statusbar expand-notifications', check=False)
    time.sleep(2)
    shot('notice-writing')
    shell('cmd statusbar collapse', check=False)
    end = time.time() + 180
    while time.time() < end and 'aster_replies' not in notice_channels():
        time.sleep(4)
    after_reply = notice_channels()
    shell('cmd statusbar expand-notifications', check=False)
    time.sleep(2)
    shot('notice-reply')
    shell('cmd statusbar collapse', check=False)

    now = int(shell('date +%s').strip())
    shell('settings put global auto_time 0')
    try:
        shell(f'date @{now + 26 * 3600}')
        time.sleep(3)
        jobs = re.findall(rf'JOB [^\n]*?/(\d+)[^\n]*{re.escape(PKG)}/androidx\.work', shell('dumpsys jobscheduler', check=False))
        (OUT / 'planned-jobs.txt').write_text(shell(f'dumpsys jobscheduler | grep "{PKG}"', check=False))
        assert jobs, 'no background work is planned'
        end = time.time() + 90
        while time.time() < end and 'aster_evening' not in notice_channels():
            for job in dict.fromkeys(jobs):
                shell(f'cmd jobscheduler run -f -n androidx.work.systemjobscheduler {PKG} {job}', check=False)
            time.sleep(5)
        shell('cmd statusbar expand-notifications', check=False)
        time.sleep(2)
        shot('notice-evening')
        after_evening = notice_channels()
        shell('cmd statusbar collapse', check=False)
    finally:
        shell(f'date @{now + 120}')
        shell('settings put global auto_time 1')
    assert 'aster_evening' in after_evening, f'no evening note: {after_evening}'
    assert 'aster_replies' in after_reply, f'no notice for the finished reply: {after_reply}'
    assert_no_crash()
    return {'after_reply': after_reply, 'after_evening': after_evening}


@phase('Screens open without errors')
def screens(_args):
    shell('cmd connectivity airplane-mode disable')
    edit = {'UIStore': lambda v: v.update(colorScheme='light')}
    shell(f'am force-stop {PKG}')
    edit_settings(edit)
    launch(20)
    shot('chat-light')
    open_page('settings')
    tap(scroll_to('settings-reply-controls'))
    wait(test_id='completion-settings', seconds=20)
    time.sleep(2)
    shot('reply-settings-light')
    words = screen_text()
    assert not re.search(r'\bPals?\b|N PREDICT', words), 'old wording in reply settings: ' + words[:400]
    shell('input keyevent KEYCODE_BACK')
    time.sleep(2)
    opened = []
    # Five places in the drawer; the rest open from the page they belong to.
    for page, inside in (('projects', None), ('pals', None), ('connections', 'connection-models'),
                         ('connections', 'connection-benchmark'), ('settings', 'settings-app-info')):
        open_page(page, 'drawer-light' if page == 'projects' else None)
        name = page
        if inside:
            shot(f'screen-{page}')
            check_words(page)
            tap(scroll_to(inside))
            time.sleep(4)
            wait(test_id='page-back', seconds=20)
            name = inside
        assert_no_crash()
        shot(f'screen-{name}')
        words = check_words(name)
        if inside == 'settings-app-info':
            assert 'astercompanion@gmail.com' in words, words[:400]
        opened.append(name)
        assert find(test_id='menu-button') is not None, f'{name} has no menu button'
    open_page('settings')
    for fold in ('settings-notices', 'settings-engine-toggle'):
        node = scroll_to(fold)
        if fold.endswith('toggle'):
            tap(node)
        time.sleep(1)
        shot(f'screen-{fold}')
    open_page('settings')
    tap(scroll_to('settings-story'))
    wait(test_id='onboarding-screen-1', seconds=20)
    shell('input keyevent KEYCODE_BACK')
    wait(test_id='header-engine', seconds=20)
    opened.append('story')
    return opened


@phase('Store screenshots')
def store(_args):
    """Captures this build with sample project names. No reply text is staged."""
    shell(f'am force-stop {PKG}')
    remote, local = pull_db('chats')
    db = sqlite3.connect(local)
    db.execute('DELETE FROM messages')
    db.execute('DELETE FROM chat_sessions')
    now = int(time.time() * 1000)
    familiars = {name.lower(): ident for ident, name in db.execute('SELECT id, name FROM local_pals')}
    projects = (('asterproj0000001', 'Garden plan', 'Raised beds, 2 by 1 metres. Morning sun only.'),
                ('asterproj0000002', 'Portfolio site', 'Plain HTML and CSS. Keep it under 100 KB.'))
    for ident, name, notes in projects:
        insert_row(db, 'projects', {'id': ident, 'name': name, 'notes': notes, 'recall': 1,
                                    'owner_pal_id': familiars.get('vesper'), 'created_at': now, 'updated_at': now})
    chats = (('What to plant in spring', projects[0][0], 1), ('Watering schedule', projects[0][0], 0),
             ('Header layout', projects[1][0], 0), ('Weekend packing list', None, 0))
    for index, (title, project, pinned) in enumerate(chats):
        ident = f'asterstore{index:06d}'
        stamp = now - index * 60000
        insert_row(db, 'chat_sessions', {
            'id': ident, 'title': title, 'project_id': project, 'pinned': pinned, 'settings_source': 'pal',
            'active_pal_id': familiars.get('vesper'), 'created_at': stamp, 'updated_at': stamp,
            'date': time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime(stamp / 1000))})
        insert_row(db, 'messages', {'id': f'astermsg{index:08d}', 'session_id': ident, 'author': 'y9d7f8pgn',
                                    'text': title, 'type': 'text', 'created_at': stamp, 'position': 1,
                                    'metadata': '{"copyable":true}'})
    db.commit()
    db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
    db.execute('PRAGMA journal_mode=DELETE')
    db.close()
    push_db(remote, local)

    clean_status_bar('network -e airplane hide', 'network -e wifi show -e level 4 -e fully true')
    for scheme in ('light', 'dark'):
        shell(f'am force-stop {PKG}')
        edit_settings({'UIStore': lambda v: v.update(colorScheme=scheme, lastFamiliarId=familiars.get('vesper'))})
        launch(25)
        shot(f'store-{scheme}-chat')
        for item in ('projects', 'pals', 'connections', 'settings', 'models'):
            open_page('connections' if item == 'models' else item, f'store-{scheme}-drawer' if item == 'projects' else None)
            if item == 'models':
                tap(scroll_to('connection-models'))
                time.sleep(4)
            shot(f'store-{scheme}-{item}')
            if item == 'projects':
                tap(wait(test_id='project-folder', seconds=20))
                tap(wait(text='^\\s*Garden plan\\s*$', seconds=20))
                wait(text='Project settings', seconds=20)
                time.sleep(2)
                shot(f'store-{scheme}-project')
    assert_no_crash()
    shell(DEMO + 'exit', check=False)
    return {'projects': len(projects), 'chats': len(chats)}


@phase('Clean install and cold launch')
def clean(args):
    adb('uninstall', PKG, check=False)
    install_new(args)
    out = shell(f'am start -W -n {PKG}/com.pocketpal.MainActivity')
    for _ in range(6):
        time.sleep(5)
        assert adb('shell', 'pidof', PKG, check=False).strip(), 'process ended during cold launch'
    assert_no_crash()
    return {'launch': re.findall(r'(TotalTime|Status): (\S+)', out), 'screen': screen_text()[:300]}


def main():
    global OUT, EXPECTED
    parser = argparse.ArgumentParser()
    for name in ('apks', 'bundletool', 'old', 'model', 'out'):
        parser.add_argument(f'--{name}', required=True)
    args = parser.parse_args()
    OUT = pathlib.Path(args.out)
    OUT.mkdir(parents=True, exist_ok=True)
    EXPECTED = str(json.loads(pathlib.Path(args.apks).with_name('build-info.json').read_text())['versionCode'])
    become_root()
    time.sleep(3)
    adb('wait-for-device')
    shell('settings put system font_scale 1.0', check=False)
    RESULTS['device'] = shell('getprop ro.build.version.release; getprop ro.build.version.sdk; getprop ro.product.model').split()
    for step in (upgrade, offline, documents, voice, handoff, notices, screens, store, clean):
        step(args)
    for leftover in OUT.glob('*.sqlite*'):
        leftover.unlink()
    failed = [k for k, v in RESULTS.items() if isinstance(v, dict) and v['result'] == 'FAIL']
    print(json.dumps(RESULTS, indent=2))
    return 1 if failed else 0


if __name__ == '__main__':
    raise SystemExit(main())
