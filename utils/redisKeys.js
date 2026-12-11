export const MESHCORE_KEYS = {
	nodes: { all: 'meshcore:nodes:all', pl: 'meshcore:nodes:pl', updatedAt: 'meshcore:nodes:updatedAt' },
	radioPresets: { data: 'meshcore:radioPresets:data', updatedAt: 'meshcore:radioPresets:updatedAt' },
	firmwares: { data: 'meshcore:firmwares:data', meta: 'meshcore:firmwares:meta', updatedAt: 'meshcore:firmwares:updatedAt', releases: 'meshcore:firmwares:releases' },
	versions: 'meshcore:versions',
	// The latest release of the OTAFIX bootloader for nRF52 boards, as GitHub names it (cronjobs otafix-release.js).
	otafix: { release: 'meshcore:otafix:release' },
};
