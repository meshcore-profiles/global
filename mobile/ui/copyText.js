import { setStringAsync } from 'expo-clipboard';

export const copyText = async text => {
	if (!await setStringAsync(text)) throw new Error('Clipboard write failed');
};
