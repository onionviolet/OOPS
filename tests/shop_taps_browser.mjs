// node tests/shop_taps_browser.mjs [PICTURES_DIR]
// Does a finger get the item it pressed? Real touches on every row of your goods and the merchant's, on an emulated phone:
// the page as it is served, which a phone draws 980 wide and shrinks, and the same page with a viewport line, at full size.
// Runs this folder's source in memory: no build, no port, and a throwaway browser profile.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, readFileSync, statSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import esbuild from 'esbuild';

const {launchChrome, advanceGameMinutes} = createRequire(import.meta.url)('../scripts/ui_helpers.cjs');
const root = path.resolve(import.meta.dirname, '..'), pictures = process.argv[2];
if (pictures) mkdirSync(pictures, {recursive: true});
const life = JSON.parse(readFileSync(path.join(root, 'tests/fixtures/village-watchcraft-ready.json'), 'utf8'));
life.availabilities.trader.villageTrader = 1; // the elder has already pointed you to Dunstan's shop
life.character.money = Math.max(life.character.money, 5000);
// Food and tools carry a Hotkey line, the others don't; one of some and several of others.
for (const [id, count] of [['Fresh bread', 1], ['Rough wood log', 3], ['Old pickaxe', 1], ['Old shovel', 1], ['Rat pelt', 12], ['Wool', 1], ['Glass bottle', 2], ['Tree sap', 1], ['Iron ore', 6], ['Coal', 4]])
    life.inventories.person.main_character[JSON.stringify({id})] ??= {count};
const save = JSON.stringify(life);
const built = await esbuild.build({absWorkingDir: root, stdin: {contents: 'import "./src/main.js"; import "./src/ui/upstream_data_viewer.js";', resolveDir: root, sourcefile: 'browser-entry.js'},
    bundle: true, minify: true, platform: 'browser', target: 'es2022', format: 'esm', write: false, outfile: path.join(root, 'dist/bundle.js'), logLevel: 'error'});
const bundle = Buffer.from(built.outputFiles.find(f => f.path.endsWith('.js')).contents);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp'};

