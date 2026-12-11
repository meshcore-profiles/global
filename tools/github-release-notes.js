// Release notes for a GitHub release, built from the app changelog of the repo it runs in (the working directory): a section per language,
// from every locales/<lang>/mobile/appChangelog.json, printed as Markdown. Usage: node global/tools/github-release-notes.js [version] (defaults to the version in apps/mobile/app.json).
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = process.cwd();
const changelogPath = locale => `locales/${locale}/mobile/appChangelog.json`;
const LANGUAGE_NAMES = { en: 'English', pl: 'Polski' };

const readJson = async path => JSON.parse(await readFile(join(ROOT, path), 'utf8'));

const main = async () => {
	const version = process.argv[2] ?? (await readJson('apps/mobile/app.json')).expo.version;

	const folders = await readdir(join(ROOT, 'locales'), { withFileTypes: true });
	const locales = folders.filter(folder => folder.isDirectory() && existsSync(join(ROOT, changelogPath(folder.name)))).map(folder => folder.name);
	if (!locales.length) throw new Error('No locales/<lang>/mobile/appChangelog.json in this repo');

	const sections = [];
	for (const locale of Object.keys(LANGUAGE_NAMES).filter(name => locales.includes(name))) {
		const entry = (await readJson(changelogPath(locale))).entries.find(item => item.version === version);
		if (!entry?.changes?.length) throw new Error(`No changes for version ${version} in ${changelogPath(locale)}`);

		sections.push(`### ${LANGUAGE_NAMES[locale]}\n\n${entry.changes.map(change => `- ${change}`).join('\n')}`);
	}

	console.log(sections.join('\n\n'));
};

main().catch(err => {
	console.error(err.message);
	process.exitCode = 1;
});
