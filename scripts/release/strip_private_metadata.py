#!/usr/bin/env python3
"""Move crash-diagnosis files out of a bundle before it is published anywhere.

R8's mapping and native symbols ride inside an .aab as BUNDLE-METADATA. Play
never sends them to phones, but anyone who downloads the .aab can read them.
Usage: strip_private_metadata.py IN.aab OUT.aab PRIVATE_DIR
"""
import pathlib
import sys
import zipfile

PRIVATE = (
    'BUNDLE-METADATA/com.android.tools.build.obfuscation/',
    'BUNDLE-METADATA/com.android.tools.build.debugsymbols/',
)
source, target, private = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
with zipfile.ZipFile(source) as archive, zipfile.ZipFile(target, 'w') as out:
    for item in archive.infolist():
        data = archive.read(item)
        if item.filename.startswith(PRIVATE):
            path = private / item.filename.split('/', 1)[1]
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            print('kept private:', item.filename)
        else:
            out.writestr(item, data, compress_type=item.compress_type)
