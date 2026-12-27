// The page Aster opens, unseen, to turn a document into words. It has no
// network access (see the policy in build.mjs) and talks only to the app.
import {unzipSync, strFromU8} from 'fflate';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import cmaps from 'aster:cmaps';

// Runs the parser on this page: the page is already apart from the app.
globalThis.pdfjsWorker = pdfWorker;

const UNZIPPED_LIMIT = 220 * 1024 * 1024;
class Problem extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

const bytesOf = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
const tidy = text =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\u0000/g, '')
    .trim();

/** Collects text until there is as much as the app will keep. */
const collector = limit => {
  const parts = [];
  let length = 0;
  return {
    add(text) {
      parts.push(text);
      length += text.length;
      return length < limit;
    },
    get full() {
      return length >= limit;
    },
    get text() {
      return parts.join('');
    },
  };
};

// ---------------------------------------------------------------- packages

const unpack = data => {
  let total = 0;
  try {
    return unzipSync(data, {
      filter: ({name, originalSize}) => {
        if (!/\.(xml|rels|x?html?|opf|ncx)$/i.test(name)) {
          return false;
        }
        total += originalSize;
        if (total > UNZIPPED_LIMIT) {
          throw new Problem('tooBig');
        }
        return true;
      },
    });
  } catch (error) {
    throw error instanceof Problem ? error : new Problem('failed');
  }
};
const xml = (files, name, type = 'application/xml') =>
  files[name]
    ? new DOMParser().parseFromString(strFromU8(files[name]), type)
    : null;
const named = (node, name) => [...node.getElementsByTagNameNS('*', name)];
const attr = (node, name) => {
  for (const {localName, value} of node.attributes ?? []) {
    if (localName === name) {
      return value;
    }
  }
  return null;
};
const relations = (files, name) =>
  Object.fromEntries(
    named(xml(files, name) ?? new Document(), 'Relationship').map(node => [
      node.getAttribute('Id'),
      node.getAttribute('Target'),
    ]),
  );
const resolve = (base, target) =>
  new URL(target, `x://y/${base}`).pathname.slice(1);

// -------------------------------------------------------------------- Word

const wordInline = node => {
  let text = '';
  for (const child of node.childNodes) {
    switch (child.localName) {
      case 't':
        text += child.textContent;
        break;
      case 'tab':
        text += '\t';
        break;
      case 'br':
      case 'cr':
        text += '\n';
        break;
      case 'noBreakHyphen':
        text += '-';
        break;
      case 'del':
      case 'instrText':
      case 'pPr':
      case 'rPr':
        break;
      default:
        text += wordInline(child);
    }
  }
  return text;
};
const wordBlock = (node, out) => {
  for (const child of node.children) {
    if (child.localName === 'p') {
      const style = attr(
        named(child, 'pStyle')[0] ?? child,
        'val',
      );
      const heading = /^(heading|title)\s*(\d?)/i.exec(style ?? '');
      const mark = heading
        ? `${'#'.repeat(Number(heading[2]) || 1)} `
        : named(child, 'numPr').length > 0 || /^list/i.test(style ?? '')
          ? '• '
          : '';
      const text = wordInline(child);
      if (!out.add(text.trim() ? `${mark}${text}\n` : '\n')) {
        return;
      }
    } else if (child.localName === 'tbl') {
      for (const row of [...child.children].filter(n => n.localName === 'tr')) {
        const cells = [...row.children].filter(n => n.localName === 'tc');
        const line = cells
          .map(cell => named(cell, 'p').map(wordInline).join(' ').trim())
          .join(' | ');
        if (!out.add(`${line}\n`)) {
          return;
        }
      }
      out.add('\n');
    } else if (['sdt', 'sdtContent', 'body', 'ins'].includes(child.localName)) {
      wordBlock(child, out);
    }
  }
};
const word = (files, out) => {
  const page = xml(files, 'word/document.xml');
  if (!page) {
    throw new Problem('failed');
  }
  wordBlock(page.documentElement, out);
  const notes = xml(files, 'word/footnotes.xml');
  if (notes && !out.full) {
    const lines = named(notes, 'footnote')
      .filter(note => !attr(note, 'type'))
      .map(note => wordInline(note).trim())
      .filter(Boolean);
    if (lines.length > 0) {
      out.add(`\nFootnotes\n${lines.join('\n')}\n`);
    }
  }
};

