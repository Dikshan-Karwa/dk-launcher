// Starts the built launcher, clicks through it and saves screenshots.
// Uses an empty temporary data folder, so real settings are never touched.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright';
import { makePng } from './makePng.mjs';

const data = mkdtempSync(join(tmpdir(), 'dk-e2e-'));
const shots = process.env.DK_SHOTS ?? join(data, 'shots');
mkdirSync(shots, { recursive: true });

const goodSkin = join(data, 'good.png');
const badSkin = join(data, 'bad.png');
writeFileSync(goodSkin, makePng(64, 64));
writeFileSync(badSkin, makePng(128, 128));

// A throwaway .minecraft, so the real one is never touched.
const mcDir = join(data, 'minecraft');
mkdirSync(mcDir, { recursive: true });
writeFileSync(join(mcDir, 'launcher_profiles.json'), JSON.stringify({ profiles: {}, version: 3 }));

const problems = [];
async function start() {
  // Don't pass executablePath: Playwright then skips its startup helper and launch hangs.
  const app = await _electron.launch({
    args: ['.'],
    timeout: 60_000,
    env: {
      ...process.env,
      DK_USER_DATA: join(data, 'userData'),
      DK_MC_DIR: mcDir,
      DK_NO_LAUNCH: '1',
      ELECTRON_RENDERER_URL: '',
    },
  });
  const page = await app.firstWindow();
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.getByRole('button', { name: /PLAY|CREATE INSTANCE/ }).waitFor();
  return { app, page };
}
const shot = async (page, name) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(shots, `${name}.png`) });
};
const nav = (page, name) => page.getByRole('navigation').getByRole('button', { name }).click();
const pickFile = (app, file) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] });
  }, file);

