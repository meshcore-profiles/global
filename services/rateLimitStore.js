import { MemoryStore } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';

export default class RateLimitStore {
	#client;
	#redis;
	#memory = new MemoryStore();
	#options;
	#scripts;

	constructor({ client, prefix }) {
		this.prefix = prefix;
		this.#client = client;
		this.#redis = new RedisStore({ sendCommand: (...args) => client.sendCommand(args), prefix });
	}

	init(options) {
		this.#options = options;
		this.#memory.init(options);
	}

	async #loadScripts() {
		this.#scripts ??= this.#redis.init(this.#options);
		try {
			await this.#scripts;
		} catch (err) {
			this.#scripts = undefined;
			throw err;
		}
	}

	async #run(method, key) {
		if (this.#client.isReady) {
			try {
				await this.#loadScripts();
				return await this.#redis[method](key);
			} catch (err) {
				console.error(`Rate limit "${this.prefix}" fell back to memory:`, err.message);
			}
		}

		return this.#memory[method](key);
	}

	increment(key) {
		return this.#run('increment', key);
	}

	decrement(key) {
		return this.#run('decrement', key);
	}

	resetKey(key) {
		return this.#run('resetKey', key);
	}
}
