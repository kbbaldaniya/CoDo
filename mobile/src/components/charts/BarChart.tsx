import { Fragment } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { Text } from '../ui/Text';
import { useResponsive } from '../../hooks/useResponsive';

export interface BarSeries {
  key: string;
  label: string;
  color: string;
  values: number[];
}

interface Props {
  labels: string[];
  series: BarSeries[];
  height?: number;
  /** Shown when every value is zero, instead of an empty grid. */
  emptyMessage?: string;
}

/**
 * Grouped bar chart for "tasks completed by day" (§8).
 * Values come from recorded completion events, never from item creation.
 */
export function BarChart({ labels, series, height = 180, emptyMessage }: Props) {
  const { width: screenWidth, gutter } = useResponsive();
  const horizontalPadding = gutter === 'px-8' ? 64 : gutter === 'px-6' ? 48 : 32;
  const width = Math.max(260, Math.min(screenWidth - horizontalPadding - 32, 720));

  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const allZero = series.every((s) => s.values.every((v) => v === 0));

  const paddingLeft = 28;
  const paddingBottom = 24;
  const paddingTop = 8;
  const plotWidth = width - paddingLeft - 8;
  const plotHeight = height - paddingBottom - paddingTop;

  const groupCount = labels.length || 1;
  const groupWidth = plotWidth / groupCount;
  const barWidth = Math.max(3, (groupWidth - 6) / series.length);

  const gridLines = [0, 0.5, 1];

  if (allZero && emptyMessage) {
    return (
      <View className="items-center justify-center py-10">
        <Text variant="caption">{emptyMessage}</Text>
      </View>
    );
  }

  return (
    <View>
      <Svg width={width} height={height}>
        {gridLines.map((ratio) => {
          const y = paddingTop + plotHeight * (1 - ratio);
          return (
            <Fragment key={`grid-${ratio}`}>
              <Line
                x1={paddingLeft}
                y1={y}
                x2={width - 8}
                y2={y}
                stroke="#EEEAF5"
                strokeWidth={1}
              />
              <SvgText x={paddingLeft - 6} y={y + 4} fontSize={9} fill="#A09BAC" textAnchor="end">
                {Math.round(max * ratio)}
              </SvgText>
            </Fragment>
          );
        })}

        {labels.map((label, index) => (
          <Fragment key={`group-${label}-${index}`}>
            {series.map((entry, seriesIndex) => {
              const value = entry.values[index] ?? 0;
              const barHeight = (value / max) * plotHeight;
              const x = paddingLeft + index * groupWidth + 3 + seriesIndex * barWidth;
              return (
                <Rect
                  key={`${entry.key}-${label}`}
                  x={x}
                  y={paddingTop + plotHeight - barHeight}
                  width={Math.max(2, barWidth - 1.5)}
                  height={Math.max(value > 0 ? 2 : 0, barHeight)}
                  rx={2}
                  fill={entry.color}
                />
              );
            })}
            {index % Math.ceil(groupCount / 7) === 0 ? (
              <SvgText
                x={paddingLeft + index * groupWidth + groupWidth / 2}
                y={height - 8}
                fontSize={9}
                fill="#A09BAC"
                textAnchor="middle"
              >
                {label}
              </SvgText>
            ) : null}
          </Fragment>
        ))}
      </Svg>

      <View className="mt-2 flex-row flex-wrap gap-x-4 gap-y-1">
        {series.map((entry) => (
          <View key={entry.key} className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: entry.color }} />
            <Text variant="caption">{entry.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
