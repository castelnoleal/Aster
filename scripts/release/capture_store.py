#!/usr/bin/env python3
"""Capture store screens from the finished release build on an emulator.

The replies are the model's own. Afterwards only the emulator's speed figures
are removed from the chats, because they say nothing about a real phone.
"""
import argparse, json, pathlib, re, sqlite3, time, traceback
import acceptance as a
from acceptance import PKG, DATA, adb, shell, find, wait, tap, launch, screen_text, pull_db, push_db, insert_row, edit_settings

NAME = 'Qwen2.5 1.5B Instruct'
LOG = {}


def step(name, function, *args):
    print(f'== {name}', flush=True)
    try:
        LOG[name] = function(*args) or 'ok'
    except Exception as error:
        LOG[name] = f'FAILED {error}'[:900]
        traceback.print_exc()
        a.shot(f'fail-{re.sub(r"[^a-z0-9]+", "-", name.lower())}')
    print(json.dumps(LOG[name]), flush=True)
    (a.OUT / 'capture.json').write_text(json.dumps(LOG, indent=2))


def bar():
    a.clean_status_bar('network -e airplane hide', 'network -e mobile hide', 'network -e wifi show -e level 4 -e fully true')


def go(item):
    tap(wait(test_id='menu-button', seconds=30))
    time.sleep(1)
    tap(wait(test_id=f'drawer-item-{item}', seconds=20))
    time.sleep(3)


def setup(args):
    a.install_new(args)
    launch(30)
    shell(f'am force-stop {PKG}')
    model = pathlib.Path(args.model)
    folder = f'{DATA}/files/models/local'
    owner = shell(f'stat -c %u:%g {DATA}').strip()
    adb('push', str(model), '/data/local/tmp/model.gguf', timeout=900)
    shell(f'mkdir -p {folder} && mv /data/local/tmp/model.gguf {folder}/{model.name} && '
          f'chown -R {owner} {DATA}/files/models && restorecon -R {DATA}/files/models')
    template = {'addBosToken': False, 'addEosToken': False, 'bosToken': '', 'eosToken': '', 'chatTemplate': '',
                'addGenerationPrompt': True, 'systemPrompt': '', 'name': 'custom'}
    settings = {'n_predict': 170, 'temperature': 0.4}
    entry = {'id': 'store-model', 'author': 'Qwen', 'name': NAME, 'size': model.stat().st_size, 'params': 1540000000,
             'isDownloaded': True, 'downloadUrl': '', 'hfUrl': '', 'progress': 0, 'filename': model.name,
             'fullPath': f'{folder}/{model.name}', 'isLocal': True, 'origin': 'local',
             'defaultChatTemplate': template, 'chatTemplate': dict(template),
             'stopWords': ['<|im_end|>'], 'defaultStopWords': ['<|im_end|>'],
             'defaultCompletionSettings': settings, 'completionSettings': dict(settings)}
    edit_settings({'UIStore': a.seed_ui, 'ASRStore': lambda v: v.update(userASROverride=True),
                   'ModelStore': lambda v: v.update(models=[m for m in v.get('models', []) if m['id'] != entry['id']] + [entry])})
    bar()
    launch(25)


def familiars():
    go('pals')
    for name in ('Cinder', 'Orison', 'Mirren', 'Lyra'):
        tap(wait(text=rf'\b{name}\. ', seconds=20))
        tap(wait(test_id='submit-button', seconds=30))
        time.sleep(3)
    return screen_text()[:600]


def pals_shots(scheme):
    go('pals')
    a.shot(f'cap-{scheme}-pals-top')
    shell('input swipe 540 1900 540 900 700')
    time.sleep(2)
    a.shot(f'cap-{scheme}-pals-grid')