let { app, page } = await start();
try {
  assert.match(await page.url(), /^app:\/\/launcher\//);
  assert.equal(await page.evaluate(() => typeof globalThis.require), 'undefined', 'screens must not have Node access');
  await shot(page, 'home-sunset');

  await page.getByRole('radio', { name: /Night/ }).click();
  await page.locator('html[data-theme="night"]').waitFor();
  await shot(page, 'home-night');


  // A new player has no instance until they make one.
  await page.getByRole('button', { name: /CREATE INSTANCE/ }).click();
  await page.getByText('No instances yet.').waitFor();
  await nav(page, 'Performance');
  await page.getByText('You have no instance yet.').waitFor();
  await nav(page, 'Instances');
  await page.getByLabel('Name for a new instance').fill('Survival');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('heading', { name: 'Survival' }).waitFor();
  // The only instance can be deleted too, and made again.
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await page.getByText('No instances yet.').waitFor();
  await page.getByLabel('Name for a new instance').fill('Survival');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('heading', { name: 'Survival' }).waitFor();
  await page.getByLabel('Name for a new instance').fill('survival');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByText('That name is already used.').waitFor();
  // A Vanilla instance on an older version, with its own memory.
  await page.getByRole('radio', { name: 'Vanilla' }).click();
  await page.getByLabel('Version').selectOption('1.20.1', { timeout: 60_000 });
  await page.getByLabel('Memory').fill('3072');
  await page.getByLabel('Name for a new instance').fill('Plain');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByText('1.20.1 · Vanilla · 3 GB').waitFor();
  assert.equal(await page.getByLabel('Version').inputValue(), '1.21.11', 'the form goes back to the usual choices');
  await page.getByRole('radio', { name: 'No mods' }).click();
  await page.getByLabel('Name for a new instance').fill('Bare');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByText(/1\.21\.11 · Fabric · No mods/).waitFor();
  await page.getByRole('radio', { name: 'Max FPS' }).click();
  await page.getByLabel('Name for a new instance').fill('Max FPS');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('heading', { name: 'Max FPS' }).waitFor();
  await shot(page, 'instances');

  await nav(page, 'Skins');
  await pickFile(app, badSkin);
  await page.getByRole('button', { name: 'Choose PNG' }).click();
  await page.getByText(/This one is 128x128/).waitFor();
  await pickFile(app, goodSkin);
  await page.getByRole('button', { name: 'Choose PNG' }).click();
  await page.getByText('Loaded: 64x64').waitFor();
  await page.getByRole('radio', { name: /Slim/ }).click();
  await shot(page, 'skins');

  await nav(page, 'Performance');
  await page.getByText('Mods on the list').waitFor();
  await shot(page, 'performance');

  await nav(page, 'Settings');
  await page.getByLabel('Memory').fill('6144');
  await page.getByLabel('Memory').press('ArrowRight');
  await shot(page, 'settings');
  await page.getByRole('button', { name: 'View log' }).click();
  await page.getByRole('heading', { name: 'Launcher log' }).waitFor();
  await page.getByText(/DK Launcher .* started/).waitFor();
  await shot(page, 'log');

  await nav(page, 'Home');
  await page.getByRole('button', { name: 'Skin account' }).click();
  await page.getByRole('radio', { name: 'Sign in' }).waitFor();
  await shot(page, 'signin');

  // Play, for real: downloads from Modrinth and Fabric into the throwaway folders.
  await nav(page, 'Skins');
  await page.getByLabel('Minecraft name').fill('DK_Tester');
  await page.getByRole('button', { name: 'Save name' }).click();
  await page.getByText('Saved', { exact: true }).waitFor();
  await nav(page, 'Settings');
  const gameDir = join(data, 'game');
  await pickFile(app, gameDir);
  await page.getByRole('button', { name: 'Change folder' }).click();
  await page.getByText(gameDir).waitFor();
  // This checks the official-launcher route, which Offline mode (on for new players) skips.
  await page.evaluate(() => window.launcher.setOfflineMode(false));
  await nav(page, 'Home');
  await page.getByRole('button', { name: /PLAY/ }).click();
  await page.getByText('Ready to play').waitFor({ timeout: 240_000 });
  await shot(page, 'play-ready');

  const profiles = Object.values(JSON.parse(readFileSync(join(mcDir, 'launcher_profiles.json'), 'utf8')).profiles);
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].name, 'DK - Max FPS');
  assert.equal(profiles[0].javaArgs, '-Xmx6656M');
  const versionFile = join(mcDir, 'versions', profiles[0].lastVersionId, `${profiles[0].lastVersionId}.json`);
  assert.ok(existsSync(versionFile), 'Fabric version file');
  const jars = readdirSync(join(profiles[0].gameDir, 'mods')).filter((f) => f.endsWith('.jar'));
  console.log(`Installed ${jars.length} mods: ${jars.join(', ')}`);
  assert.ok(jars.length >= 15, 'the listed mods, what they require, and ours');
  assert.ok(jars.includes('dklauncher.jar'), 'our mod');
  assert.match(readFileSync(join(profiles[0].gameDir, 'options.txt'), 'utf8'), /renderDistance:8/);
  assert.ok(existsSync(join(profiles[0].gameDir, 'CustomSkinLoader', 'LocalSkin', 'skins', 'DK_Tester.png')), 'skin file');
  await page.getByRole('button', { name: 'OK', exact: true }).click();

  // One-click install and removal from Modrinth, into the throwaway game folder.
  await nav(page, 'Instances');
  const card = (name) => page.locator('article', { has: page.getByRole('heading', { name, exact: true }) });
  assert.equal(await card('Plain').getByRole('button', { name: 'Mods' }).count(), 0, 'Vanilla has no Mods button');
  await shot(page, 'instances-types');
  await card('Max FPS').getByRole('button', { name: 'Mods' }).click();
  await page.getByRole('heading', { name: 'Mods: Max FPS' }).waitFor();
  await page.getByLabel('Search mods').fill('appleskin');
  await page.getByRole('button', { name: 'Search' }).click();
  const hit = page.locator('li', { has: page.getByText('AppleSkin', { exact: true }) });
  await hit.getByRole('button', { name: 'Install', exact: true }).click({ timeout: 60_000 });
  await hit.getByRole('button', { name: 'Installed' }).waitFor({ timeout: 120_000 });
  await shot(page, 'mods');
  const modsDir = join(profiles[0].gameDir, 'mods');
  const apple = () => readdirSync(modsDir).some((f) => /appleskin/i.test(f));
  assert.ok(apple(), 'the mod was downloaded');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByText('None yet.').waitFor({ timeout: 120_000 });
  assert.ok(!apple(), 'the mod was removed');

  // A shader brings Iris with it; Remove takes the shader and leaves Iris in the mods list.
  const installed = () => page.getByRole('button', { name: 'Installed' }).first().waitFor({ timeout: 180_000 });
  const instanceFiles = (folder) => {
    const path = join(profiles[0].gameDir, folder);
    return existsSync(path) ? readdirSync(path) : [];
  };
  for (const [tab, search, folder] of [
    ['Shaders', 'shaders', 'shaderpacks'],
    ['Resource packs', 'resource packs', 'resourcepacks'],
  ]) {
    await page.getByRole('radio', { name: tab }).click();
    await page.getByRole('heading', { name: `Popular ${search}` }).waitFor();
    await page.getByRole('button', { name: 'Install', exact: true }).first().click({ timeout: 60_000 });
    await installed();
    assert.equal(instanceFiles(folder).length, 1, `one file in ${folder}`);
    await shot(page, folder);
    if (folder === 'shaderpacks') assert.ok(instanceFiles('mods').some((f) => /^iris/i.test(f)), 'Iris came with the shader');
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await page.getByText('None yet.').waitFor();
    assert.equal(instanceFiles(folder).length, 0, `${folder} is empty again`);
  }
  // Vanilla instances get resource packs only.
  await page.getByRole('button', { name: 'Back' }).click();
  await card('Plain').getByRole('button', { name: 'Packs' }).click();
  await page.getByRole('heading', { name: 'Packs: Plain' }).waitFor();
  await page.getByRole('heading', { name: 'Popular resource packs' }).waitFor();
  assert.equal(await page.getByRole('radio', { name: 'Shaders' }).count(), 0, 'no shaders on Vanilla');
  await page.getByRole('button', { name: 'Install', exact: true }).first().waitFor({ timeout: 60_000 });
  await shot(page, 'packs-vanilla');

  // Everything chosen above must still be there after a restart.
  await app.close();
  ({ app, page } = await start());
  const state = await page.evaluate(() => window.launcher.getState());
  assert.equal(state.settings.theme, 'night');
  assert.equal(state.settings.ramMb, 6656);
  assert.deepEqual(state.instances.map((i) => i.name), ['Survival', 'Plain', 'Bare', 'Max FPS']);
  assert.deepEqual([state.instances[2].preset, state.instances[3].preset], ['nomods', 'maxfps']);
  assert.deepEqual([state.instances[1].loader, state.instances[1].version, state.instances[1].ramMb], ['vanilla', '1.20.1', 3072]);
  assert.equal(state.skin.model, 'slim');
  await shot(page, 'home-after-restart');

  assert.deepEqual(problems, [], 'no errors in the screens');
  console.log(`PASS. Screenshots: ${shots}`);
} catch (error) {
  await page.screenshot({ path: join(shots, 'failure.png') }).catch(() => {});
  console.error(`Screenshots: ${shots}`);
  if (problems.length) console.error('Screen errors:', problems);
  throw error;
} finally {
  await app.close().catch(() => {});
  if (process.env.DK_SHOTS) rmSync(data, { recursive: true, force: true });
}
