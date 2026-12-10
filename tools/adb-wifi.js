// adb for the Expo development builds of the MeshCore apps.
// node global/tools/adb-wifi.js [serial]: switches a phone connected over USB to adb over Wi-Fi, which frees its USB port
// (for a board) while debugging continues; run with the cable out, it only forwards Metro to the phone already on Wi-Fi.
// node global/tools/adb-wifi.js --reverse: forwards Metro to every connected phone and emulator; never fails, so it can run before Metro starts.
// Back to USB: adb usb
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const PORT = 5555;
// Metro's port: a development build reaches the bundler through adb reverse, which tcpip clears.
const METRO_PORT = Number(process.env.RCT_METRO_PORT) || 8081;
const CONNECT_ATTEMPTS = 10;
const RETRY_MS = 1000;

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const fail = message => {
	console.error(message);
	process.exit(1);
};

const attached = () => adb('devices').split('\n').slice(1)
	.map(line => line.trim().split(/\s+/))
	.filter(([, state]) => state === 'device')
	.map(([serial]) => serial);

const forwardMetro = target => adb('-s', target, 'reverse', `tcp:${METRO_PORT}`, `tcp:${METRO_PORT}`);

const reverseAll = () => {
	let devices;
	try {
		devices = attached();
	} catch {
		console.log('adb not found: Metro starts without forwarding.');
		return;
	}
	if (!devices.length) {
		console.log('No phone connected over adb: Metro starts without forwarding.');
		return;
	}

	for (const serial of devices) {
		try {
			forwardMetro(serial);
			console.log(`Metro forwarded to ${serial}.`);
		} catch (err) {
			console.warn(`Metro not forwarded to ${serial}: ${err.stderr?.trim() || err.message}`);
		}
	}
};

const switchToWifi = async requested => {
	const phones = attached().filter(serial => !serial.startsWith('emulator-'));
	// Phones attached by cable, and those already reached over the network (address:port).
	const usb = phones.filter(serial => !serial.includes(':'));
	const wifi = phones.filter(serial => serial.includes(':'));

	if (requested && !usb.includes(requested)) fail(`${requested} is not connected over USB. Connected: ${usb.join(', ') || 'none'}.`);
	if (!requested && usb.length > 1) fail(`More than one phone is connected (${usb.join(', ')}). Pass the serial: npm run mobile:wifi -- <serial>`);

	if (!usb.length) {
		// Run again after the cable is out: nothing to switch, the phone only needs Metro forwarded again.
		if (wifi.length !== 1) fail('No phone is connected over USB or Wi-Fi. Connect it by cable once and run this again.');
		forwardMetro(wifi[0]);
		console.log(`Already connected over Wi-Fi: ${wifi[0]}.`);
		return;
	}

	const serial = requested ?? usb[0];
	const [, address] = adb('-s', serial, 'shell', 'ip', '-f', 'inet', 'addr', 'show', 'wlan0').match(/inet (\d+\.\d+\.\d+\.\d+)/) ?? [];
	if (!address) fail('The phone has no Wi-Fi address. Connect it to the same network as this computer.');
	const target = `${address}:${PORT}`;

	console.log(`${serial}: switching adb to TCP on ${target}...`);
	adb('-s', serial, 'tcpip', String(PORT));

	for (let attempt = 1; attempt <= CONNECT_ATTEMPTS; attempt++) {
		// The phone restarts adbd after tcpip, so the first attempts may be refused.
		await delay(RETRY_MS);
		const answer = adb('connect', target);
		if (answer.startsWith('connected to') || answer.startsWith('already connected')) {
			forwardMetro(target);
			console.log(`Connected to ${target}. You can unplug the cable; use "adb -s ${target}" while other devices are attached.`);
			return;
		}
	}

	fail(`Could not connect to ${target}. Check that the phone and this computer are on the same network.`);
};

const { values, positionals } = parseArgs({ options: { reverse: { type: 'boolean' } }, allowPositionals: true });

if (values.reverse) reverseAll();
else await switchToWifi(positionals[0]);
