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
const receipt = join(root, 'docs/representations/evidence/atlas-people-descriptions-2026-12-26');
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
    const seenAt = [];
    for (const [width, height] of [[1440, 900], [1366, 768], [390, 844]]) {
        const page = await browser.newPage({viewport: {width, height}});
        page.setDefaultTimeout(45000);
        const errors = []; page.on('pageerror', error => errors.push(error.message));
        const record = page.locator('.reader-person-record');
        const shot = name => page.screenshot({path: join(shots, `${name}-${width}.png`)});
        // On a phone the open page covers the list, so go back to it first.
        const toList = async () => {const back = page.locator('.desk-back'); if (await back.isVisible()) await back.click();};
        const open = async person => {
            const started = Date.now(); await toList();
            await page.getByRole('searchbox', {name: 'Find a person', exact: true}).fill(person.label);
            await page.locator(`.desk-rows a[data-id="${person.id}"]`).click();
            await record.getByRole('heading', {name: person.label, exact: true}).waitFor();
            return Date.now() - started;
        };
        const heading = name => record.getByRole('heading', {name, exact: false}).first().waitFor();
        await page.goto(base + '/classic#world/twi');
        const views = page.getByRole('navigation', {name: 'Views'});
        await views.getByRole('button', {name: 'People', exact: true}).waitFor();
        // At most six doors into a world, then one fold.
        const doors = await views.locator(':scope > button').allInnerTexts();
        assert.ok(doors.length <= 6, doors.join()); assert.equal(await views.locator(':scope > details').count(), 1);
        await page.getByRole('searchbox', {name: 'Find a person', exact: true}).waitFor();
        const leadMs = await open(lead);
        await shot('lead');
        for (const name of ['Role', 'Looks', 'Traits', 'Who they know']) await heading(name);
        await record.getByRole('heading', {name: /^Looks/}).scrollIntoViewIfNeeded();
        await shot('lead-looks');
        // Chapters show in plain words. The exact reference is one switch away.
        assert.match(await record.innerText(), /Book \d+, chapter \d+/); assert.doesNotMatch(await record.innerText(), /en b\d+ c\d+ p\d+/);
        await page.getByRole('checkbox', {name: 'Exact sources'}).check();
        assert.match(await record.innerText(), /[SI] · (Shown|Inference) · en b\d+ c\d+ p\d+/);
        await page.getByRole('checkbox', {name: 'Exact sources'}).uncheck();
        await record.locator('.record-behind > summary').click();
        await record.locator('.record-behind summary').filter({hasText: 'Source references'}).click();
        assert.match(await record.innerText(), /Prominence: Lead/);
        // The closed remainder builds on opening.
        const more = record.locator('details.reader-more > summary').filter({hasText: /more looks$/});
        const before = await record.locator('li').count();
        await more.click();
        await page.waitForFunction(n => document.querySelectorAll('.reader-person-record li').length > n, before);
        const minorMs = await open(minor);
        await shot('minor');
        await record.locator('.record-behind > summary').click();
        await record.locator('.record-behind summary').filter({hasText: 'Source references'}).click();
        assert.match(await record.innerText(), /Prominence: Minor/);
        await record.getByRole('heading', {name: /^Who they know/}).scrollIntoViewIfNeeded();
        const statements = record.locator('.reader-person-ties li details').first();
        await statements.locator('summary').first().click();
        await statements.locator('li small[data-soft]').first().waitFor();
        assert.match(await statements.innerText(), /Book \d+, chapter \d+/);
        await shot('minor-ties');
        const tie = record.locator('.reader-person-ties a').first();
        const target = await tie.innerText();
        await tie.click();
        await record.getByRole('heading', {name: target, exact: true}).waitFor();
        const tieHref = await page.evaluate(() => location.hash);
        assert.match(tieHref, /^#world\/twi\/people\//);
        await shot('followed-tie');
        // "Read to" is remembered, hides later people, and says why a later person's page is closed.
        await toList();
        const total = await page.locator('.desk-bar [role=status]').innerText();
        await page.getByRole('combobox', {name: 'Book you have read to'}).selectOption('1');
        await page.getByRole('spinbutton', {name: 'Chapter you have read to'}).waitFor();
        await page.getByRole('spinbutton', {name: 'Chapter you have read to'}).fill('2');
        await page.getByRole('spinbutton', {name: 'Chapter you have read to'}).press('Enter');
        const number = text => Number(text.replace(/\D/g, ''));
        await page.waitForFunction(() => document.querySelector('.read-to input')?.value === '2');
        await page.reload();
        await page.locator('.desk').waitFor(); await toList();
        await page.getByRole('combobox', {name: 'Book you have read to'}).waitFor();
        await page.getByRole('searchbox', {name: 'Find a person', exact: true}).fill('');
        const early = await page.locator('.desk-bar [role=status]').innerText();
        assert.ok(number(early) > 0 && number(early) < people.size, early);
        assert.doesNotMatch(await page.locator('.desk').innerText(), /Book (?:[2-9]|1\d), chapter|Book 1, chapter (?:[3-9]|\d\d)/);
        await shot('read-to-chapter-2');
        await page.getByRole('combobox', {name: 'Book you have read to'}).selectOption('');
        await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith('oops-atlas:read-to:')));
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        const layout = await record.evaluate(node => ({recordWidth: Math.round(node.getBoundingClientRect().width), copyPx: getComputedStyle(node).fontSize}));
        assert.equal(overflow, false); assert.deepEqual(errors, []);
        seenAt.push({viewport: `${width}x${height}`, doors, leadMs, minorMs, tieHref, searched: total, readToChapter2: early, horizontalOverflow: overflow, ...layout, pageErrors: errors.length});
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
        twiDigest: {bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')}, worlds, lead: counts(lead), minor: counts(minor), views: seenAt};
    writeFileSync(join(receipt, 'proof.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
} finally {
    if (server?.exitCode === null && server.signalCode === null) {const exited = once(server, 'exit'); server.kill(); await exited;}
    await browser?.close();
}
