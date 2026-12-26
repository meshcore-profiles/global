import { isIP, Socket } from 'node:net';
import crypto from 'node:crypto';
import { inflateRawSync } from 'node:zlib';

const { TCPDATA_HOST, TCPDATA_PORT, NODE_ENV } = process.env;
if (!TCPDATA_HOST || !TCPDATA_PORT) {
	console.error('FATAL: TCPDATA_HOST and TCPDATA_PORT environment variables are required');
	process.exit(1);
}

const INITIAL_RECONNECT_DELAY = 2000, MAX_RECONNECT_DELAY = 40000, TIMEOUT = 6000, EMBEDDING_TIMEOUT = 12000, MAX_QUEUE_SIZE = 1000, MAX_BUFFER_SIZE = 100 * 1024, MAX_WRITE_BACKLOG = 1024 * 1024;
const pendingRequests = new Map();
let tcpSocket, buffer = '', isConnected = false, reconnectDelay = INITIAL_RECONNECT_DELAY, reconnectTimer = null, isShuttingDown = false;

const failPendingRequests = () => {
	for (const request of pendingRequests.values()) {
		clearTimeout(request.timeout);
		request.resolve(null);
	}
	pendingRequests.clear();
};

const connectTCP = () => {
	buffer = '';
	tcpSocket = new Socket();
	tcpSocket.setEncoding('utf8');
	tcpSocket.setKeepAlive(true);
	tcpSocket.setNoDelay(true);

	tcpSocket.connect(TCPDATA_PORT, TCPDATA_HOST, () => {
		console.log(`Connected to TCP data service at ${TCPDATA_HOST}:${TCPDATA_PORT}`);
		isConnected = true;
		reconnectDelay = INITIAL_RECONNECT_DELAY;
	});

	tcpSocket.on('data', data => {
		const lines = (buffer + data).split('\n');
		buffer = lines.pop();

		for (const line of lines) {
			const trimmed = line.trim();
			if (!trimmed) continue;

			try {
				const response = JSON.parse(trimmed);
				const requestId = response.__reqId;
				if (!requestId) {
					console.warn('Received response without request ID:', response.error);
					continue;
				}

				const request = pendingRequests.get(requestId);
				if (!request) continue;

				pendingRequests.delete(requestId);
				clearTimeout(request.timeout);

				delete response.__reqId;
				request.resolve(response);
			} catch {
				console.error(`Failed to parse TCP response (${trimmed.length} characters)`);
			}
		}

		if (buffer.length > MAX_BUFFER_SIZE) {
			console.error('Buffer overflow detected, reconnecting...');
			tcpSocket.destroy();
		}
	});

	tcpSocket.on('error', err => console.error('TCP data service error:', err.message));

	tcpSocket.on('close', () => {
		isConnected = false;
		failPendingRequests();
		if (isShuttingDown) return;

		if (reconnectDelay >= MAX_RECONNECT_DELAY) {
			console.warn(`TCP reconnect delay reached maximum (${MAX_RECONNECT_DELAY}ms) - connection issues may persist`);
		}

		reconnectTimer = setTimeout(connectTCP, reconnectDelay);
		reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
	});
};

const cleanup = signal => {
	isShuttingDown = true;
	isConnected = false;
	tcpSocket.destroy();
	clearTimeout(reconnectTimer);
	failPendingRequests();
	if (process.listenerCount(signal) === 1) process.exit(0);
};

process.on('SIGINT', () => cleanup('SIGINT'));
process.on('SIGTERM', () => cleanup('SIGTERM'));

connectTCP();

/**
 * Send a request to the TCP server with unique ID for request-response matching
 * @private
 * @param {string} type - Command name (e.g., 'geo_check')
 * @param {string} [value] - Command value, URL-encoded before sending
 * @param {number} [timeout] - Time to wait for the response in milliseconds
 * @returns {Promise<object|null>} Parsed JSON response or null on error/timeout
 */
