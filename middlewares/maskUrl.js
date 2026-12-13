import { unescape as decode } from 'node:querystring';

const sensitiveKeys = new Set([
	'code', 'token', 'access_token', 'refresh_token', 'id_token', 'oauth_token', 'oauth_verifier',
	'password', 'passwd', 'api_key', 'apikey', 'client_secret', 'secret', 'session_id', 'sessionid',
	'signature', 'sig', 'registrysecretkey', 'x-amz-signature', 'x-goog-signature',
]);

const oauthPath = /\/(?:oauth2?(?:\/|$)|(?:link-)?callback\/?$)/i;

const maskUrl = url => {
	if (!url) return url;

	const start = url.indexOf('?');
	if (start < 0) return url;
	const path = url.slice(0, start);
	const callback = oauthPath.test(path);

	const params = url.slice(start + 1).split('&');
	let sessionById;

	for (let i = 0; i < params.length; i++) {
		const param = params[i];
		const separator = param.indexOf('=');
		if (separator < 1) continue;

		const key = decode(param.slice(0, separator)).toLowerCase();
		if (key === 'id') sessionById ??= params.some(item => item.includes('=') && decode(item).toLowerCase() === 'session=id');
		if (sensitiveKeys.has(key) || (key === 'id' && sessionById) || (key === 'state' && callback)) {
			params[i] = param.slice(0, separator + 1) + '<SECURED>';
		}
	}

	return path + '?' + params.join('&');
};

export default maskUrl;
