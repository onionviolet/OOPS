import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {temperatureBand, createTemperatureBand} from '../src/temperature_band.js';

test('a steady reading leaves the mounted text alone and still follows a changed threshold', () => {
    const dom=createDom();
    dom.loadHTML('<html><body></body></html>');
    const band=createTemperatureBand(dom.document);
    const reading={temperature: 2, tolerance: 3, threshold: 5};
    band.update(reading);
    const label=band.node.firstChild.firstChild;
    band.update({...reading});
    assert.ok(label && label===band.node.firstChild.firstChild);
    band.update(null);
    assert.equal(band.node.hidden,true);
    band.update(reading);
    assert.equal(band.node.hidden,false);
    band.update({...reading,threshold:6});
    assert.equal(band.node.dataset.reading,'below');
    assert.match(band.node.textContent,/3 °C or below/);
});

test('native cold boundary is inclusive and changes with actual tolerance', () => {
    const reading={temperature: 2, tolerance: 3, threshold: 5};
    assert.equal(temperatureBand(reading).cold,true);
    assert.equal(temperatureBand(reading).position,'at');
    assert.equal(temperatureBand({...reading,tolerance:4}).cold,false);
    assert.equal(temperatureBand({...reading,temperature:-2}).position,'below');
});
test('unavailable or proposal weather cannot invent a native temperature band', () => {
    assert.equal(temperatureBand(null),null);
    assert.equal(temperatureBand({temperature:20}),null);
    assert.equal(temperatureBand({temperature:NaN,tolerance:0,threshold:5}),null);
});
