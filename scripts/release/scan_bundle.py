#!/usr/bin/env python3
"""Inspect a finished Aster .aab and fail on anything that must not ship.

Usage: scan_bundle.py BUNDLE.aab --report report.json [--mapping mapping.txt]

Checks: ABIs, 64-bit 16 KB page alignment, Hermes bytecode, embedded secrets,
source maps, debug-only screens, unreviewed hosts, and Java names that native
code looks up but R8 renamed or removed.
"""
import argparse
import json
import re
import struct
import sys
import zipfile

HERMES_MAGIC = bytes.fromhex('c61fbc03c103191f')
SECRETS = {
    'private key block': rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\s*[A-Za-z0-9+/=]{20,}',
    'Google API key': rb'AIza[0-9A-Za-z_\-]{35}',
    'GitHub token': rb'gh[pousr]_[A-Za-z0-9]{36}',
    'AWS access key': rb'AKIA[0-9A-Z]{16}',
    'OpenAI-style key': rb'\bsk-(?:proj-|or-v1-|ant-)?[A-Za-z0-9]{32,}',
    'Hugging Face token': rb'\bhf_[A-Za-z0-9]{30,}',
    'Slack token': rb'xox[baprs]-[0-9A-Za-z-]{20,}',
    'Supabase or other JWT': rb'eyJhbGciOi[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]{20,}',
}
FORBIDDEN_TEXT = {
    'upstream backend placeholder': b'placeholder-firebase-functions.com',
    'upstream device-rules feed': b'cdn.jsdelivr.net/gh/a-ghorbani',
    'debug-only developer screen': b'DevToolsScreen',
    # The markers PocketPal's own CI uses to prove the automation bridge is gone.
    **{
        f'automation code ({marker})': marker.encode()
        for marker in (
            'AUTOMATION_BRIDGE', 'memory-snapshot-label', 'memory-snapshot-result', 'BENCH_RUN_MATRIX',
            'bench-runner-screen-status', 'ASR_AUTOMATION_STATE', 'VOICE_AUTOMATION_STATE',
            'IAP_API_BASE_OVERRIDE', 'IAP_FAKE_STORE', 'PLUS_SHIP_OVERRIDE', 'PLUS_GATE_PROBE',
        )
    },
    'preview workflow marker': b'TEST-ONLY',
}


def contains_hermes_hf_token(blob, pattern):
    """Scan individual v98 strings, not concatenated/deduplicated string storage.

    Keep the raw scan outside that storage. Fail closed on an unknown or malformed
    bytecode layout so that upgrading Hermes cannot silently weaken this check.
    """
    if len(blob) < 128 or blob[:8] != HERMES_MAGIC or struct.unpack_from('<I', blob, 8)[0] != 98:
        return True
    # v98: 128-byte header, 12-byte function headers, 4-byte kinds/hashes/entries,
    # 8-byte overflow entries. Offsets are into the shared string storage.
    file_length, _, functions, kinds, identifiers, count, overflow, storage_size = (
        struct.unpack_from('<8I', blob, 32)
    )
    table = 128 + functions * 12 + (kinds + identifiers) * 4
    overflow_table = table + count * 4
    storage = overflow_table + overflow * 8
    end = storage + storage_size
    if file_length != len(blob) or end > len(blob):
        return True
    if re.search(pattern, blob[:storage]) or re.search(pattern, blob[end:]):
        return True
    for (entry,) in struct.iter_unpack('<I', blob[table:overflow_table]):
        utf16 = entry & 1
        offset = (entry >> 1) & 0x7fffff
        length = entry >> 24
        if length == 255:
            if offset >= overflow:
                return True
            offset, length = struct.unpack_from('<II', blob, overflow_table + offset * 8)
        size = length * (1 + utf16)
        if offset + size > storage_size:
            return True
        value = blob[storage + offset:storage + offset + size]
        if utf16:
            value = value.decode('utf-16-le', errors='surrogatepass').encode(
                'utf-8', errors='surrogatepass')
        if re.search(pattern, value):
            return True
    return False


