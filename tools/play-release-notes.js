// Release notes for Google Play Console, built from the app changelog of the repo it runs in (the working directory): one file per version,
// locales/changelogs/<version>.txt, with a block per Play language, ready to paste into the release. Every locales/<lang>/mobile/appChangelog.json
// is a language. Usage: node global/tools/play-release-notes.js [version] (defaults to the version in apps/mobile/app.json).
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = process.cwd();
const OUTPUT_DIR = join(ROOT, 'locales/changelogs');
const changelogPath = locale => `locales/${locale}/mobile/appChangelog.json`;
// Play Console language tag of each locale folder; English first, as the console lists it.
const PLAY_TAGS = { en: 'en-US', pl: 'pl-PL' };
// Play Console refuses longer release notes in any language. Counted in code points, as Play counts.
const MAX_LENGTH = 500;
// Ends notes that keep only the first changes.
const MORE_IN_APP = { en: '[...] Full list in the app.', pl: '[...] Pełna lista w aplikacji.' };

const lengthOf = text => [...text].length;

const readJson = async path => JSON.parse(await readFile(join(ROOT, path), 'utf8'));

const bullets = changes => changes.map(change => `• ${change}`);

// How many of the first changes fit Play's limit, together with the pointer to the app when some are left out.
const fittingCount = (locale, changes) => {
	const lines = bullets(changes);
	if (lengthOf(lines.join('\n')) <= MAX_LENGTH) return lines.length;

	let count = 0;
	while (count < lines.length && lengthOf([...lines.slice(0, count + 1), MORE_IN_APP[locale]].join('\n')) <= MAX_LENGTH) count++;
	return count;
};

const findLocales = async () => {
	const folders = await readdir(join(ROOT, 'locales'), { withFileTypes: true });
	const locales = folders.filter(folder => folder.isDirectory() && existsSync(join(ROOT, changelogPath(folder.name)))).map(folder => folder.name);
	if (!locales.length) throw new Error('No locales/<lang>/mobile/appChangelog.json in this repo');

	const unknown = locales.filter(locale => !Object.hasOwn(PLAY_TAGS, locale));
	if (unknown.length) throw new Error(`No Google Play language tag for: ${unknown.join(', ')}`);

	return Object.keys(PLAY_TAGS).filter(locale => locales.includes(locale));
};

const readChanges = async (locale, version) => {
	const { entries } = await readJson(changelogPath(locale));
	const changes = entries.find(item => item.version === version)?.changes;
	if (!changes?.length) throw new Error(`No changes for version ${version} in ${changelogPath(locale)}`);

	return changes;
};

const main = async () => {
	const { positionals } = parseArgs({ allowPositionals: true });
	const version = positionals[0] ?? (await readJson('apps/mobile/app.json')).expo.version;

	const languages = await Promise.all((await findLocales()).map(async locale => ({ locale, changes: await readChanges(locale, version) })));
	const total = languages[0].changes.length;
	if (languages.some(({ changes }) => changes.length !== total)) throw new Error(`The languages list a different number of changes for ${version}`);

	// Every language keeps the same changes, as many as the longest one fits.
	const count = Math.min(...languages.map(({ locale, changes }) => fittingCount(locale, changes)));
	if (!count) throw new Error(`The first change of ${version} alone does not fit Google Play's ${MAX_LENGTH} characters`);
	if (count < total) console.warn(`The notes for ${version} keep ${count} of ${total} changes to fit Google Play's ${MAX_LENGTH} characters.`);

	const blocks = languages.map(({ locale, changes }) => {
		const tag = PLAY_TAGS[locale];
		const lines = [...bullets(changes.slice(0, count)), ...count < total ? [MORE_IN_APP[locale]] : []];
		return `<${tag}>\n${lines.join('\n')}\n</${tag}>`;
	});

	const file = join(OUTPUT_DIR, `${version}.txt`);
	await mkdir(OUTPUT_DIR, { recursive: true });
	await writeFile(file, `${blocks.join('\n')}\n`);

	console.log(`Release notes for ${version}: ${file}`);
};

main().catch(err => {
	console.error(err.message);
	process.exitCode = 1;
});