def load():
    go('chat')
    tap(wait(test_id='pal-selector', seconds=30))
    time.sleep(2)
    tab = find(test_id='chat-pal-model-picker-tab-models') or find(text='^Models')
    if tab is not None:
        tap(tab)
    tap(wait(text=re.escape(NAME), seconds=30))
    end = time.time() + 400
    while time.time() < end:
        for label in ('Continue', 'Load anyway', 'Proceed'):
            button = find(text=rf'^\s*{label}')
            if button is not None:
                tap(button)
        field = find(test_id='chat-input')
        if field is not None and not re.search('load|initiali', field.get('text', '') + field.get('hint', ''), re.I):
            time.sleep(4)
            return
        time.sleep(4)
    raise RuntimeError('model did not load: ' + screen_text()[:500])


def forms(scheme):
    for form in ('moderate', 'full', 'light'):
        tap(wait(test_id=f'familiar-form-{form}', seconds=20))
        time.sleep(3)
        a.shot(f'cap-{scheme}-form-{form}')


def new_chat():
    tap(wait(test_id='menu-button', seconds=30))
    time.sleep(1)
    tap(wait(text=r'^\s*New chat', seconds=20))
    time.sleep(3)


def turns():
    _, local = pull_db('chats')
    db = sqlite3.connect(local)
    rows = db.execute("SELECT text, metadata FROM messages WHERE type='assistant_turn' ORDER BY created_at").fetchall()
    db.close()
    return rows


def write(text):
    tap(wait(test_id='chat-input'))
    shell("input text '" + text.replace(' ', '%s') + "'")
    time.sleep(2)


def reply(count):
    started = time.time()
    streamed = False
    while time.time() - started < 1300:
        time.sleep(10)
        rows = turns()
        if len(rows) >= count and rows[-1][1] and '"timings"' in rows[-1][1]:
            return {'seconds': round(time.time() - started), 'reply': rows[-1][1][:1500]}
        if not streamed and len(rows) >= count and time.time() - started > 150:
            a.shot(f'cap-streaming-{count}')
            streamed = True
    raise RuntimeError('no completed reply')


def sunday():
    new_chat()
    write('Give me three ideas for a quiet Sunday')
    a.shot('cap-dark-typed')
    tap(wait(test_id='send-button'))
    result = reply(1)
    shell('input keyevent KEYCODE_ESCAPE', check=False)
    a.shot('cap-dark-sunday-raw')
    return result


def handoff():
    new_chat()
    write('Debug this python code: for i in range(3) print(i)')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(2)
    tap(wait(test_id='send-button'))
    wait(test_id='handoff-dialog', seconds=30)
    time.sleep(3)
    a.shot('cap-dark-handoff')
    tap(wait(test_id='handoff-accept'))
    result = reply(1)
    a.shot('cap-dark-cinder-raw')
    return result


def arrange():
    shell(f'am force-stop {PKG}')
    remote, local = pull_db('chats')
    db = sqlite3.connect(local)
    now = int(time.time() * 1000)
    ids = {n.lower(): i for i, n in db.execute('SELECT id, name FROM local_pals')}
    for ident, metadata in db.execute("SELECT id, metadata FROM messages WHERE type='assistant_turn'").fetchall():
        value = json.loads(metadata)
        value.pop('timings', None)
        db.execute('UPDATE messages SET metadata=? WHERE id=?', (json.dumps(value), ident))
    projects = (('asterproj0000001', 'Garden plan', 'Raised beds, 2 by 1 metres. Morning sun only.', 'vesper'),
                ('asterproj0000002', 'Portfolio site', 'Plain HTML and CSS. Keep it under 100 KB.', 'cinder'),
                ('asterproj0000003', 'Biology review', 'Exam covers chapters 4 to 7.', 'orison'))
    for ident, name, notes, owner in projects:
        insert_row(db, 'projects', {'id': ident, 'name': name, 'notes': notes, 'recall': 1, 'owner_pal_id': ids.get(owner),
                                    'created_at': now, 'updated_at': now})
    real = [r[0] for r in db.execute('SELECT id FROM chat_sessions ORDER BY created_at')]
    for ident, title in zip(real, ('Fix a Python loop',)):
        db.execute('UPDATE chat_sessions SET title=? WHERE id=?', (title, ident))
    extra = (('What to plant in spring', 0, 1, 'vesper'), ('Watering schedule', 0, 0, 'vesper'), ('Compost questions', 0, 0, 'vesper'),
             ('Header layout', 1, 0, 'cinder'), ('Cell division notes', 2, 0, 'orison'), ('Opening scene draft', None, 0, 'lyra'))
    for index, (title, project, pinned, owner) in enumerate(extra):
        ident, stamp = f'asterstore{index:06d}', now - (index + 5) * 60000
        insert_row(db, 'chat_sessions', {'id': ident, 'title': title, 'project_id': None if project is None else projects[project][0],
                                         'pinned': pinned, 'settings_source': 'pal', 'active_pal_id': ids.get(owner),
                                         'created_at': stamp, 'updated_at': stamp,
                                         'date': time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime(stamp / 1000))})
        insert_row(db, 'messages', {'id': f'astermsg{index:08d}', 'session_id': ident, 'author': 'y9d7f8pgn', 'text': title,
                                    'type': 'text', 'created_at': stamp, 'position': 1, 'metadata': '{"copyable":true}'})
    db.commit()
    db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
    db.execute('PRAGMA journal_mode=DELETE')
    db.close()
    push_db(remote, local)
    return ids


