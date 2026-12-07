import axios from './axios.js';

const GITHUB_API_URL = 'https://api.github.com/repos/meshcore-dev/MeshCore/releases';
// Same number of releases that the flasher.meshcore.io /releases endpoint lists; a page is several MB, so don't fetch more.
const PER_PAGE = 30;
const DIGEST_RE = /^sha256:([0-9a-f]{64})$/;

const digestKey = (tag, fileName) => `${tag}/${fileName}`;
const tagOf = release => `${release.type}-${release.version}`;

let last = { etag: null, digests: null };

const fetchGithubDigests = async () => {
	const res = await axios.get(GITHUB_API_URL, {
		params: { per_page: PER_PAGE },
		headers: { Accept: 'application/vnd.github+json', ...(last.etag && { 'If-None-Match': last.etag }) },
		validateStatus: status => status === 200 || (status === 304 && last.digests !== null),
	});
	if (res.status === 304) return last.digests;

	const digests = new Map(res.data.flatMap(release => release.assets.flatMap(asset => {
		const match = DIGEST_RE.exec(asset.digest ?? '');
		return match ? [[digestKey(release.tag_name, asset.name), match[1]]] : [];
	})));
	if (!digests.size) throw new Error('GitHub returned no asset digests');

	last = { etag: res.headers.etag ?? null, digests };
	return digests;
};

const digestsOf = releases => new Map((releases ?? []).flatMap(release => release.files
	.filter(file => file.sha256)
	.map(file => [digestKey(tagOf(release), file.name), file.sha256])));

/*
 * The release list of a flasher (url of its /releases) with the SHA-256 that GitHub publishes added to every file.
 * Checksums are best-effort: when GitHub is unreachable or rate-limited, those of `previous` (an earlier result) are kept.
 */
export const fetchFirmwareReleases = async (url, previous) => {
	const [{ data }, digests] = await Promise.all([
		axios.get(url),
		fetchGithubDigests().catch(err => {
			console.error('GitHub digests fetch failed, keeping the known ones:', err.message);
			return digestsOf(previous);
		}),
	]);
	if (!Array.isArray(data) || !data.length) throw new Error('Upstream returned no releases');

	return data.map(release => ({
		...release,
		files: release.files.map(file => {
			const sha256 = digests.get(digestKey(tagOf(release), file.name));
			return sha256 ? { ...file, sha256 } : file;
		}),
	}));
};
