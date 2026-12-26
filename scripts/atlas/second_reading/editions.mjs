// Text files for an original-language edition that is on the shelf but not in books.json. Reads the EPUB, writes only under .local/atlas-1226/pipeline/editions/.
//   node scripts/atlas/second_reading/editions.mjs coizh
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {ORIGINALS, dataRoot, sha} from './packs.mjs';

const COI = 'f76f8c412e2f18cf3ce0177c99064231cbafd2ae31394bbf6cdd39a86a5e2b37';
const SOURCES = {coizh: {sha256: COI, file: join(homedir(), `.local/share/source-platform/library/${COI}/annas-795400888b00a135864b5a6822af3f6e.epub`), ncx: 'OPS/fb.ncx', base: 'OPS/'}};
const clean = s => s.replace(/<[^>]+>/g, '').replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** Contents list -> volumes and chapters in reading order. A volume is an entry named 第N卷; a chapter is one named 第N章. */
export function contents(ncx) {
    const vols = [], chapters = [], other = [];
    for (const m of ncx.matchAll(/<navLabel>\s*<text>([^<]*)<\/text>\s*<\/navLabel>\s*<content src="([^"#]+)/g)) {
        const label = clean(m[1]);
        if (/^第[^章]{1,6}[卷部]/.test(label)) vols.push({title: label, from: chapters.length + 1});
        else if (/^第.{1,12}章/.test(label)) chapters.push({n: chapters.length + 1, title: label, member: m[2]});
        else other.push(label);
    }
    return {parts: vols.map((v, i) => ({title: v.title, from: v.from, to: (vols[i + 1]?.from ?? chapters.length + 1) - 1})).filter(v => v.to >= v.from), chapters, other};
}
export function paragraphs(xhtml, title) {
    const all = [...xhtml.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(m => clean(m[1])).filter(Boolean);
    return all[0] === title ? all.slice(1) : all;
}
export function makeEdition(key) {
    const s = SOURCES[key], out = join(dataRoot, ORIGINALS[key].dir);
    if (!existsSync(s.file)) throw new Error(`${key}: the file is not on this machine`);
    if (sha(readFileSync(s.file)) !== s.sha256) throw new Error(`${key}: the file has changed since it was chosen`);
    const get = m => execFileSync('unzip', ['-p', s.file, m], {maxBuffer: 64 << 20}).toString('utf8');
    const {parts, chapters, other} = contents(get(s.ncx));
    mkdirSync(out, {recursive: true});
    let empty = 0;
    for (let i = 0; i < chapters.length; i += 10) {
        const group = chapters.slice(i, i + 10), pad = n => String(n).padStart(4, '0');
        const text = group.map(c => { const ps = paragraphs(get(s.base + c.member), c.title); if (!ps.length) empty++;
            return `=== 第${c.n}章 ${c.title}\n${ps.map((p, k) => `p${k + 1}: ${p}`).join('\n')}`; }).join('\n\n');
        writeFileSync(join(out, `shard_${key}_ch${pad(group[0].n)}-${pad(group.at(-1).n)}.txt`), text + '\n');
    }
    writeFileSync(join(out, 'parts.json'), JSON.stringify({source: s.sha256, parts, skipped: other, note: 'Chapters are counted straight through; the printed number is kept in each heading.'}, null, 1) + '\n');
    return {key, chapters: chapters.length, parts, other, empty};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(makeEdition(process.argv[2] || 'coizh'), null, 1));
