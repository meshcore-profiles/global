import assert from 'node:assert/strict';
import test from 'node:test';
import RateLimitStore from '../services/rateLimitStore.js';

const createClient = isReady => {
	const hits = new Map();
	return {
		isReady,
		failing: false,
		commands: [],
		async sendCommand(args) {
			this.commands.push(args[0]);
			if (this.failing) throw new Error('Socket closed unexpectedly');
			if (args[0] === 'SCRIPT') return 'sha';
			hits.set(args[3], (hits.get(args[3]) ?? 0) + 1);
			return [hits.get(args[3]), 60000];
		},
	};
};

const createStore = client => {
	const store = new RateLimitStore({ client, prefix: 'test:' });
	store.init({ windowMs: 60000 });
	return store;
};

const hit = async store => (await store.increment('ip')).totalHits;

test('counts in memory without touching Redis until it is ready', async () => {
	const client = createClient(false);
	const store = createStore(client);

	assert.equal(await hit(store), 1);
	assert.equal(await hit(store), 2);
	assert.deepEqual(client.commands, []);

	client.isReady = true;
	assert.equal(await hit(store), 1);
	assert.equal(await hit(store), 2);
	assert.deepEqual(client.commands, ['SCRIPT', 'SCRIPT', 'EVALSHA', 'EVALSHA']);
});

test('keeps counting when a Redis command fails and returns to Redis afterwards', async t => {
	const log = t.mock.method(console, 'error', () => undefined);
	const client = createClient(true);
	const store = createStore(client);

	client.failing = true;
	assert.equal(await hit(store), 1);
	assert.equal(await hit(store), 2);
	assert.equal(log.mock.callCount(), 2);

	client.failing = false;
	assert.equal(await hit(store), 1);
});