// ------------------------------------------------------------------- Excel

const DATE_FORMATS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47,
]);
const day = (serial, old) => {
  const date = new Date(Math.round((serial - (old ? 24107 : 25569)) * 86400000));
  if (Number.isNaN(date.getTime())) {
    return String(serial);
  }
  const iso = date.toISOString();
  return serial < 1
    ? iso.slice(11, 16)
    : serial % 1
      ? iso.slice(0, 16).replace('T', ' ')
      : iso.slice(0, 10);
};
const columnOf = reference =>
  [...(/^[A-Z]+/.exec(reference ?? '')?.[0] ?? '')].reduce(
    (sum, letter) => sum * 26 + letter.charCodeAt(0) - 64,
    0,
  );
const sheets = (files, out) => {
  const book = xml(files, 'xl/workbook.xml');
  if (!book) {
    throw new Problem('failed');
  }
  const links = relations(files, 'xl/_rels/workbook.xml.rels');
  const words = named(
    xml(files, 'xl/sharedStrings.xml') ?? new Document(),
    'si',
  ).map(item =>
    named(item, 't')
      .filter(node => node.parentNode.localName !== 'rPh')
      .map(node => node.textContent)
      .join(''),
  );
  const looks = xml(files, 'xl/styles.xml') ?? new Document();
  const custom = Object.fromEntries(
    named(looks, 'numFmt').map(node => [
      node.getAttribute('numFmtId'),
      node.getAttribute('formatCode') ?? '',
    ]),
  );
  const dated = named(named(looks, 'cellXfs')[0] ?? new Document(), 'xf').map(
    node => {
      const id = node.getAttribute('numFmtId');
      return (
        DATE_FORMATS.has(Number(id)) ||
        /[dmyhs]/i.test(
          (custom[id] ?? '').replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ''),
        )
      );
    },
  );
  const old = attr(named(book, 'workbookPr')[0] ?? book, 'date1904') === '1';
  for (const sheet of named(book, 'sheet')) {
    const target = links[attr(sheet, 'id')];
    const page = target && xml(files, resolve('xl/workbook.xml', target));
    if (!page) {
      continue;
    }
    if (!out.add(`Sheet: ${sheet.getAttribute('name')}\n`)) {
      return;
    }
    for (const row of named(page, 'row')) {
      const cells = [];
      for (const cell of named(row, 'c')) {
        const type = cell.getAttribute('t')?.replace(/^n$/, '');
        const raw = named(cell, 'v')[0]?.textContent ?? '';
        const value =
          type === 's'
            ? (words[Number(raw)] ?? '')
            : type === 'inlineStr'
              ? named(cell, 't').map(node => node.textContent).join('')
              : type === 'b'
                ? raw === '1'
                  ? 'TRUE'
                  : 'FALSE'
                : raw !== '' &&
                    !type &&
                    dated[Number(cell.getAttribute('s') ?? 0)]
                  ? day(Number(raw), old)
                  : type || raw === ''
                    ? raw
                    : String(Number(Number(raw).toPrecision(15)));
        const at = Math.min(
          columnOf(cell.getAttribute('r')) - 1,
          cells.length + 200,
        );
        while (at > cells.length) {
          cells.push('');
        }
        cells.push(value.replace(/\s+/g, ' ').trim());
      }
      if (cells.some(Boolean) && !out.add(`${cells.join(' | ')}\n`)) {
        return;
      }
    }
    out.add('\n');
  }
};

// -------------------------------------------------------------- PowerPoint

const drawn = page =>
  named(page, 'p')
    .map(line =>
      [...line.getElementsByTagNameNS('*', '*')]
        .map(node =>
          node.localName === 't'
            ? node.textContent
            : node.localName === 'br'
              ? '\n'
              : '',
        )
        .join(''),
    )
    .filter(line => line.trim())
    .join('\n');
