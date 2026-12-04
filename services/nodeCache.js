import { RESP_TYPES } from 'redis';
import { unpack } from 'msgpackr';
import RedisClient from './redis.js';
import { REDIS_KEYS, computeStats } from '../utils/nodeStats.js';

const typedRedisClient = RedisClient.withTypeMapping({ [RESP_TYPES.BLOB_STRING]: Buffer });
const warsawDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' });
const formatWarsawDate = date => warsawDateFormatter.format(date);

const statsCache = { all: null, pl: null };

const getCachedNodes = (region = 'pl') => {
	const key = REDIS_KEYS[region] ? region : 'pl';
	return typedRedisClient.get(REDIS_KEYS[key]);
};

const getLastRefreshedAt = async () => {
	const value = await RedisClient.get(REDIS_KEYS.updatedAt);
	return value ? new Date(value) : null;
};

const pendingStats = {};

const computeRegionStats = async (region, refreshedAtMs) => {
	const buffer = await getCachedNodes(region);
	if (!buffer) return null;

	const stats = computeStats(unpack(buffer));
	statsCache[region] = { refreshedAtMs, stats };
	return stats;
};

// Requests arriving while the statistics of a region are being computed wait for that computation
const ensureStatsComputed = (region, lastRefreshedAt) => {
	const refreshedAtMs = lastRefreshedAt ? lastRefreshedAt.getTime() : null;
	const cached = statsCache[region];
	if (cached && cached.refreshedAtMs === refreshedAtMs) return cached.stats;

	pendingStats[region] ??= computeRegionStats(region, refreshedAtMs).finally(() => {
		delete pendingStats[region];
	});
	return pendingStats[region];
};

const getStats = async (region = 'pl') => {
	const lastRefreshedAt = await getLastRefreshedAt();
	const computed = await ensureStatsComputed(region, lastRefreshedAt);
	if (!computed) return null;

	return { ...computed, lastRefreshedAt: lastRefreshedAt ? lastRefreshedAt.toISOString() : null };
};

export { getCachedNodes, getLastRefreshedAt, getStats, formatWarsawDate };

