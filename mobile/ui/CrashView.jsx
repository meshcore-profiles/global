import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, MIN_TOUCH, radius, spacing, typography } from '@app/theme';
import { Button } from './Button';
import { Chevron } from './Chevron';
import { copyText } from './copyText';
import { describeCrash } from './crashDetails';
import { Icon } from './Icon';
import { Touchable } from './Touchable';

const PREVIEW_LINES = 10;
// Below this height (a phone held sideways) pinned buttons would leave no room for the content.
const PINNED_FOOTER_MIN_HEIGHT = 500;
const RULE = 'rgba(255, 255, 255, 0.2)';

const styles = StyleSheet.create({
	root: { flex: 1, backgroundColor: colors.crashBg },
	content: { flexGrow: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.lg },
	head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
	headText: { flex: 1 },
	title: { ...typography.label, fontSize: 20, lineHeight: 24, fontWeight: '700', color: colors.onAccent },
	message: { ...typography.body, color: colors.onAccent },
	card: { borderRadius: radius.md, backgroundColor: 'rgba(0, 0, 0, 0.25)', overflow: 'hidden' },
	cardTitle: { ...typography.body, fontWeight: '700', color: colors.onAccent, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: RULE },
	rows: { gap: spacing.sm, paddingVertical: spacing.md },
	row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.md },
	rowLabel: { ...typography.secondary, color: colors.onAccent, opacity: 0.75 },
	rowValue: { ...typography.secondary, color: colors.onAccent, fontWeight: '600', flex: 1, textAlign: 'right' },
	detailsText: { fontFamily: 'monospace', fontSize: 12, lineHeight: 18, color: colors.onAccent, padding: spacing.md },
	toggle: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderTopWidth: 1, borderTopColor: RULE },
	toggleText: { ...typography.body, fontWeight: '700', color: colors.onAccent },
	footer: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
	footerInline: { paddingHorizontal: 0, paddingTop: 0 },
});

const CopyButton = ({ text, labels }) => {
	const [status, setStatus] = useState('copy');

	const copy = async () => {
		try {
			await copyText(text);
			setStatus('copied');
		} catch (err) {
			console.warn('Error details not copied:', err.message);
			setStatus('copyFailed');
		}
	};

	return <Button variant="inverseGhost" icon={status === 'copied' ? 'check' : 'copy'} label={labels[status]} onPress={copy} />;
};

const InfoCard = ({ title, rows }) => (
	<View style={styles.card}>
		<Text style={styles.cardTitle} accessibilityRole="header">{title}</Text>
		<View style={styles.rows}>
			{rows.map(({ label, value }) => (
				<View key={label} style={styles.row} accessible>
					<Text style={styles.rowLabel}>{label}</Text>
					<Text style={styles.rowValue}>{value}</Text>
				</View>
			))}
		</View>
	</View>
);

const Details = ({ text, labels }) => {
	const [expanded, setExpanded] = useState(false);

	return (
		<View style={styles.card}>
			<Text style={styles.cardTitle} accessibilityRole="header">{labels.details}</Text>
			<Text style={styles.detailsText} numberOfLines={expanded ? undefined : PREVIEW_LINES} selectable>{text}</Text>
			<Touchable style={styles.toggle} onPress={() => setExpanded(current => !current)} accessibilityState={{ expanded }}>
				<Text style={styles.toggleText}>{expanded ? labels.collapse : labels.expand}</Text>
				<Chevron up={expanded} color={colors.onAccent} />
			</Touchable>
		</View>
	);
};

// sections: [{ title, rows: [{ label, value }] }]; labels: details, expand, collapse, copy, copied, copyFailed.
export const CrashView = ({ title, message, sections, error, componentStack, labels, secondaryAction, action }) => {
	const insets = useSafeAreaInsets();
	const pinned = useWindowDimensions().height >= PINNED_FOOTER_MIN_HEIGHT;
	const details = describeCrash(error, componentStack);
	const report = [...sections.flatMap(section => section.rows.map(({ label, value }) => `${label}: ${value}`)), '', details].join('\n');

	const footer = (
		<View style={[styles.footer, !pinned && styles.footerInline]}>
			<CopyButton text={report} labels={labels} />
			{secondaryAction && <Button variant="inverseGhost" {...secondaryAction} />}
			<Button variant="inverse" {...action} />
		</View>
	);

	return (
		<View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.lg, paddingLeft: insets.left, paddingRight: insets.right }]}>
			<StatusBar style="light" />
			<ScrollView contentContainerStyle={styles.content}>
				<View style={styles.head}>
					<Icon name="warning" size={40} color={colors.onAccent} />
					<View style={styles.headText}>
						<Text style={styles.title} accessibilityRole="header">{title}</Text>
						<Text style={styles.message}>{message}</Text>
					</View>
				</View>
				{sections.map(section => <InfoCard key={section.title} {...section} />)}
				<Details text={details} labels={labels} />
				{!pinned && footer}
			</ScrollView>
			{pinned && footer}
		</View>
	);
};
