import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Text } from '../ui/Text';

export interface Slice {
  label: string;
  value: number;
  color: string;
}

interface Props {
  slices: Slice[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}

function polar(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, radius: number, start: number, end: number): string {
  const from = polar(cx, cy, radius, end);
  const to = polar(cx, cy, radius, start);
  const largeArc = end - start <= 180 ? 0 : 1;
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 ${largeArc} 0 ${to.x} ${to.y}`;
}

/**
 * Pending vs In Progress vs Completed (§8 "suggested charts").
 * Drawn with react-native-svg rather than a charting library, so the app ships
 * one small dependency instead of a large one (§17).
 */
export function DoughnutChart({
  slices,
  size = 170,
  thickness = 22,
  centerLabel = 'Total',
  centerValue,
}: Props) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const radius = (size - thickness) / 2;
  const cx = size / 2;
  const cy = size / 2;

  let cursor = 0;
  const arcs = slices
    .filter((slice) => slice.value > 0)
    .map((slice) => {
      const sweep = (slice.value / total) * 360;
      // A full circle cannot be drawn as a single arc; cap it just short.
      const end = cursor + Math.min(sweep, 359.99);
      const path = arcPath(cx, cy, radius, cursor, end);
      cursor = end;
      return { ...slice, path };
    });

  return (
    <View className="items-center">
      <View className="relative">
        <Svg width={size} height={size}>
          <G>
            <Circle
              cx={cx}
              cy={cy}
              r={radius}
              stroke="#EEEAF5"
              strokeWidth={thickness}
              fill="none"
              opacity={total === 0 ? 1 : 0.35}
            />
            {arcs.map((arc) => (
              <Path
                key={arc.label}
                d={arc.path}
                stroke={arc.color}
                strokeWidth={thickness}
                strokeLinecap="butt"
                fill="none"
              />
            ))}
          </G>
        </Svg>
        <View className="absolute inset-0 items-center justify-center">
          <Text variant="display" className="text-2xl">
            {centerValue ?? String(total)}
          </Text>
          <Text variant="caption">{centerLabel}</Text>
        </View>
      </View>

      <View className="mt-4 w-full flex-row flex-wrap justify-center gap-x-4 gap-y-2">
        {slices.map((slice) => (
          <View key={slice.label} className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: slice.color }} />
            <Text variant="caption">
              {slice.label} {slice.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
