const { withAppBuildGradle } = require('expo/config-plugins');

const SHARED = ['packages/core/src', 'locales', 'global/mobile'];

// Gradle bundles the JavaScript of a release build again only when the files under the app's folder change. The shared code and the translations lie
// outside of it, so without this an APK can silently keep their old versions.
const createSnippet = folders => `
tasks.matching { it.name.startsWith('createBundle') && it.name.endsWith('JsAndAssets') }.configureEach {
    [${folders.map(folder => `'${folder}'`).join(', ')}].each { folder ->
        inputs.dir(new File(rootDir, "../../../\${folder}")).withPathSensitivity(PathSensitivity.RELATIVE)
    }
}
`;

// folders: more folders the app's bundle uses, relative to the repo root.
module.exports = (config, { folders = [] } = {}) => withAppBuildGradle(config, mod => {
	const snippet = createSnippet([...SHARED, ...folders]);
	if (!mod.modResults.contents.includes(snippet)) mod.modResults.contents += snippet;

	return mod;
});