const sendRequest = (type, value = '', timeout = TIMEOUT) => new Promise(resolve => {
	if (!isConnected) return resolve(null);

	if (pendingRequests.size >= MAX_QUEUE_SIZE || tcpSocket.writableLength > MAX_WRITE_BACKLOG) {
		console.warn(`TCP request queue full, rejecting ${type} request`);
		return resolve(null);
	}

	const requestId = crypto.randomBytes(8).toString('hex');
	const line = `${type}:${encodeURIComponent(value.toWellFormed())}|${requestId}\n`;
	if (line.length > MAX_BUFFER_SIZE) {
		console.warn(`TCP request too large (${line.length} characters), rejecting ${type} request`);
		return resolve(null);
	}

	pendingRequests.set(requestId, {
		resolve,
		timeout: setTimeout(() => {
			if (pendingRequests.delete(requestId)) resolve(null);
		}, timeout),
	});

	tcpSocket.write(line);
});

const DEV_FALLBACK_IP = '79.186.2.0';
const isPrivateIp = ip => (/^(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i).test(ip);

/**
 * Performs GeoIP lookup for the given IP address
 * @param {string} ip - IP address to lookup
 * @returns {Promise<object|null>} GeoIP data or null if invalid/not found
 * @example
 * const data = await tcpClient.geoCheck('8.8.8.8');
 * // { success: true, country: 'US', ... }
 */
const geoCheck = ip => {
	if (!ip || !isIP(ip)) return Promise.resolve(null);
	const target = (NODE_ENV === 'development' && isPrivateIp(ip)) ? DEV_FALLBACK_IP : ip;
	return sendRequest('geo_check', target);
};

/**
 * Checks if the email address or its domain is blacklisted (known spam addresses, disposable/temporary providers)
 * @param {string} email - Email address to validate
 * @returns {Promise<object|null>} Validation result or null
 * @example
 * const result = await tcpClient.checkEmail('user@tempmail.com');
 * // { success: true, email: '...', domain: '...', blacklisted: true, reason: 'domain' } - reason: 'email' | 'domain' | null
 */
const checkEmail = email => {
	if (!email || typeof email !== 'string') return Promise.resolve(null);
	return sendRequest('check_email', email.trim());
};

/**
 * Checks whether a domain is on a blocklist for website verification (site builders, abused or reserved TLDs)
 * @param {string} domain - Domain to check
 * @returns {Promise<object|null>} Result or null
 * @example
 * const result = await tcpClient.checkBlockedDomain('shop.wix.com');
 * // { success: true, domain: 'shop.wix.com', blocked: true, reason: 'builder' }
 */
const checkBlockedDomain = domain => {
	if (!domain || typeof domain !== 'string') return Promise.resolve(null);
	return sendRequest('blocked_domains', domain.trim());
};

/**
 * Checks if IP address belongs to a known legitimate bot
 * @param {string} ip - IP address to check
 * @returns {Promise<object|null>} Bot information or null
 * @example
 * const result = await tcpClient.checkGoodBot('3.12.251.153');
 * // { success: true, ip: '...', whitelisted: true, name: 'Googlebot', source: '...' }
 */
const checkGoodBot = ip => {
	if (!ip || !isIP(ip)) return Promise.resolve(null);
	return sendRequest('good_bots', ip);
};

/**
 * Checks if IP address is one of this server's own external addresses (IPv4 or IPv6)
 * @param {string} ip - IP address to check
 * @returns {Promise<object|null>} Check result or null
 * @example
 * const result = await tcpClient.checkInternalIp('203.0.113.10');
 * // { success: true, ip: '203.0.113.10', internal: true }
 */
const checkInternalIp = ip => {
	if (!ip || !isIP(ip)) return Promise.resolve(null);
	return sendRequest('internal_ip', ip);
};

/**
 * Checks if text contains any forbidden/banned words (with leet speak support and automatic censoring)
 * @param {string} text - Text content to analyze
 * @returns {Promise<object|null>} Analysis result or null
 * @example
 * const result = await tcpClient.checkForbiddenWords('This is spam');
 * // { success: true, text: '...', containsForbidden: true, matches: ['spam'], censored: '...' }
 */
const checkForbiddenWords = text => {
	if (!text || typeof text !== 'string') return Promise.resolve(null);
	return sendRequest('forbidden_words', text);
};

/**
 * Checks if password is in weak/common passwords list
 * @param {string} password - Password to check
 * @returns {Promise<object|null>} Check result or null
 * @example
 * const result = await tcpClient.checkWeakPassword('password123');
 * // { success: true, password: '...', weak: true }
 */
const checkWeakPassword = password => {
	if (!password || typeof password !== 'string') return Promise.resolve(null);
	return sendRequest('weak_passwords', password.trim());
};

/**
 * Classifies image for NSFW content
 * @param {string} imagePathOrUrl - Absolute path to image file or HTTPS URL
 * @returns {Promise<object|null>} Classification results or null
 * @example
 * // Local file
 * const result = await tcpClient.checkNSFW('C:\\images\\photo.jpg');
 * // Remote URL
 * const result = await tcpClient.checkNSFW('https://cdn.discordapp.com/avatars/123456789/abc123.png');
 * // { success: true, rating: 'suggestive', classifications: { safe: 12.34, suggestive: 70.12, questionable: 15.01, nsfw: 2.53 }, nsfwScore: 87.66 }
 */
const checkNSFW = imagePathOrUrl => {
	if (!imagePathOrUrl || typeof imagePathOrUrl !== 'string') return Promise.resolve(null);
	return sendRequest('nsfw', imagePathOrUrl.trim());
};

/**
 * Extracts the dominant color and a color palette from an image using ColorThief
 * @param {string} imagePathOrUrl - Absolute path to image file or HTTPS URL
 * @returns {Promise<object|null>} Color extraction result or null
 * @example
 * // Local file
 * const result = await tcpClient.getDominantColors('C:\\images\\photo.jpg');
 * // Remote URL
 * const result = await tcpClient.getDominantColors('https://cdn.discordapp.com/avatars/123456789/abc123.png');
 * // { success: true, dominant: '#3b5d8f', colors: ['#3b5d8f', '#1a1a2e', '#e8c547', ...] }
 */
const getDominantColors = imagePathOrUrl => {
	if (!imagePathOrUrl || typeof imagePathOrUrl !== 'string') return Promise.resolve(null);
	return sendRequest('colors', imagePathOrUrl.trim());
};

/**
 * Computes an image embedding; vectors are comparable only within the same mode and model
 * @param {string} imagePathOrUrl - Absolute path to image file or HTTPS URL
 * @param {'copy'|'character'|'anime'} mode - 'copy' finds copies of the same image (any kind of picture), 'character' the same anime character, 'anime' similar anime artwork
 * @returns {Promise<object|null>} Embedding result or null
 * @example
 * const result = await tcpClient.getImageEmbedding('C:\\images\\photo.jpg', 'copy');
 * // { success: true, mode: 'copy', model: 'sscd_disc_mixup', embedding: '...' } - decode it with decodeEmbedding()
 */
const getImageEmbedding = (imagePathOrUrl, mode) => {
	if (!imagePathOrUrl || typeof imagePathOrUrl !== 'string') return Promise.resolve(null);
	return sendRequest('image_embedding', JSON.stringify({ mode, image: imagePathOrUrl.trim() }), EMBEDDING_TIMEOUT);
};

/**
 * Decodes an embedding into a unit vector, so the dot product of two vectors is their cosine similarity
 * @param {string} embedding - The `embedding` field returned by getImageEmbedding()
 * @returns {Float32Array} Unit vector
 */
const decodeEmbedding = embedding => {
	const bytes = inflateRawSync(Buffer.from(embedding, 'base64'));
	const vector = Float32Array.from(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length));
	const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
	return vector.map(value => value / norm);
};

