import axios from './axios.js';

const RELEASES_API = 'https://api.github.com/repos/meshcore-dev/MeshCore/releases';
// Same number of releases that the flasher.meshcore.io /releases endpoint lists; a page is several MB, so don't fetch more.
const PER_PAGE = 30;
const DIGEST_RE = /^sha256:([0-9a-f]{64})$/;

export const digestKey = (tag, assetName) => `${tag}/${assetName}`;

let last = { etag: null, digests: null };

// Resolves to a plain object (digestKey -> hex SHA-256), so it can be stored as JSON.
export const fetchGithubDigests = async () => {
	const res = await axios.get(RELEASES_API, {
		params: { per_page: PER_PAGE },
		headers: { Accept: 'application/vnd.github+json', ...(last.etag && { 'If-None-Match': last.etag }) },
		validateStatus: status => status === 200 || (status === 304 && last.digests !== null),
	});
	if (res.status === 304) return last.digests;

	const digests = Object.fromEntries(res.data.flatMap(release => release.assets.flatMap(asset => {
		const match = DIGEST_RE.exec(asset.digest ?? '');
		return match ? [[digestKey(release.tag_name, asset.name), match[1]]] : [];
	})));
	if (!Object.keys(digests).length) throw new Error('GitHub returned no asset digests');

	last = { etag: res.headers.etag ?? null, digests };
	return digests;
};
