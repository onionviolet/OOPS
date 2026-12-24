// A throwaway copy of the local game for one idea. Every visit gets its own host
// name, so the browser gives it empty storage: the author's saves are not reachable.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {existsSync, readFileSync} from 'node:fs';
import {join, resolve, extname, sep} from 'node:path';

const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
    '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml', '.webp':'image/webp', '.woff2':'font/woff2', '.ico':'image/x-icon'};
// Only what the page loads. Private folders and dot files are never served.
const allowed = /^(?:index\.html|style\.css|(?:assets|dist|src|styles|resources)\/.+)$/;

export function gameFile(root, pathname) {
    let path;
    try { path = decodeURIComponent(pathname).replace(/^\/+/, '') || 'index.html'; } catch { return null; }
    if (!allowed.test(path) || path.includes('\\') || path.split('/').some(part => part.startsWith('.') || !part)) return null;
    const file = resolve(root, path);
    return file.startsWith(resolve(root) + sep) ? file : null;
}
// A prepared save is private: either the stored text or an exported game file.
export function startSave(starts, idea) {
    const file = join(starts, idea + '.json');
    if (!/^idea-\d{4}$/.test(idea) || !existsSync(file)) return null;
    let text = readFileSync(file, 'utf8').trim();
    if (text.startsWith('YAIR-UTF8-1:')) text = Buffer.from(text.slice(12), 'base64').toString('utf8');
    JSON.parse(text);
    return text;
}
function startPage(save, to) {
    const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
    return '<!doctype html><meta charset="utf-8"><title>Opening a disposable copy</title><p>Opening a disposable copy.</p><script>' +
        'if(!localStorage.getItem("save data"))localStorage.setItem("save data",' + json(save) + ');location.replace(' + json(to) + ');</script>';
}
export function createGameServer({root, starts}) {
    return createServer(async (req, res) => {
        try {
            const port = req.socket.localPort;
            // A foreign page cannot reach these files by pointing its own name here.
            if (req.method !== 'GET' || !new RegExp('^(?:atlas-[a-f0-9]+\\.localhost|127\\.0\\.0\\.1):' + port + '$').test(req.headers.host || ''))
                return res.writeHead(403).end();
            const url = new URL(req.url, 'http://localhost');
            if (url.pathname === '/__idea_start') {
                const save = startSave(starts, url.searchParams.get('idea') || '');
                const atlas = Number(url.searchParams.get('atlas_port')) || 4178;
                if (!save) return res.writeHead(404).end();
                return res.writeHead(200, {'Content-Type':types['.html'], 'Cache-Control':'no-store'})
                    .end(startPage(save, '/?ideas=1&atlas_port=' + atlas));
            }
            const file = gameFile(root, url.pathname);
            if (!file || !existsSync(file)) return res.writeHead(404).end();
            res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store'})
                .end(await readFile(file));
        } catch { res.writeHead(404).end(); }
    });
}
export function visitUrl(gamePort, atlasPort, idea, prepared, token = randomBytes(6).toString('hex')) {
    const origin = 'http://atlas-' + token + '.localhost:' + gamePort;
    return prepared ? origin + '/__idea_start?idea=' + idea + '&atlas_port=' + atlasPort
        : origin + '/?ideas=1&atlas_port=' + atlasPort;
}
