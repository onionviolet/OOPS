// Reader feedback inbox: the return half of the Atlas reading loop (READER_REDESIGN_PROPOSAL, 2026-12-11). A person in the Atlas, or an agent
// through scripts/atlas/reader_feedback.mjs, files a correction, a question, a missing-row note or a re-read request against a book, a shard and
// a locator. Packets are immutable and content-addressed (the reading-handoffs pattern); status lives in `<id>.status.json` sidecars, so history
// is never rewritten. Consumer: scripts/lead_run/feedback_queue.mjs. A re-read costs money, so a re-read packet is a proposal until Weibao says go.
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const FEEDBACK_SCHEMA = 'atlas-reader-feedback/1';
export const FEEDBACK_KINDS = Object.freeze(['correction', 'missing', 'question', 'reread', 'praise']);
export const FEEDBACK_STATUS = Object.freeze(['open', 'accepted', 'done', 'declined']);
export const PASS_NAMES = Object.freeze(['census', 'scenes', 'rules', 'people', 'texture', 'story', 'dossier']);
export const feedbackDir = () => process.env.ATLAS_FEEDBACK || fileURLToPath(new URL('../../work/atlas-reader-feedback/', import.meta.url));

const LIMITS = {body: 2000, locator: 80, item: 200, key: 40, prefix: 40, by: 60};
const text = (v, max) => typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null;

/** Validate and normalize a packet; throws with a reason a person can act on. Source text never belongs in a packet. */
export function preparePacket(input, {now = new Date()} = {}) {
    const kind = FEEDBACK_KINDS.includes(input?.kind) ? input.kind : null;
    if (!kind) throw new Error(`kind must be one of ${FEEDBACK_KINDS.join(', ')}`);
    const key = text(input.key, LIMITS.key);
    if (!key || !/^[a-z0-9]+$/.test(key)) throw new Error('key must be a registry book key such as lotm2');
    const body = text(input.body, LIMITS.body);
    if (!body) throw new Error(`body is required (at most ${LIMITS.body} characters)`);
    const pass = input.pass == null ? null : PASS_NAMES.includes(input.pass) ? input.pass : (() => { throw new Error(`pass must be one of ${PASS_NAMES.join(', ')}`); })();
    // Every packet names who filed it; nothing defaults to Weibao, so an agent or another person is never recorded as him.
    const name = text(input.author?.name, LIMITS.by);
    if (!['agent', 'human'].includes(input.author?.type) || !name) throw new Error('author needs a type (human or agent) and a name');
    const author = {type: input.author.type, name};
    const optional = (v, max) => v == null ? null : text(v, max) ?? (() => { throw new Error('a field is empty or too long'); })();
    return {schema: FEEDBACK_SCHEMA, kind, key, pass, prefix: optional(input.prefix, LIMITS.prefix), locator: optional(input.locator, LIMITS.locator),
        item: optional(input.item, LIMITS.item), body, author, createdAt: now.toISOString()};
}

export const packetId = packet => createHash('sha256').update(JSON.stringify({...packet, createdAt: undefined})).digest('hex').slice(0, 16);

/** Save a packet; the same feedback filed twice keeps one file. */
export function saveFeedback(input, {dir = feedbackDir(), now} = {}) {
    const packet = preparePacket(input, {now}), id = packetId(packet), path = join(dir, `${id}.json`);
    mkdirSync(dir, {recursive: true});
    if (!existsSync(path)) writeFileSync(path, JSON.stringify(packet, null, 1) + '\n', {flag: 'wx'});
    return {id, ...JSON.parse(readFileSync(path, 'utf8'))};
}

/** Append a status change as a new sidecar entry; packets themselves never change. */
export function setStatus(id, status, {note = null, by = null, dir = feedbackDir(), now = new Date()} = {}) {
    if (!by || typeof by !== 'string') throw new Error('status changes need `by`: who settled it');
    if (!FEEDBACK_STATUS.includes(status)) throw new Error(`status must be one of ${FEEDBACK_STATUS.join(', ')}`);
    if (!/^[0-9a-f]{16}$/.test(id) || !existsSync(join(dir, `${id}.json`))) throw new Error(`no feedback packet ${id}`);
    const path = join(dir, `${id}.status.json`), history = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
    history.push({status, note: note ? String(note).slice(0, 500) : null, by, at: now.toISOString()});
    writeFileSync(path, JSON.stringify(history, null, 1) + '\n');
    return history;
}

/** Every packet with its current status, newest first; filter by book key or status. */
export function listFeedback({dir = feedbackDir(), key = null, status = null} = {}) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter(f => /^[0-9a-f]{16}\.json$/.test(f)).map(f => {
        const id = f.slice(0, 16), packet = JSON.parse(readFileSync(join(dir, f), 'utf8'));
        const sidecar = join(dir, `${id}.status.json`), history = existsSync(sidecar) ? JSON.parse(readFileSync(sidecar, 'utf8')) : [];
        return {id, ...packet, status: history.at(-1)?.status || 'open', history};
    }).filter(p => (!key || p.key === key) && (!status || p.status === status))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