const slides = (files, out) => {
  const show = xml(files, 'ppt/presentation.xml');
  if (!show) {
    throw new Problem('failed');
  }
  const links = relations(files, 'ppt/_rels/presentation.xml.rels');
  const order = named(show, 'sldId')
    .map(node => {
      for (const {localName, namespaceURI, value} of node.attributes) {
        if (localName === 'id' && namespaceURI) {
          return links[value];
        }
      }
      return undefined;
    })
    .filter(Boolean);
  let number = 0;
  for (const target of order) {
    number += 1;
    const name = resolve('ppt/presentation.xml', target);
    const page = xml(files, name);
    if (!page) {
      continue;
    }
    const notes = Object.values(
      relations(files, name.replace(/([^/]+)$/, '_rels/$1.rels')),
    ).find(link => /notesSlide/.test(link));
    const said = notes ? xml(files, resolve(name, notes)) : null;
    const extra = said ? drawn(said).replace(/^\d+$/gm, '').trim() : '';
    if (
      !out.add(
        `Slide ${number}\n${drawn(page)}\n${extra ? `Notes: ${extra}\n` : ''}\n`,
      )
    ) {
      return;
    }
  }
  return number;
};

// ------------------------------------------------------------ OpenDocument

const openInline = node => {
  let text = '';
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      text += child.textContent.replace(/\s+/g, ' ');
    } else if (child.localName === 's') {
      text += ' '.repeat(Math.min(80, Number(attr(child, 'c')) || 1));
    } else if (child.localName === 'tab') {
      text += '\t';
    } else if (child.localName === 'line-break') {
      text += '\n';
    } else if (!['annotation', 'tracked-changes'].includes(child.localName)) {
      text += openInline(child);
    }
  }
  return text;
};
const open = (files, out) => {
  const page = xml(files, 'content.xml');
  if (!page) {
    throw new Problem('failed');
  }
  const walk = node => {
    for (const child of node.children) {
      if (out.full) {
        return;
      }
      if (child.localName === 'h') {
        out.add(`# ${openInline(child)}\n`);
      } else if (child.localName === 'p') {
        out.add(`${openInline(child)}\n`);
      } else if (child.localName === 'table-row') {
        const cells = [];
        for (const cell of child.children) {
          const text = named(cell, 'p').map(openInline).join(' ').trim();
          const times = Number(attr(cell, 'number-columns-repeated')) || 1;
          cells.push(...Array(text ? Math.min(times, 200) : Math.min(times, 1)).fill(text));
        }
        if (cells.some(Boolean)) {
          out.add(`${cells.join(' | ')}\n`);
        }
      } else if (child.localName === 'table') {
        const name = attr(child, 'name');
        out.add(name ? `Sheet: ${name}\n` : '\n');
        walk(child);
      } else if (!['annotation', 'tracked-changes'].includes(child.localName)) {
        walk(child);
      }
    }
  };
  walk(named(page, 'body')[0] ?? page.documentElement);
};

// --------------------------------------------------------- web pages, books

const BLOCKS =
  'address article aside blockquote dd div dl dt figcaption footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table tr ul'.split(
    ' ',
  );
