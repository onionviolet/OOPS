// Exercise the public desktop path on a running Atlas backed by a full archive.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {launchChrome} from '../../scripts/perf/lib.mjs';

const base=process.argv[2] || 'http://127.0.0.1:4178';
const out=resolve(process.argv[3] || '.local/atlas-adopted-route');
await mkdir(out,{recursive:true});
const browser=await launchChrome();
const errors=[];
try {
    const page=await browser.newPage({viewport:{width:1536,height:864}});
    page.on('pageerror',error=>errors.push(error.message));
    const begin=performance.now();
    const received=page.waitForResponse(response=>response.url()===base+'/data',{timeout:240000});
    await page.goto(base+'/#worlds',{waitUntil:'domcontentloaded'});
    const response=await received;
    assert.equal(response.status(),200);
    const data=await response.json();
    const indexMs=Math.round(performance.now()-begin);
    const worlds=data.findings.worlds;
    assert.ok(worlds.length>20,'Expected the adopted full archive.');
    assert.deepEqual(data.snapshot.failures,[]);
    const casts=Object.fromEntries(Object.entries(data.books).map(([world,book])=>[world,book.places.length]));
    const sourcePlaces=Object.fromEntries(Object.entries(data.sources).map(([name,source])=>[name,source?.places?.length??0]));
    assert.ok(casts.lotm>0&&casts.mol>0&&sourcePlaces.proto23>0&&sourcePlaces.arkivia>0,'Expected adopted private cast and source-map coverage.');

    const main=page.locator('main');
    await main.getByRole('searchbox',{name:'Find a record'}).fill('Wandering Inn');
    await main.getByRole('button',{name:'The Wandering Inn',exact:true}).click();
    await page.waitForURL(url=>/^#world\/twi(?:\/|$)/.test(url.hash));
    await page.getByRole('button',{name:'Game entry',exact:true}).click();
    await page.waitForURL('**/#world/twi/entry');
    await main.getByText('Distributable game entry',{exact:true}).waitFor();
    await main.getByRole('heading',{name:'The Wandering Inn',exact:true}).waitFor();
    const entryText=await main.innerText();
    assert.match(entryText,/Playable/);
    const link=main.locator('a[href="#workbench/play-evidence/wandering-inn-door"]');
    assert.equal(await link.count(),1);
    await page.screenshot({path:join(out,'adopted-inn-entry.jpg'),quality:85});
    await link.click();
    await page.waitForURL('**/#workbench/play-evidence/wandering-inn-door');
    const card=main.locator('[data-native-evidence="wandering-inn-door"]');
    await card.waitFor();
    const cardText=await card.innerText();
    assert.match(cardText,/Erin Solstice/);
    assert.match(cardText,/Playable/);
    const history=await page.request.get(base+'/native-play-history/wandering-inn-door');
    assert.equal(history.status(),200);
    const images=await history.json();
    assert.ok(JSON.stringify(images).includes('2026-12-03'));
    const trigger=card.locator('.atlas-browser-history summary');
    const captured=page.waitForResponse(response=>response.url().startsWith(base+'/native-play-history/wandering-inn-door/')&&response.request().resourceType()==='image');
    await trigger.click();
    const imageResponse=await captured;
    assert.equal(imageResponse.status(),200);
    const frame=card.locator('.atlas-browser-frames figure').first();
    assert.equal(await frame.locator('img').evaluate(async image=>{
        await image.decode();
        return image.naturalWidth>0;
    }),true);
    await frame.locator('figcaption').scrollIntoViewIfNeeded();
    await page.screenshot({path:join(out,'adopted-inn-card.jpg'),quality:85});
    const query=new URLSearchParams({q:'Fang Yuan',type:'subjects',world:'title:ri'});
    await page.goto(base+'/#find?'+query,{waitUntil:'domcontentloaded'});
    const fangHref='#world/ri/things/ri.person.fang-yuan';
    const fang=main.locator('a[href="'+fangHref+'"]').first();
    await fang.click({timeout:45000});
    await page.waitForURL(url=>url.hash===fangHref);
    await main.getByRole('heading',{name:'Fang Yuan',exact:true}).first().waitFor();
    assert.deepEqual(errors,[]);
    await writeFile(join(out,'adopted-route.json'),JSON.stringify({
        route:['Worlds','The Wandering Inn','Game entry','#workbench/play-evidence/wandering-inn-door'],
        atlas:data.snapshot,indexMs,worlds:worlds.length,readWorlds:worlds.filter(row=>row.read).length,
        readingKeys:data.reading.keys.length,latestCollectedAt:data.latestCollectedAt,casts,sourcePlaces,fangHref,
        refreshing:data.refreshing??false,entryText,cardText,images,errors,
    },null,2)+'\n');
    console.log(JSON.stringify({indexMs,worlds:worlds.length,builtAt:data.snapshot.builtAt,card:'wandering-inn-door',errors}));
}finally{await browser.close();}
