import { createElement, memo, useMemo } from 'react';
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { colors } from '@app/theme';
import { ICONS } from '@app/ui/iconData';

const SHAPES = { Circle, Line, Path, Polygon, Polyline, Rect };

// A glyph of the website's sprite, generated into the app's ui/iconData.js. "currentColor" in the source becomes the color prop.
export const Icon = memo(({ name, size = 22, color = colors.text }) => {
	const spec = ICONS[name];
	const shapes = useMemo(() => spec?.nodes.map(([tag, props], index) => {
		const resolved = Object.fromEntries(Object.entries(props).map(([key, value]) => [key, value === 'currentColor' ? color : value]));
		return createElement(SHAPES[tag], { key: index, ...resolved });
	}), [spec, color]);

	if (!spec) return null;

	const stroke = spec.strokeWidth ? { stroke: color, strokeWidth: spec.strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' } : {};

	return <Svg width={size} height={size} viewBox={spec.viewBox} fill={spec.fill ? color : 'none'} {...stroke}>{shapes}</Svg>;
});
