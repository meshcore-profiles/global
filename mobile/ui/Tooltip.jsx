import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { colors, radius, spacing, surface, typography } from '@app/theme';
import { Backdrop, OverlayModal } from '@app/ui/Overlay';
import { haptics } from './haptics';
import { Touchable } from './Touchable';

const MAX_WIDTH = 260;
const ARROW_WIDTH = 14;
const ARROW_HEIGHT = 7;
const GAP = ARROW_HEIGHT + 2;
const HIDE_AFTER_MS = 5000;

const styles = StyleSheet.create({
	bubble: { ...surface, position: 'absolute', maxWidth: MAX_WIDTH, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
	wide: { width: MAX_WIDTH },
	text: { ...typography.secondary, color: colors.text },
	arrow: { position: 'absolute' },
});

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// The tip of the bubble, put inside it: above its top edge (up) or under the bottom one. The slopes alone are stroked: the open side covers the border
// of the bubble, so both read as one shape.
const Arrow = ({ up, left }) => (
	<Svg width={ARROW_WIDTH} height={ARROW_HEIGHT} style={[styles.arrow, { left }, up ? { top: -ARROW_HEIGHT } : { bottom: -ARROW_HEIGHT }]}>
		<Path
			d={up ? `M0 ${ARROW_HEIGHT}L${ARROW_WIDTH / 2} 0L${ARROW_WIDTH} ${ARROW_HEIGHT}` : `M0 0L${ARROW_WIDTH / 2} ${ARROW_HEIGHT}L${ARROW_WIDTH} 0`}
			fill={surface.backgroundColor}
			stroke={surface.borderColor}
			strokeWidth={surface.borderWidth}
		/>
	</Svg>
);

// Mounted only while shown; it stays invisible until its size is measured, which decides the side it opens on.
const Bubble = ({ text, content, anchor, onClose }) => {
	const insets = useSafeAreaInsets();
	const { width: windowWidth, height: windowHeight } = useWindowDimensions();
	const [size, setSize] = useState(null);

	useEffect(() => {
		const timer = setTimeout(onClose, HIDE_AFTER_MS);
		return () => clearTimeout(timer);
	}, [onClose]);

	const width = size?.width ?? 0;
	const roomAbove = anchor.y - insets.top - GAP;
	const roomBelow = windowHeight - insets.bottom - anchor.y - anchor.height - GAP;
	const below = (size?.height ?? 0) > roomAbove && roomBelow > roomAbove;
	const center = anchor.x + anchor.width / 2;
	const left = clamp(center - width / 2, spacing.sm, Math.max(spacing.sm, windowWidth - width - spacing.sm));
	const arrowLeft = clamp(center - left - ARROW_WIDTH / 2, radius.sm, Math.max(radius.sm, width - radius.sm - ARROW_WIDTH)) - surface.borderWidth;
	const position = below ? { top: anchor.y + anchor.height + GAP } : { bottom: windowHeight - anchor.y + GAP };

	return (
		<OverlayModal animationType="fade" onRequestClose={onClose}>
			<Backdrop dimmed={false} onPress={onClose} label={text} />
			<View
				style={[styles.bubble, content && styles.wide, position, { left, opacity: size ? 1 : 0 }]}
				pointerEvents="none"
				onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
				accessibilityLiveRegion="polite"
			>
				{content ?? <Text style={styles.text}>{text}</Text>}
				<Arrow up={below} left={arrowLeft} />
			</View>
		</OverlayModal>
	);
};

// A tap shows text (or content) next to the trigger; a trigger with a tap of its own (onPress) shows it when held instead.
export const Tooltip = ({ text, content, onPress, children, ...props }) => {
	const ref = useRef(null);
	const [anchor, setAnchor] = useState(null);
	const close = useCallback(() => setAnchor(null), []);

	const show = () => {
		haptics.select();
		ref.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
	};

	return (
		<>
			<Touchable ref={ref} collapsable={false} haptic={onPress ? 'tap' : null} onPress={onPress ?? show} onLongPress={onPress ? show : undefined} accessibilityHint={onPress ? undefined : text} {...props}>
				{children}
			</Touchable>
			{anchor && <Bubble text={text} content={content} anchor={anchor} onClose={close} />}
		</>
	);
};
