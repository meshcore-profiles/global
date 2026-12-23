import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@app/state/ThemeContext';
import { buttonVariants, colors, MIN_TOUCH, radius, spacing, typography } from '@app/theme';
import { Icon } from './Icon';
import { Spinner } from './Spinner';
import { Touchable } from './Touchable';

// Lower than MIN_TOUCH; the hit slop makes up the rest of the touch target.
const HEIGHT = 40;

const styles = StyleSheet.create({
	button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: HEIGHT, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent' },
	...buttonVariants,
	inverse: { backgroundColor: colors.onAccent },
	inverseGhost: { borderColor: 'rgba(255, 255, 255, 0.6)' },
	grow: { flex: 1, paddingHorizontal: spacing.sm },
	fit: { flexGrow: 1, flexShrink: 1, paddingHorizontal: spacing.sm },
	disabled: { opacity: 0.5 },
	text: { ...typography.body, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
});

const contentColor = variant => {
	if (variant === 'inverse') return colors.crashBg;
	return variant === 'primary' || variant === 'danger' ? colors.onAccent : colors.text;
};

// busy: shows a spinner and takes no presses. grow, fit: the button shares a row with others.
export const Button = ({ label, icon, onPress, variant = 'primary', disabled = false, busy = false, grow = false, fit = false, haptic }) => {
	const { accent } = useTheme();
	const color = contentColor(variant);
	const inactive = disabled || busy;

	return (
		<Touchable
			style={[styles.button, styles[variant], variant === 'primary' && { backgroundColor: accent }, disabled && styles.disabled, grow && styles.grow, fit && styles.fit]}
			onPress={onPress}
			haptic={haptic}
			hitSlop={(MIN_TOUCH - HEIGHT) / 2}
			disabled={inactive}
			accessibilityState={{ disabled: inactive, busy }}
		>
			{busy ? <Spinner size={18} color={color} /> : icon && <Icon name={icon} size={18} color={color} />}
			<Text style={[styles.text, { color }]}>{label}</Text>
		</Touchable>
	);
};
