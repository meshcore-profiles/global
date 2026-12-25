import { rateLimit } from 'express-rate-limit';
import RedisClient from '../services/redis.js';
import RateLimitStore from '../services/rateLimitStore.js';

export default ({ prefix, ...options }) => rateLimit({
	standardHeaders: 'draft-7',
	legacyHeaders: false,
	store: new RateLimitStore({ client: RedisClient, prefix }),
	...options,
});
