import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLogFollow} from '../src/ui/log_follow.js';

// A scroll box with the two things the browser does on its own: it never fires a scroll event
// when the box shrinks, and it reports the new size to the observer only later.
function rig() {
    let onScroll, onResize, top = 0;
    const box = {clientWidth: 400, clientHeight: 800, scrollHeight: 2000,
        get scrollTop() { return top; },
        set scrollTop(v) { top = Math.max(0, Math.min(v, this.scrollHeight - this.clientHeight)); },
        addEventListener: (_, fn) => { onScroll = fn; }};
    class Observer { constructor(fn) { onResize = fn; } observe() {} }
    const follow = createLogFollow(box, {ResizeObserver: Observer});
    const scrollTo = v => { box.scrollTop = v; onScroll(); };
    const gap = () => box.scrollHeight - box.scrollTop - box.clientHeight;
    return {box, follow, scrollTo, gap, resize: (w, h) => { box.clientWidth = w; box.clientHeight = h; }, observe: () => onResize()};
}

test('a follower stays on the newest line when the box shrinks', () => {
    const {follow, scrollTo, gap, resize, observe} = rig();
    scrollTo(1200);
    resize(400, 660);
    assert.equal(follow.following(), true, 'a line written before the observer runs still follows');
    observe();
    assert.equal(gap(), 0);
    assert.equal(follow.following(), true);
});

test('a reader who scrolled up is not moved by a size change', () => {
    const {box, follow, scrollTo, resize, observe} = rig();
    scrollTo(1200);
    scrollTo(500);
    for(const [w, h] of [[400, 660], [300, 500], [400, 800]]) {
        resize(w, h);
        assert.equal(follow.following(), false);
        observe();
        assert.equal(box.scrollTop, 500);
    }
});

test('the browser re-snapping ahead of the observer does not end following', () => {
    const {gap, scrollTo, resize, observe} = rig();
    scrollTo(1200);
    resize(400, 660);
    scrollTo(900);
    observe();
    assert.equal(gap(), 0);
});

test('the game jumping to the newest line counts even as the box changes', () => {
    const {box, follow, scrollTo, gap, resize, observe} = rig();
    scrollTo(1200);
    scrollTo(500);
    follow.toNewest();
    resize(400, 660);
    observe();
    assert.equal(gap(), 0);
    box.scrollHeight = 2100;
    assert.equal(follow.following(), false, 'until the next jump the new lines are unread');
});

test('a hidden log keeps its answer and follows again when shown', () => {
    const {gap, scrollTo, resize, observe, box} = rig();
    scrollTo(1200);
    resize(0, 0); observe();
    box.scrollHeight = 2600;
    resize(400, 800); observe();
    assert.equal(gap(), 0);
});

test('Reports asks the tracker rather than bare geometry', () => {
    const display = readFileSync(new URL('../src/display.js', import.meta.url), 'utf8');
    assert.match(display, /createLogFollow\(message_log\)/);
    assert.match(display, /return log_follow \? log_follow\.following\(\) : true;/);
});
