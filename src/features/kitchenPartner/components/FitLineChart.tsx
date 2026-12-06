import React, { useState } from 'react';
import { View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import type { lineDataItem } from 'react-native-gifted-charts';

const INITIAL_SPACING = 40;
const END_SPACING = 36;

/** Chart width and per-point spacing for a card body `measuredWidth` px wide (0 until measured). */
export function fitChartLayout(measuredWidth: number, points: number) {
  const count = Math.max(points, 2);
  const chartWidth = Math.max(measuredWidth - 24, 0);
  const spacing =
    chartWidth > 0 ? Math.max((chartWidth - INITIAL_SPACING - END_SPACING) / (count - 1), 24) : 40;
  return { chartWidth, spacing, initial: INITIAL_SPACING, end: END_SPACING };
}

/**
 * react-native-gifted-charts sizes itself from a fixed `spacing` (40) unless it is given a width, so on a
 * 6-7 point series it filled only the left half of its card and clipped the x labels. This measures the
 * card body and hands the chart that width (minus the y-axis gutter) so the series spans the whole card.
 */
export default function FitLineChart(props: Omit<React.ComponentProps<typeof LineChart>, 'width' | 'data'> & { data: lineDataItem[] }) {
  const [w, setW] = useState(0);
  const { chartWidth, spacing, initial, end } = fitChartLayout(w, props.data.length);
  // A bezier curve overshoots below the axis next to a zero value; fall back to straight segments then.
  const hasZero = props.data.some((d) => (d.value ?? 0) <= 0);
  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} style={{ alignSelf: 'stretch' }}>
      {w > 0 ? <LineChart {...props} curved={props.curved && !hasZero} width={chartWidth} spacing={spacing} initialSpacing={initial} endSpacing={end} /> : null}
    </View>
  );
}