/**
 * Checks if IP address belongs to VPN, proxy, Tor, or malicious lists
 * @param {string} ip - IP address to check
 * @returns {Promise<object|null>} Check result or null
 * @example
 * const result = await tcpClient.ipCheck('1.2.3.4');
 * // { success: true, ip: '1.2.3.4', vpn: false, tor: false, proxy: true, malicious: false, lists: ['http-proxy_output.txt'] }
 */
const ipCheck = ip => {
	if (!ip || !isIP(ip)) return Promise.resolve(null);
	return sendRequest('ip_check', ip);
};

/**
 * Retrieves the full list of countries (ISO 3166-1 alpha-2 code, native name, flag emoji), sorted by native name
 * @returns {Promise<object|null>} Countries list or null
 * @example
 * const result = await tcpClient.geoCountries();
 * // { success: true, countries: [{ iso2: 'DE', name: 'Deutschland', emoji: '🇩🇪' }, ...] }
 */
const geoCountries = () => sendRequest('geo_places', JSON.stringify({ op: 'countries' }));

/**
 * Retrieves the states/provinces/voivodeships for a given country
 * @param {string} country - ISO 3166-1 alpha-2 country code (e.g. 'PL')
 * @param {string} [lang] - Optional language code to localize state names (e.g. 'pl'); falls back to English when omitted or untranslated
 * @returns {Promise<object|null>} States list, sorted by the localized name when `lang` is given, or null
 * @example
 * const result = await tcpClient.geoStates('PL', 'pl');
 * // { success: true, states: [{ id: 858851, name: 'Śląskie' }, ...] }
 */