const web = page => {
  page
    .querySelectorAll('script,style,noscript,template,svg,head')
    .forEach(node => node.remove());
  const read = node => {
    let text = '';
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        text += child.textContent.replace(/\s+/g, ' ');
      } else if (child.nodeType === 1) {
        const name = child.localName;
        const body = name === 'br' ? '\n' : read(child);
        text += /^h[1-6]$/.test(name)
          ? `\n\n${'#'.repeat(Number(name[1]))} ${body.trim()}\n`
          : name === 'li'
            ? `\n• ${body.trim()}`
            : name === 'td' || name === 'th'
              ? `${body.trim()} | `
              : BLOCKS.includes(name)
                ? `\n${body}\n`
                : body;
      }
    }
    return text;
  };
  return tidy(read(page.body ?? page.documentElement).replace(/ \| *\n/g, '\n'));
};
const book = (files, out) => {
  const box = xml(files, 'META-INF/container.xml');
  const start = box && named(box, 'rootfile')[0]?.getAttribute('full-path');
  const plan = start && xml(files, start);
  if (!plan) {
    throw new Problem('failed');
  }
  const items = Object.fromEntries(
    named(plan, 'item').map(node => [
      node.getAttribute('id'),
      node.getAttribute('href'),
    ]),
  );
  for (const step of named(plan, 'itemref')) {
    const href = items[step.getAttribute('idref')];
    const name = href && decodeURIComponent(resolve(start, href));
    if (!files[name]) {
      continue;
    }
    const page = new DOMParser().parseFromString(
      strFromU8(files[name]),
      'text/html',
    );
    if (!out.add(`${web(page)}\n\n`)) {
      return;
    }
  }
};

// -------------------------------------------------------------------- text

