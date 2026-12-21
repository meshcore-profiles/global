// Helpers of the `npm run vendor` scripts, which generate the third-party files a website serves from its installed packages.
import { existsSync } from 'node:fs';
import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const createVendor = webDir => {
	const vendorDir = path.join(webDir, 'public/vendor');

	// The workspace's own node_modules first, then the hoisted one of the repo root.
	const packageDir = name => {
		const dir = [webDir, path.join(webDir, '../..')].map(base => path.join(base, 'node_modules', name)).find(existsSync);
		if (!dir) throw new Error(`Package not installed: ${name}`);
		return dir;
	};

	const source = (name, file) => path.join(packageDir(name), file);
	const target = (dir, file) => path.join(vendorDir, dir, file);

	// files: { path in the package: file name in the vendor directory }
	const copy = (name, dir, files) => Promise.all(Object.entries(files).map(([from, to]) => copyFile(source(name, from), target(dir, to))));

	const copyLicense = async (name, dir, fileName = 'LICENSE') => {
		const license = (await readdir(packageDir(name))).find(file => (/^license(\.md|\.txt)?$/i).test(file));
		if (!license) throw new Error(`No license file in ${name}`);

		// Some packages ship CRLF, which git rewrites on Windows only and CI then sees as a change.
		const text = await readFile(source(name, license), 'utf8');
		await writeFile(target(dir, fileName), text.replaceAll('\r\n', '\n'));
	};

	// transform: the one of esbuild. The default marker and layer-control images of Leaflet are not shipped.
	const buildLeaflet = async transform => {
		await copy('leaflet', 'leaflet', { 'dist/leaflet.js': 'leaflet.js', 'dist/leaflet.js.map': 'leaflet.js.map' });

		const css = (await readFile(source('leaflet', 'dist/leaflet.css'), 'utf8')).replace(/[\w-]+\s*:\s*url\(images\/[^)]*\);?/g, '');
		const { code } = await transform(css, { loader: 'css', minify: true });
		await writeFile(target('leaflet', 'leaflet.css'), code);
		await copyLicense('leaflet', 'leaflet');
	};

	return { source, target, copy, copyLicense, buildLeaflet };
};

// The version column of a library's row in the table of public/vendor/README.md (Directory | Library | Version | ...).
export const readmeVersion = (readme, library) => readme.split('\n')
	.map(line => line.split('|').map(cell => cell.trim()))
	.find(cells => cells[2]?.toLowerCase() === library.toLowerCase())?.[3];
