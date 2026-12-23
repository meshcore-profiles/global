import { useSyncExternalStore } from 'react';
import { Animated } from 'react-native';

const listeners = new Set();
let scale = 1;

const subscribe = listener => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

// Each app feeds it from its own source (ui/systemMotion.js). 0: animations are off, 1: normal speed.
export const setMotionScale = next => {
	if (scale === next) return;
	scale = next;
	for (const listener of listeners) listener();
};

export const useMotionScale = () => useSyncExternalStore(subscribe, () => scale);

export const motionDuration = ms => Math.round(ms * scale);

export const animate = (value, config, onFinished) => {
	if (!scale) {
		value.setValue(config.toValue);
		onFinished?.();
		return;
	}

	Animated.timing(value, { ...config, duration: motionDuration(config.duration) }).start(({ finished }) => finished && onFinished?.());
};
