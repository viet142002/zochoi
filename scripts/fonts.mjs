// Cắt font Fontsource xuống đúng bộ ký tự tiếng Việt và tiếng Anh. Chạy: node scripts/fonts.mjs
import { readFile, writeFile } from 'node:fs/promises';
import subsetFont from 'subset-font';

const ascii = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => 32 + i));
const vowels = [...'aăâeêioôơuưy']
  .flatMap((v) => ['', '\u0300', '\u0301', '\u0303', '\u0309', '\u0323'].map((mark) => (v + mark).normalize('NFC')))
  .join('') + 'đ';
const text = ascii + vowels + vowels.toUpperCase() + '–—‘’“”…·×−₫©\u00A0';

const bricolage = '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque';
const beVietnam = '@fontsource/be-vietnam-pro/files/be-vietnam-pro';
const fonts = ['latin', 'vietnamese'].flatMap((set) => [
  [`${bricolage}-${set}-wght-normal.woff2`, `bricolage-${set}.woff2`],
  ...[400, 600].map((w) => [`${beVietnam}-${set}-${w}-normal.woff2`, `be-vietnam-${set}-${w}.woff2`]),
]);

let total = 0;
for (const [source, target] of fonts) {
  const output = await subsetFont(await readFile(`node_modules/${source}`), text, { targetFormat: 'woff2' });
  await writeFile(`src/assets/fonts/${target}`, output);
  total += output.length;
  console.log(target, output.length);
}
console.log('tổng', total, 'byte');
if (total > 100_000) process.exit(1);
