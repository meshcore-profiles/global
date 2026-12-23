import { Pressable, StyleSheet } from 'react-native';
import { haptics } from './haptics';

const styles = StyleSheet.create({
	clip: { overflow: 'hidden' },
	pressed: { opacity: 0.6 },
});

// Pressing dims the element itself, so the feedback keeps its size and corners, which Android's ripple does not.
const feedbackStyle = style => state => [typeof style === 'function' ? style(state) : style, styles.clip, state.pressed && styles.pressed];

// haptic names the vibration of a press (null for none).
export const Touchable = ({ style, onPress, haptic = 'tap', accessibilityRole = 'button', ...props }) => (
	<Pressable
		style={feedbackStyle(style)}
		accessibilityRole={accessibilityRole}
		{...props}
		onPress={event => {
			if (haptic) haptics[haptic]();
			onPress?.(event);
		}}
	/>
);