const geoStates = (country, lang) => {
	if (!country || typeof country !== 'string') return Promise.resolve(null);
	return sendRequest('geo_places', JSON.stringify({ op: 'states', country: country.trim(), lang: lang || undefined }));
};

/**
 * Searches cities/towns/villages by name, optionally scoped to a country and state
 * @param {string} country - ISO 3166-1 alpha-2 country code (e.g. 'PL')
 * @param {string} [state] - State id returned by geoStates(), or omitted to search the whole country
 * @param {string} query - Search text (minimum 2 characters)
 * @returns {Promise<object|null>} Matching city names or null
 * @example
 * const result = await tcpClient.geoCities('PL', '3901', 'kat');
 * // { success: true, cities: ['Katowice'] }
 */
const geoCities = (country, state, query) => {
	if (!country || typeof country !== 'string') return Promise.resolve(null);
	if (!query || typeof query !== 'string') return Promise.resolve(null);
	return sendRequest('geo_places', JSON.stringify({ op: 'cities', country: country.trim(), state: state || '', q: query.trim() }));
};

/**
 * Retrieves current server statistics
 * @returns {Promise<object|null>} Server stats or null
 * @example
 * const stats = await tcpClient.getStats();
 * // {
 * //   success: true, status: 'ok',
 * //   connections: { active: 2, total: 10 },
 * //   cacheSize: { geoIp: 450, ipCheck: 120, goodBot: 30, nsfw: 0, colors: 0, embedding: 0, geoPlaces: 12 },
 * //   blacklist: 1250, emailBlacklist: 220, goodBots: 89, forbiddenWords: 342, weakPasswords: 50000, blockedDomains: 40, ipLists: 15000,
 * //   geoPlaces: { countries: 250, states: 3865 }, serverIpUpdatedAt: '2026-05-22T04:00:00.000Z',
 * //   startedAt: '2026-05-22T04:00:00.000Z', uptime: 3600,
 * //   requests: { global: { requests: 0, successes: 0, errors: 0 }, byCategory: { geo_check: {...}, ... } }
 * // }
 */
const getStats = () => sendRequest('stats');

/**
 * Checks if the TCP client is currently connected to the server
 * @returns {boolean} Connection status
 */
const isClientConnected = () => isConnected;

export {
	geoCheck,
	checkEmail,
	checkBlockedDomain,
	checkGoodBot,
	checkInternalIp,
	checkForbiddenWords,
	checkWeakPassword,
	ipCheck,
	checkNSFW,
	getDominantColors,
	getImageEmbedding,
	decodeEmbedding,
	geoCountries,
	geoStates,
	geoCities,
	getStats,
	isClientConnected
};
