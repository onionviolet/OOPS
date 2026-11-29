// Save, reload, Export and Import receipt for a capture. `read` picks the state under test from the parsed save.
export async function checkPersistence(page, read) {
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('save data')));
    await page.evaluate(() => window.saveProgress());
    const saved = read(await save());
    await page.reload({waitUntil: 'load'});
    await page.getByText('PLAY', {exact: true}).click({noWaitAfter: true});
    await page.waitForFunction(() => typeof window.saveProgress === 'function', null, {polling: 250});
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.saveProgress());
    const reloaded = read(await save());
    const encoded = await page.evaluate(() => window.save_to_file());
    await Promise.all([page.waitForNavigation({waitUntil: 'domcontentloaded'}),
        page.locator('#saved_file_input').setInputFiles({name: 'proof-save.txt', mimeType: 'text/plain', buffer: Buffer.from(encoded)})]);
    await page.getByText('PLAY', {exact: true}).click({noWaitAfter: true});
    await page.waitForFunction(() => typeof window.saveProgress === 'function', null, {polling: 250});
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.saveProgress());
    const imported = read(await save());
    const same = JSON.stringify(saved) === JSON.stringify(reloaded) && JSON.stringify(saved) === JSON.stringify(imported);
    return {saved, reloaded, imported, same};
}
