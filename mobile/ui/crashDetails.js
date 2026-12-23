import { Platform } from 'react-native';

const STACK_LIMIT = 4000;

export const describeError = error => {
	const message = String(error?.message ?? error);
	const stack = String(error?.stack ?? '').slice(0, STACK_LIMIT);

	return stack.includes(message) ? stack : [message, stack].filter(Boolean).join('\n');
};

export const describeCrash = (error, componentStack) => [describeError(error), componentStack?.trim().slice(0, STACK_LIMIT)].filter(Boolean).join('\n\n');

export const describeSystem = () => Platform.OS === 'android' ? `Android ${Platform.constants.Release} (API ${Platform.Version})` : `iOS ${Platform.Version}`;

// Null where the system does not tell (iOS).
export const describeDevice = () => {
	const { Manufacturer: manufacturer, Model: model } = Platform.constants;

	return model ? `${manufacturer} ${model}` : null;
};