const YOURS = '#inventory_content_div > .character_item_control', THEIRS = '#trader_inventory_div > [data-trader_item]:not([data-vendor-state="unaffordable"])';
const browser = await launchChrome(), failures = [];
try {
    for (const [width, height, line] of [[393, 852, false], [393, 852, true], [360, 780, true]]) {
        const size = `${width}x${height}${line ? '-full-size' : ''}`, errors = [];
        const context = await browser.newContext({viewport: {width, height}, screen: {width, height}, hasTouch: true, isMobile: true, deviceScaleFactor: 3, serviceWorkers: 'block'});
        await context.route('**/*', route => {
            const url = new URL(route.request().url()), name = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname), file = path.join(root, name);
            if (url.hostname !== '127.0.0.1') return route.abort();
            if (name === '/dist/bundle.js') return route.fulfill({contentType: 'text/javascript', body: bundle});
            if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) return route.fulfill({status: 404, body: ''});
            if (line && name === '/index.html') return route.fulfill({contentType: 'text/html', body: readFileSync(file, 'utf8').replace(/<head[^>]*>/, '$&<meta name="viewport" content="width=device-width, initial-scale=1">')});
            return route.fulfill({contentType: types[path.extname(file)] || 'application/octet-stream', body: readFileSync(file)});
        });
        await context.addInitScript(raw => { if (!localStorage.getItem('save data')) localStorage.setItem('save data', raw); }, save);
        const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(20000);
        const shown = locator => locator.locator('visible=true').first();
        const picture = async name => { if (pictures) await page.screenshot({path: path.join(pictures, `${name}-${size}.png`)}); };
        const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', size, what); if (!ok) failures.push(`${size}: ${what}`); };

        await page.goto('http://127.0.0.1:8799/?test_hooks=1');
        const play = page.locator('#loading_screen_play_button'); await play.waitFor({state: 'visible', timeout: 120000});
        await page.evaluate(() => window.simulationTestHooks?.pause()); await play.tap({timeout: 60000});
        await page.waitForTimeout(1500); await advanceGameMinutes(page, 1); await page.waitForTimeout(800);
        check(await page.evaluate(() => matchMedia('(hover: none)').matches), 'the browser says this is a touch screen');
        await shown(page.locator('button').filter({hasText: /^\W*Dunstan/})).tap();
        await shown(page.getByRole('button', {name: 'Talk with Dunstan'})).tap();
        await shown(page.locator('.dialogue_trade')).tap();
        await page.waitForFunction(() => document.getElementById('main_content').dataset.centerTask === 'trade');
        await page.waitForTimeout(900);

        const offer = () => page.locator('#trade_control_div').innerText().then(text => text.replace(/\s+/g, ' '));
        const cancel = async () => { const b = page.locator('#trade_control_div button').filter({hasText: /^\s*Cancel/}).first(); if (await b.isEnabled()) await b.evaluate(b => b.click()); await page.waitForTimeout(60); };
        // You scroll on with a finger before the next row, and let the list come to rest: a phone takes a tap on a gliding list as "stop".
        const cdp = await context.newCDPSession(page), touch = (type, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x: 200, y}]});
        const drag = async () => { await touch('touchStart', height / 2); await touch('touchMove', height / 2 - 40); await page.waitForTimeout(120); await touch('touchMove', height / 2 - 41); await touch('touchEnd'); await page.waitForTimeout(250); };
        const middle = (selector, key) => page.evaluate(([selector, key]) => {
            const row = [...document.querySelectorAll(selector)].find(r => (r.dataset.character_item || r.dataset.trader_item) === key);
            row.scrollIntoView({block: 'center'}); const b = row.getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 2};
        }, [selector, key]);
        // What the open card does to the screen: is all of it in sight, is the pressed row clear of it, and what does it leave under a finger?
        const card = key => page.evaluate(key => {
            const card = [...document.querySelectorAll('.item_tooltip')].find(c => c.checkVisibility({visibilityProperty: true})); if (!card) return null;
            const b = card.getBoundingClientRect(), row = card.closest('[data-character_item],[data-trader_item]'), r = row.getBoundingClientRect();
            return {top: b.top, bottom: b.bottom, mine: (row.dataset.character_item || row.dataset.trader_item) === key, inside: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight,
                clear: b.bottom <= r.top + 1 || b.top >= r.bottom - 1, x: b.right - 20, y: b.top + 14};
        }, key);

        for (const [whose, selector, kind] of [['your goods', YOURS, 'character_item'], ['the merchant’s goods', THEIRS, 'trader_item']]) {
            const rows = await page.evaluate(([selector, kind]) => [...document.querySelectorAll(selector)].filter(r => r.checkVisibility()).map(r => ({key: r.dataset[kind], name: r.querySelector('.item_name').textContent.trim()})), [selector, kind]);
            const missed = [], outside = [], covered = [], through = []; let cards = 0;
            for (const {key, name} of rows) {
                const at = await middle(selector, key); await page.waitForTimeout(40);
                await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(300);
                const picked = await offer(), first = name.replace(/"/g, '').split(/ [(×·]/)[0];
                if (!picked.includes(first) || !/Undo 1/.test(picked)) missed.push(name);
                const seen = await card(key);
                if (seen?.mine) {
                    cards++;
                    if (!seen.inside) outside.push(name);
                    if (!seen.clear) covered.push(name);
                    if (cards === 1) await picture(`card-${kind}`);
                    await page.touchscreen.tap(seen.x, seen.y); await page.waitForTimeout(300);
                    if (await offer() !== picked || await card(key)) through.push(name);
                }
                await cancel(); await drag();
            }
            const list = names => names.length ? `: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''}` : '';
            check(rows.length > 3 && !missed.length, `a tap on the middle of a row picks it, in ${whose} (${rows.length - missed.length} of ${rows.length})${list(missed)}`);
            check(cards > 0 && !outside.length, `the whole card is on the screen (${cards - outside.length} of ${cards})${list(outside)}`);
            check(cards > 0 && !covered.length, `the card leaves the row you pressed in sight (${cards - covered.length} of ${cards})${list(covered)}`);
            check(cards > 0 && !through.length, `a tap on the card only puts it away (${cards - through.length} of ${cards})${list(through)}`);
        }
        // The buttons a row shows only once it is pressed must not come up under the pressing finger, nor sit where you press again.
        const stones = await page.evaluate(() => [...document.querySelectorAll('#trader_inventory_div > [data-trader_item]')].find(r => /Throwing stone/.test(r.textContent)).dataset.trader_item);
        const row = await middle(THEIRS, stones); await page.touchscreen.tap(width * .7, row.y); await page.waitForTimeout(300);
        check(/Buy Throwing stone ×1 /.test(await offer()), 'a first tap further along the row picks one, not five');
        await page.touchscreen.tap(row.x, row.y); await page.waitForTimeout(300); await picture('twice');
        check(/Throwing stone ×2 |Buy 2|Pending Buy 2/.test(await offer()), `a second tap on the same spot picks a second one (${(await offer()).slice(0, 90)})`);
        const keep = page.locator('.trader_item_control[data-finger-row] > [data-shop-lock-key]'), was = await offer(), at = await keep.count() ? await keep.boundingBox() : null, on = await card(stones);
        const big = box => !line || box?.width > 43.5 && box.height > 43.5; // a phone shrinks the page it is served to 0.4, so nothing on it is finger size
        check(at && big(at) && at.y >= on.top && at.y + at.height <= on.bottom, `Keep stands on the card${line ? ' and is big enough for a finger' : ''}`);
        if (at) { await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2); await page.waitForTimeout(300); }
        check(await keep.count() === 1 && await keep.getAttribute('aria-pressed') === 'true' && await offer() === was, 'Keep still keeps, and picks nothing'); await picture('kept');
        await cancel(); await drag();
        const hotkey = page.locator(`${YOURS} .known-item-binding > summary`).locator('visible=true').first();
        await hotkey.evaluate(e => e.scrollIntoView({block: 'center'})); await picture('hotkey');
        const box = await hotkey.boundingBox(); const shrink = await page.evaluate(() => visualViewport.scale); check(big(box), `Hotkey is ${line ? 'big enough for a finger' : 'as big as the page allows'} (${Math.round(box.width * shrink)} by ${Math.round(box.height * shrink)} on the glass)`);
        const before = await offer(); await hotkey.tap(); await page.waitForTimeout(200);
        check(await hotkey.evaluate(e => e.parentElement.open) && await offer() === before, 'Hotkey still opens, and picks nothing');
        // A card too long for its side of the row can be read to its last line, above Keep.
        const long = await page.evaluate(() => [...document.querySelectorAll('#trader_inventory_div > *')].filter(r => !/unaffordable/.test(r.dataset.vendorState)).sort((a, b) => b.querySelector('.item_tooltip').innerText.length - a.querySelector('.item_tooltip').innerText.length)[0]?.dataset.trader_item);
        await page.evaluate(key => [...document.querySelectorAll('#trader_inventory_div > *')].find(r => r.dataset.trader_item === key).scrollIntoView({block: 'center'}), long); await page.waitForTimeout(300);
        const longAt = await page.evaluate(key => { const b = [...document.querySelectorAll('#trader_inventory_div > *')].find(r => r.dataset.trader_item === key).getBoundingClientRect(); return {x: b.left + 60, y: b.top + b.height / 2}; }, long);
        await page.touchscreen.tap(longAt.x, longAt.y); await page.waitForTimeout(400);
        const reading = () => page.evaluate(() => { const c = document.querySelector('.item_tooltip[data-card-placed]'), b = c?.getBoundingClientRect(); return c && {left: c.scrollHeight - c.clientHeight - c.scrollTop, over: c.scrollHeight - c.clientHeight, top: b.top, bottom: b.bottom}; });
        const tall = await reading();
        for (let swipe = 0; tall?.over > 1 && swipe < 5 && (await reading())?.left > 1; swipe++) { const to = tall.top + 60; await touch('touchStart', tall.bottom - 90); for (let y = tall.bottom - 100; y > to; y -= 20) { await touch('touchMove', y); await page.waitForTimeout(16); } await page.waitForTimeout(120); await touch('touchEnd'); await page.waitForTimeout(400); }
        const ended = await reading(); await picture('long');
        check(ended && ended.left <= 1, `a long card reads to its end and stays open (${Math.round(tall?.over ?? -1)} hidden at first, ${Math.round(ended?.left ?? -1)} at the end)`);
        // A keyboard on a tablet still reaches a row's amounts, in the order they are read.
        const reached = await page.evaluate(key => { [...document.querySelectorAll('#trader_inventory_div > *')].find(r => r.dataset.trader_item === key).focus(); return new Promise(done => setTimeout(done, 300)); }, stones).then(async () => {
            const words = []; for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); words.push(await page.evaluate(() => document.activeElement.textContent.trim())); } return words; });
        check(['5', '10', 'all'].every(n => reached.includes(n)) && reached.indexOf('5') < reached.indexOf('10'), `the keyboard reaches 5, 10 and all from the row (${reached.map(w => w.slice(0, 12)).join(', ')})`);
        check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing runs off the side');
        check(!errors.length, `no page errors ${errors.slice(0, 2).join(' | ')}`);
        await context.close();
    }
} finally { await browser.close().catch(() => {}); }
assert.deepEqual(failures, []);
