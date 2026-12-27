/** Serves the two deeper views, /arcs and /shoes. Mount beside trailRoute: const answer = deepRoute(req, url); if (answer) ...
 *  The reading itself is asked of trailRoute, so there is one place that applies the chapter limit (view.mjs),
 *  and this file can only make that answer smaller. */
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {trailRoute} from './trail-routes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const html = 'text/html; charset=utf-8', css = 'text/css; charset=utf-8', script = 'text/javascript; charset=utf-8';
const FILES = {
    '/arcs': ['arcs.html', html], '/arcs.css': ['arcs.css', css], '/arcs.mjs': ['arcs.mjs', script],
    '/arcs-shared.mjs': ['arcs-shared.mjs', script], '/arcs-shape.mjs': ['arcs-shape.mjs', script],
    '/shoes': ['shoes.html', html], '/shoes.css': ['shoes.css', css], '/shoes.mjs': ['shoes.mjs', script],
    '/shoes-then.mjs': ['shoes-then.mjs', script],
};
const DATA = '/data/deep/';
const COMMON = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'};
const answer = (status, body, type) => ({status, headers: {...COMMON, 'Content-Type': type}, body});
const json = (status, value) => answer(status, JSON.stringify(value), 'application/json; charset=utf-8');
const pick = (item, fields) => Object.fromEntries(fields.filter(field => item[field] !== undefined).map(field => [field, item[field]]));

/** Named fields only: anything new in a reading stays out until it is added here on purpose. */
function trim(seen) {
    return {
        ...pick(seen, ['book', 'world', 'volume', 'title', 'limit', 'parts', 'questions']),
        people: seen.people.map(person => pick(person, ['id', 'name', 'first', 'line', 'after', 'lineAfter', 'nameAfter'])),
        events: seen.events.map(event => ({
            ...pick(event, ['id', 'at', 'title', 'what', 'teaser', 'askedFrom']),
            roles: event.roles.map(role => pick(role, ['who', 'role', 'did', 'knew', 'knewAt', 'gap', 'gapAt', 'at'])),
            hints: event.hints.map(hint => pick(hint, ['at', 'kind', 'firstRead', 'secondRead', 'sure'])),
        })),
    };
}

export function deepRoute(req, url) {
    const path = url.pathname;
    if (!Object.hasOwn(FILES, path) && !path.startsWith(DATA)) return null;
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, {error: 'Reading only.'});
    if (Object.hasOwn(FILES, path)) return answer(200, readFileSync(join(here, FILES[path][0])), FILES[path][1]);
    const asked = new URL('/data/lore/' + path.slice(DATA.length) + url.search, 'http://127.0.0.1');
    if (!asked.pathname.startsWith('/data/lore/')) return json(404, {error: 'No such book.'});
    const found = trailRoute({method: 'GET'}, asked);
    return found.status === 200 ? json(200, trim(JSON.parse(found.body))) : found;
}