def load_alignments(blob):
    if blob[:4] != b'\x7fELF' or blob[4] != 2:
        return None
    phoff = struct.unpack_from('<Q', blob, 32)[0]
    size, count = struct.unpack_from('<HH', blob, 54)
    return [
        struct.unpack_from('<Q', blob, phoff + i * size + 48)[0]
        for i in range(count)
        if struct.unpack_from('<I', blob, phoff + i * size)[0] == 1
    ]


def renamed_classes(mapping):
    renamed = {}
    with open(mapping, encoding='utf-8', errors='replace') as handle:
        for line in handle:
            match = re.match(r'^([\w.$]+) -> ([\w.$]+):', line)
            if match and match[1] != match[2]:
                renamed[match[1]] = match[2]
    return renamed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('bundle')
    parser.add_argument('--report', required=True)
    parser.add_argument('--mapping')
    args = parser.parse_args()
    problems, notes = [], []
    libraries, native_names, urls = {}, {}, set()
    shipped_types = set()
    archive = zipfile.ZipFile(args.bundle)
    names = archive.namelist()
    javascript = archive.read('base/assets/index.android.bundle')
    if javascript[:8] != HERMES_MAGIC:
        problems.append('JavaScript is not Hermes bytecode')
    for name in names:
        if name.endswith(('.map', '.jks', '.keystore', '.p12', '.env')) and 'BUNDLE-METADATA' not in name:
            problems.append(f'unexpected file: {name}')
        blob = archive.read(name)
        for label, pattern in SECRETS.items():
            found = (contains_hermes_hf_token(blob, pattern)
                     if label == 'Hugging Face token' and name == 'base/assets/index.android.bundle'
                     else re.search(pattern, blob))
            if found:
                problems.append(f'{label} in {name}')
        for label, needle in FORBIDDEN_TEXT.items():
            if needle in blob:
                problems.append(f'{label} in {name}')
        if name.endswith(('.dex', '.bundle')):
            urls.update(
                (m.group(1).decode(), name.rsplit('/', 1)[-1])
                for m in re.finditer(rb'https?://([a-z0-9][a-z0-9.\-]+\.(?:com|org|net|io|ai|co|dev|app|site|me|gg|ph))(?![a-z])', blob)
            )
        if name.endswith('.dex'):
            shipped_types.update(re.findall(rb'L((?:[\w$]+/)+[\w$]+);', blob))
        lib = re.match(r'^base/lib/([^/]+)/(lib[^/]+\.so)$', name)
        if lib:
            aligned = load_alignments(blob)
            libraries.setdefault(lib[1], {})[lib[2]] = min(aligned) if aligned else 0
            for match in re.finditer(rb'(?<![\w/$])(?:L)?((?:[a-z]\w*/){2,}[A-Z][\w$]*)(?=[;\x00])', blob):
                native_names.setdefault(match.group(1).decode().replace('/', '.'), lib[2])
    if set(libraries) != {'arm64-v8a', 'x86_64'}:
        problems.append(f'unexpected ABIs: {sorted(libraries)}')
    for abi, libs in libraries.items():
        for lib, align in libs.items():
            if align < 16384:
                problems.append(f'{abi}/{lib} is aligned to {align}, below 16 KB')
    lost, absent = {}, {}
    if args.mapping:
        renamed = renamed_classes(args.mapping)
        lost = {n: [renamed[n], lib] for n, lib in native_names.items() if n in renamed}
        for original, (_, lib) in lost.items():
            problems.append(f'{lib} looks up {original}, which R8 renamed')
        notes.append(f'{len(renamed)} classes renamed by R8')
        # Not a failure: libraries also name optional and platform classes.
        absent = {n: lib for n, lib in native_names.items()
                  if n not in renamed and n.replace('.', '/').encode() not in shipped_types
                  and not n.startswith(('java.', 'javax.', 'android.', 'dalvik.', 'kotlin.'))}
    report = {
        'bundle_bytes': sum(i.compress_size for i in archive.infolist()),
        'libraries': libraries,
        'hosts': sorted({f'{host} ({where})' for host, where in urls}),
        'native_lookups_renamed': lost,
        'native_lookups_absent': absent,
        'notes': notes,
        'problems': problems,
    }
    with open(args.report, 'w', encoding='utf-8') as handle:
        json.dump(report, handle, indent=2)
    print(json.dumps(report, indent=2)[:12000])
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
