const EXTENSIONS: Record<string, string> = {
  javascript: 'js',
  js: 'js',
  jsx: 'jsx',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  python: 'py',
  py: 'py',
  kotlin: 'kt',
  java: 'java',
  html: 'html',
  css: 'css',
  json: 'json',
  bash: 'sh',
  sh: 'sh',
  sql: 'sql',
  yaml: 'yml',
  xml: 'xml',
  markdown: 'md',
};

/** One code block alone becomes that file; anything else is kept as a note. */
export function draftFromMessage(
  text: string,
  now = new Date(),
): {path: string; content: string} {
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(part => String(part).padStart(2, '0'))
    .join('-');
  const blocks = [...text.matchAll(/^```([\w+#-]*)[^\n]*\n([\s\S]*?)^```/gm)];
  if (blocks.length === 1) {
    const extension = EXTENSIONS[blocks[0][1].toLowerCase()] ?? 'txt';
    return {path: `aster/${day}.${extension}`, content: blocks[0][2]};
  }
  return {path: `notes/aster-${day}.md`, content: `${text.trimEnd()}\n`};
}