const decode = data => {
  if (data[0] === 0xff && data[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(data);
  }
  if (data[0] === 0xfe && data[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(data);
  }
  try {
    return new TextDecoder('utf-8', {fatal: true}).decode(data);
  } catch {
    // An unlucky cut or an old file: look for zeros, which text never has.
    if (data.subarray(0, 8192).includes(0)) {
      throw new Problem('unsupported');
    }
    try {
      return new TextDecoder('shift_jis', {fatal: true}).decode(data);
    } catch {
      return new TextDecoder('windows-1252').decode(data);
    }
  }
};
const rich = source => {
  let text = '';
  let depth = 0;
  let skip = Infinity;
  const pattern =
    /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|[\r\n]+|([^\\{}\r\n]+)/gi;
  const HIDDEN =
    /^(fonttbl|colortbl|stylesheet|info|pict|header|footer|generator|themedata|datastore|listtable|listoverridetable|latentstyles|xmlnstbl|rsidtbl|object)$/;
  for (const match of source
    // The character after \\u is a stand-in for readers without Unicode.
    .replace(/\\u(-?\d+) ?(\?|\\'[0-9a-f]{2})/gi, '\\u$1 ')
    .matchAll(pattern)) {
    const [, control, number, hex, symbol, brace, plain] = match;
    if (brace) {
      depth += brace === '{' ? 1 : -1;
      if (depth < skip) {
        skip = Infinity;
      }
    } else if (skip !== Infinity) {
      continue;
    } else if (control) {
      if (HIDDEN.test(control)) {
        skip = depth;
      } else if (/^(par|line|sect|page|row)$/.test(control)) {
        text += '\n';
      } else if (control === 'tab') {
        text += '\t';
      } else if (control === 'cell') {
        text += ' | ';
      } else if (control === 'u') {
        text += String.fromCharCode((Number(number) + 65536) % 65536);
      } else if (/^(emdash|endash)$/.test(control)) {
        text += '-';
      } else if (/quote$/.test(control)) {
        text += control[0] === 'r' || control[0] === 'l' ? "'" : '"';
      }
    } else if (hex) {
      text += new TextDecoder('windows-1252').decode(
        Uint8Array.of(parseInt(hex, 16)),
      );
    } else if (symbol) {
      if (symbol === '*') {
        skip = depth;
      } else {
        text += symbol === '~' ? ' ' : /[\\{}]/.test(symbol) ? symbol : '';
      }
    } else if (plain) {
      text += plain;
    }
  }
  return text;
};

// --------------------------------------------------------------------- PDF

class BundledMaps {
  async fetch({name}) {
    if (!cmaps[name]) {
      throw new Error(`No character map ${name}`);
    }
    return {cMapData: bytesOf(cmaps[name]), isCompressed: true};
  }
}
const PICTURES = 4;
const pdf = async (data, out, wantPictures) => {
  let file;
  try {
    file = await pdfjs.getDocument({
      data,
      // Never turns a font program from the file into code.
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      enableXfa: false,
      cMapPacked: true,
      CMapReaderFactory: BundledMaps,
      verbosity: 0,
    }).promise;
  } catch (error) {
    throw new Problem(
      error?.name === 'PasswordException' ? 'locked' : 'failed',
    );
  }
  for (let number = 1; number <= file.numPages && !out.full; number++) {
    const page = await file.getPage(number);
    const {items} = await page.getTextContent();
    const words = items
      .map(({str = '', hasEOL}) => str + (hasEOL ? '\n' : ''))
      .join('');
    out.add(words.trim() ? `${words}\n\n` : '');
    page.cleanup();
  }
  const pictures = [];
  if (wantPictures && !out.text.trim()) {
    for (let n = 1; n <= Math.min(PICTURES, file.numPages); n++) {
      const page = await file.getPage(n);
      const plain = page.getViewport({scale: 1});
      const viewport = page.getViewport({
        scale: 1400 / Math.max(plain.width, plain.height),
      });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({canvasContext: canvas.getContext('2d'), viewport})
        .promise;
      pictures.push(canvas.toDataURL('image/jpeg', 0.82).split(',')[1]);
      page.cleanup();
    }
  }
  const pages = file.numPages;
  await file.destroy();
  return {pages, pictures};
};

// ---------------------------------------------------------------- the door

const starts = (data, ...bytes) => bytes.every((byte, i) => data[i] === byte);

export const readBytes = async (data, name, limit, wantPictures = false) => {
  const extension = (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase();
  const out = collector(limit);
  let kind = extension.toUpperCase() || 'TXT';
  let pages;
  let pictures = [];
  if (starts(data, 0x25, 0x50, 0x44, 0x46) || extension === 'pdf') {
    kind = 'PDF';
    ({pages, pictures} = await pdf(data, out, wantPictures));
  } else if (starts(data, 0x50, 0x4b, 0x03, 0x04)) {
    const files = unpack(data);
    if (files['word/document.xml']) {
      kind = 'DOCX';
      word(files, out);
    } else if (files['xl/workbook.xml']) {
      kind = 'XLSX';
      sheets(files, out);
    } else if (files['ppt/presentation.xml']) {
      kind = 'PPTX';
      pages = slides(files, out);
    } else if (files['META-INF/container.xml']) {
      kind = 'EPUB';
      book(files, out);
    } else if (files['content.xml']) {
      open(files, out);
    } else {
      throw new Problem('unsupported');
    }
  } else if (starts(data, 0xd0, 0xcf, 0x11, 0xe0)) {
    // Protected Office files and the formats from before 2007 share this box.
    throw new Problem(/x$/.test(extension) ? 'locked' : 'unsupported');
  } else {
    const text = decode(data);
    if (/^\s*\{\\rtf/.test(text)) {
      kind = 'RTF';
      out.add(rich(text));
    } else if (
      /^x?html?$/.test(extension) ||
      /^\s*<(!doctype html|html)/i.test(text)
    ) {
      kind = 'HTML';
      out.add(web(new DOMParser().parseFromString(text, 'text/html')));
    } else {
      out.add(text);
    }
  }
  const text = tidy(out.text);
  if (!text && pictures.length === 0) {
    throw new Problem('noText');
  }
  return {
    kind,
    pages,
    pictures,
    text: text.slice(0, limit),
    cut: out.full || text.length > limit,
  };
};

const tell = message =>
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));
let waiting = [];
window.reader = {
  begin() {
    waiting = [];
  },
  chunk(base64) {
    waiting.push(bytesOf(base64));
  },
  async finish(id, name, limit, wantPictures) {
    const data = new Uint8Array(
      waiting.reduce((sum, part) => sum + part.length, 0),
    );
    let at = 0;
    for (const part of waiting) {
      data.set(part, at);
      at += part.length;
    }
    waiting = [];
    try {
      tell({id, ...(await readBytes(data, name, limit, wantPictures))});
    } catch (error) {
      tell({id, problem: error?.kind ?? 'failed', detail: String(error)});
    }
  },
};
tell({ready: true});
