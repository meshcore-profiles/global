import { Linking } from 'react-native';

export const openLink = url => Linking.openURL(url).catch(err => console.warn('Link not opened:', err.message));
