// node tests/shop_room_browser.mjs [PICTURES_DIR]
// Can you see the goods when a shop opens? Real presses, from a visit with plenty of news waiting, at five sizes.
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
const save = JSON.stringify(life);
const built = await esbuild.build({absWorkingDir: root, stdin: {contents: 'import "./src/main.js"; import "./src/ui/upstream_data_viewer.js";', resolveDir: root, sourcefile: 'browser-entry.js'},
    bundle: true, minify: true, platform: 'browser', target: 'es2022', format: 'esm', write: false, outfile: path.join(root, 'dist/bundle.js'), logLevel: 'error'});
const bundle = Buffer.from(built.outputFiles.find(f => f.path.endsWith('.js')).contents);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp'};

// The least that has to be in sight: rows of goods, with the button that buys them.
const sizes = [[1440, 900, 10], [1280, 800, 8], [768, 1024, 8], [390, 844, 4], [390, 667, 3]];
const browser = await launchChrome(), failures = [];
try {
    for (const [width, height, least] of sizes) {
        const size = `${width}x${height}`, errors = [];
        const context = await browser.newContext({viewport: {width, height}, serviceWorkers: 'block'});
        await context.route('**/*', route => {
            const url = new URL(route.request().url()), name = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname), file = path.join(root, name);
            if (url.hostname !== '127.0.0.1') return route.abort();
            if (name === '/dist/bundle.js') return route.fulfill({contentType: 'text/javascript', body: bundle});
            if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) return route.fulfill({status: 404, body: ''});
            return route.fulfill({contentType: types[path.extname(file)] || 'application/octet-stream', body: readFileSync(file)});
        });
        await context.addInitScript(raw => { if (!localStorage.getItem('save data')) localStorage.setItem('save data', raw); }, save);
        const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(20000);
        const shown = locator => locator.locator('visible=true').first();
        const picture = async name => { if (pictures) await page.screenshot({path: path.join(pictures, `${name}-${size}.png`)}); };
        const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', size, what); if (!ok) failures.push(`${size}: ${what}`); };
        // In sight: nothing in front of it at its top, middle and bottom.
        const inSight = selector => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(e => {
            const b = e.getBoundingClientRect();
            return b.height > 8 && [b.top + 3, b.top + b.height / 2, b.bottom - 3].every(y => e.contains(document.elementFromPoint(b.left + Math.min(24, b.width / 2), y)));
        }).length, selector);

        await page.goto('http://127.0.0.1:8799/?test_hooks=1');
        const play = page.locator('#loading_screen_play_button'); await play.waitFor({state: 'visible', timeout: 120000});
        await page.evaluate(() => window.simulationTestHooks?.pause()); await play.click({timeout: 60000});
        await page.waitForTimeout(1500); await advanceGameMinutes(page, 1); await page.waitForTimeout(1200);
        check(await page.locator('#return_panel').isVisible(), 'the news is up when you come back');
        await shown(page.locator('button').filter({hasText: /^\W*Dunstan/})).click();
        await shown(page.getByRole('button', {name: 'Talk with Dunstan'})).click();
        await shown(page.locator('.dialogue_trade')).click();
        await page.waitForFunction(() => document.getElementById('main_content').dataset.centerTask === 'trade');
        await page.mouse.move(1, 1); await page.waitForTimeout(900); await picture('shop');
        const rows = await inSight('#trader_inventory_div > *');
        check(rows >= least, `${rows} rows of goods in sight, at least ${least} wanted`);
        check(await inSight('#accept_trade_button, #trade_control_div button') > 0, 'Accept is in sight with them');
        const news = page.locator('#return_digest');
        await news.scrollIntoViewIfNeeded(); check(await news.isVisible() && /while you were away/i.test(await news.innerText()), 'the news can still be read in Reports');

        // By keyboard: the row you are on is in sight, and Enter picks it.
        const goods = page.locator('#trader_inventory_div > [data-trader_item]'), row = goods.nth(Math.min(6, await goods.count() - 1));
        await row.focus(); await page.waitForTimeout(400);
        check(await row.evaluate(e => { const b = e.getBoundingClientRect(); return e === document.activeElement && e.contains(document.elementFromPoint(b.left + 24, b.top + b.height / 2)); }), 'a row further down comes into sight when focused');
        const offer = () => page.locator('#trade_control_div').innerText(), empty = await offer();
        await page.keyboard.press('Enter'); await page.waitForTimeout(500);
        check(await offer() !== empty, 'Enter picks it'); await picture('picked');
        check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing runs off the side');
        check(!errors.length, `no page errors ${errors.slice(0, 2).join(' | ')}`);
        await context.close();
    }
} finally { await browser.close().catch(() => {}); }
assert.deepEqual(failures, []);
