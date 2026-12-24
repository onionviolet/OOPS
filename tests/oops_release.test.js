import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OOPS_RELEASE, releaseName} from '../src/game_version.js';

test('the release number and date a player sees match the top of What\u2019s new', () => {
    assert.ok(Number.isInteger(OOPS_RELEASE.number) && OOPS_RELEASE.number > 0);
    assert.equal(releaseName(), `OOPS Release ${OOPS_RELEASE.number} · ${OOPS_RELEASE.date}`);
    const page = readFileSync(new URL('../changelog.html', import.meta.url), 'utf8');
    assert.equal(page.match(/<h2[^>]*>([^<]+)<\/h2>/)[1], releaseName(), 'newest release first');
    const notes = page.split('<h2')[1];
    assert.ok((notes.match(/<ul class="try">[\s\S]*?<\/ul>/)?.[0].match(/<li>/g) || []).length <= 5, 'at most five things to try');
});

test('the What\u2019s new link on the title page takes the page\u2019s own colour at every window size', () => {
    const css = readFileSync(new URL('../styles/workspace.css', import.meta.url), 'utf8');
    const before = css.slice(0, css.indexOf('#loading_screen_version_info a {color:inherit;}'));
    assert.ok(before.length < css.length);
    assert.equal((before.match(/\{/g) || []).length, (before.match(/\}/g) || []).length, 'the rule sits outside every window-size block');
});
