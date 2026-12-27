// Writes the document reader as one self-contained page for the Android app.
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '../../android/app/src/main/assets/reader/index.html');
const maps = path.join(here, 'node_modules/pdfjs-dist/cmaps');

const {outputFiles} = await build({
  entryPoints: [path.join(here, 'reader.mjs')],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'chrome80',
  legalComments: 'none',
  charset: 'utf8',
  define: {'import.meta.url': '"about:blank"'},
  plugins: [
    {
      name: 'cmaps',
      setup(b) {
        b.onResolve({filter: /^aster:cmaps$/}, () => ({
          path: 'cmaps',
          namespace: 'cmaps',
        }));
        b.onLoad({filter: /.*/, namespace: 'cmaps'}, () => ({
          loader: 'json',
          contents: JSON.stringify(
            Object.fromEntries(
              fs
                .readdirSync(maps)
                .filter(name => name.endsWith('.bcmap'))
                .map(name => [
                  name.slice(0, -6),
                  fs.readFileSync(path.join(maps, name)).toString('base64'),
                ]),
            ),
          ),
        }));
      },
    },
  ],
});
const script = outputFiles[0].text.replaceAll('</script', '<\\/script');
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(
  OUT,
  '<!doctype html><meta charset="utf-8">' +
    // Nothing on this page can reach the network, whatever a document holds.
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; ' +
    "script-src 'unsafe-inline'; img-src data: blob:\">" +
    '<title>Aster document reader</title>' +
    '<!-- Contains PDF.js 4.10.38 (Mozilla, Apache-2.0) and fflate 0.8.4 (MIT). -->' +
    `<script>${script}</script>\n`,
);
console.log(`${path.relative(process.cwd(), OUT)} ${fs.statSync(OUT).size}`);
