import {readSnapshot,snapshotReaders} from './build.mjs';
// Schema 1.6 character descriptions, reached from the normal Atlas entry at both desktop sizes.
// Needs a snapshot built over the private reader folders; ATLAS_READER_ROOT may point at the checkout that holds them.
// Screenshots show reader output, so they stay in gitignored work/. Only counts and ids are committed.
import assert from 'node:assert/strict';
import {spawn, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchChrome} from '../../scripts/perf/lib.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const shots = join(root, 'work/atlas-people-descriptions');
const receipt = join(root, 'docs/representations/evidence/atlas-people-descriptions-2026-11-30');
mkdirSync(shots, {recursive: true}); mkdirSync(receipt, {recursive: true});
const digestFile = join(snapshotReaders(readSnapshot()),'twi.json');
const bytes = readFileSync(digestFile), digest = JSON.parse(bytes);
const people = new Map(digest.entities.filter(e => e.col === 'people').map(e => [e.id, e]));
const lead = people.get('twi.person.erin-solstice'), minor = people.get('twi.person.beycalt');
assert.ok(lead?.prominence.lead && lead.looks.length && lead.traits.length);
assert.ok(minor && !minor.prominence.lead && !minor.prominence.recurring && minor.looks.length && minor.relations.length);

let server, browser;
try {
    const env = {...process.env, ATLAS_PORT: '0'};
    delete env.ATLAS_REBUILD; delete env.ATLAS_SNAPSHOT;
    server = spawn(process.execPath, ['prototypes/world-atlas/serve.mjs'], {cwd: root, env, stdio: ['ignore', 'pipe', 'inherit']});
    const base = await new Promise((ok, fail) => {
        server.once('error', fail); server.once('exit', code => fail(Error('Atlas exited ' + code)));
        server.stdout.setEncoding('utf8').on('data', text => {const m = text.match(/http:\/\/127\.0\.0\.1:\d+/); if (m) ok(m[0]);});
    });
    browser = await launchChrome();
    const views = [];
    for (const [width, height] of [[1920, 1080], [1280, 800]]) {
        const page = await browser.newPage({viewport: {width, height}});
        page.setDefaultTimeout(120000);
        const errors = []; page.on('pageerror', error => errors.push(error.message));
        const record = page.locator('.reader-person-record');
        const shot = name => page.screenshot({path: join(shots, `${name}-${width}.png`)});
        const open = async (query, person) => {
            const started = Date.now();
            await page.getByRole('searchbox', {name: 'Find a record', exact: true}).fill(query);
            await page.getByRole('button', {name: new RegExp(`^${person.label} · `)}).first().click();
            await record.getByRole('heading', {name: person.label, exact: true}).waitFor();
            return Date.now() - started;
        };
        await page.goto(base + '/');
        await page.getByRole('searchbox', {name: 'Find a record', exact: true}).fill('Wandering Inn');
        await page.getByRole('button', {name: 'The Wandering Inn', exact: true}).first().click();
        await page.getByRole('navigation', {name: 'Views'}).getByRole('button', {name: 'People', exact: true}).click();
        await page.waitForURL('**/#world/twi/people');
        await page.getByRole('searchbox', {name: 'Find a record', exact: true}).waitFor();
        const leadMs = await open('erin solstice', lead);
        await shot('lead');
        for (const heading of [/^Role · /, /^Looks · /, /^Traits · /, /^Ties · /]) await record.getByRole('heading', {name: heading}).waitFor();
        await record.getByRole('heading', {name: /^Looks · /}).scrollIntoViewIfNeeded();
        await shot('lead-looks');
        const looksText = await record.innerText();
        assert.match(looksText, /Prominence: Lead/);
        assert.match(looksText, /[SI] · (Shown|Inference) · en b\d+ c\d+ p\d+/);
        // The closed remainder builds on opening.
        const more = record.locator('details.reader-more > summary').filter({hasText: /more looks$/});
        const before = await record.locator('li').count();
        await more.click();
        await page.waitForFunction(n => document.querySelectorAll('.reader-person-record li').length > n, before);
        const minorMs = await open(minor.label.toLowerCase(), minor);
        await shot('minor');
        assert.match(await record.innerText(), /Prominence: Minor/);
        await record.getByRole('heading', {name: /^Ties · /}).scrollIntoViewIfNeeded();
        const statements = record.locator('.reader-person-ties li details').first();
        await statements.locator('summary').first().click();
        await statements.locator('li small').first().waitFor();
        assert.match(await statements.innerText(), /[STIU] · .* · en b\d+ c\d+ p\d+/);
        await shot('minor-ties');
        const tie = record.locator('.reader-person-ties a').first();
        const target = await tie.innerText();
        await tie.click();
        await record.getByRole('heading', {name: target, exact: true}).waitFor();
        const tieHref = await page.evaluate(() => location.hash);
        assert.match(tieHref, /^#world\/twi\/people\//);
        await shot('followed-tie');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        const mapScale = await page.getByRole('status', {name: 'Map scale'}).innerText();
        const layout = await record.evaluate(node => ({recordWidth: Math.round(node.getBoundingClientRect().width), copyPx: getComputedStyle(node).fontSize}));
        assert.equal(overflow, false); assert.deepEqual(errors, []);
        views.push({viewport: `${width}x${height}`, leadMs, minorMs, tieHref, horizontalOverflow: overflow, mapScale, ...layout, pageErrors: errors.length});
        await page.close();
    }
    const counts = person => ({id: person.id, prominence: person.prominence, roles: person.roles?.length || 0,
        looks: person.looks?.length || 0, traits: person.traits?.length || 0, ties: new Set(person.relations.map(r => r.with)).size});
    const worlds = {};
    for (const world of ['twi', 'ph', 'thr', 'hwfwm', 'rg']) {
        try {
            const d = JSON.parse(readFileSync(join(snapshotReaders(readSnapshot()),world+'.json')));
            worlds[world] = {people: d.entities.filter(e => e.col === 'people').length,
                described: d.entities.filter(e => e.col === 'people' && e.prominence).length, peopleV16: d.peopleV16 || null};
        } catch {worlds[world] = null;}
    }
    const result = {scope: 'agent-verified, not human-reviewed. Normal Atlas entry on a fresh local origin; real private v16 rows; screenshots kept in gitignored work/',
        commit: execFileSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim(),
        twiDigest: {bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')}, worlds, lead: counts(lead), minor: counts(minor), views};
    writeFileSync(join(receipt, 'proof.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
} finally {
    if (server?.exitCode === null && server.signalCode === null) {const exited = once(server, 'exit'); server.kill(); await exited;}
    await browser?.close();
}