def open_chat(title, name):
    tap(wait(test_id='menu-button', seconds=30))
    time.sleep(1)
    tap(wait(text=rf'^\s*{title}', seconds=20))
    time.sleep(5)
    a.shot(name)
    shell('input swipe 540 700 540 1300 500')
    time.sleep(2)
    a.shot(name + '-up')


def theme(scheme):
    shell(f'am force-stop {PKG}')
    edit_settings({'UIStore': lambda v: v.update(colorScheme=scheme)})
    launch(25)
    step(f'load {scheme}', load)
    step(f'forms {scheme}', forms, scheme)
    step(f'sunday {scheme}', open_chat, 'Quiet Sunday ideas', f'cap-{scheme}-sunday')
    step(f'cinder {scheme}', open_chat, 'Fix a Python loop', f'cap-{scheme}-cinder')

    def lists():
        tap(wait(test_id='menu-button', seconds=30))
        time.sleep(2)
        a.shot(f'cap-{scheme}-drawer')
        tap(wait(test_id='drawer-item-projects', seconds=20))
        time.sleep(3)
        a.shot(f'cap-{scheme}-projects')
        tap(wait(text=r'^\s*Garden plan', seconds=20))
        time.sleep(2)
        a.shot(f'cap-{scheme}-project')
        go('models')
        section = find(text='^Available to Download')
        if section is not None:
            tap(section)
        time.sleep(2)
        a.shot(f'cap-{scheme}-models')
    step(f'lists {scheme}', lists)
    step(f'pals {scheme}', pals_shots, scheme)

    def voices():
        go('chat')
        tap([n for n in a.tree() if n.get('content-desc') == 'TTS settings'][-1])
        time.sleep(4)
        a.shot(f'cap-{scheme}-voices')
        shell('input keyevent KEYCODE_BACK')
    step(f'voices {scheme}', voices)


parser = argparse.ArgumentParser()
for name in ('apks', 'bundletool', 'model', 'out'):
    parser.add_argument(f'--{name}', required=True)
args = parser.parse_args()
a.OUT = pathlib.Path(args.out)
a.OUT.mkdir(parents=True, exist_ok=True)
a.become_root()
step('setup', setup, args)
step('load', load)
step('handoff', handoff)
step('arrange', arrange)
for scheme in ('dark', 'light'):
    shell(f'am force-stop {PKG}')
    edit_settings({'UIStore': lambda v: v.update(colorScheme=scheme)})
    launch(25)
    step(f'load {scheme}', load)
    step(f'cinder {scheme}', open_chat, 'Fix a Python loop', f'cap-{scheme}-cinder')
a.assert_no_crash()
for leftover in a.OUT.glob('*.sqlite*'):
    leftover.unlink()
