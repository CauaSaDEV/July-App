import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { G, Path, Circle } from "react-native-svg";

const SLICE_COLORS = [
  "#2F80ED",
  "#F5821F",
  "#27AE82",
  "#D9534F",
  "#9B51E0",
  "#00B8D9",
  "#E67E22",
  "#5C6B71",
];

function polarToCartesian(cx, cy, r, angleInDegrees) {
  const rad = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createSlicePath(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return [
    "M",
    cx,
    cy,
    "L",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    "Z",
  ].join(" ");
}

export default function PieChart({
  data = [],
  baseColor,
  formatValue = (v) => String(v),
}) {
  const validData = data.filter((item) => Number(item.value) > 0);
  const total = validData.reduce((acc, item) => acc + Number(item.value), 0);

  if (total <= 0) {
    return (
      <Text style={styles.empty}>Nenhum valor positivo para exibir.</Text>
    );
  }

  // Coloca a cor principal da página na primeira fatia e varia as demais
  const palette = baseColor
    ? [baseColor, ...SLICE_COLORS.filter((c) => c !== baseColor)]
    : SLICE_COLORS;

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;

  let currentAngle = 0;
  const slices = validData.map((item, index) => {
    const val = Number(item.value);
    const pct = (val / total) * 100;
    const sweep = (val / total) * 360;
    const slice = {
      ...item,
      value: val,
      pct,
      color: palette[index % palette.length],
      startAngle: currentAngle,
      endAngle: currentAngle + sweep,
    };
    currentAngle += sweep;
    return slice;
  });

  return (
    <View style={styles.container}>
      <Svg width={size} height={size}>
        <G>
          {slices.length === 1 ? (
            <Circle cx={cx} cy={cy} r={r} fill={slices[0].color} />
          ) : (
            slices.map((slice, idx) => (
              <Path
                key={`${slice.label}-${idx}`}
                d={createSlicePath(
                  cx,
                  cy,
                  r,
                  slice.startAngle,
                  slice.endAngle
                )}
                fill={slice.color}
                stroke="#F6F8F8"
                strokeWidth={2}
              />
            ))
          )}
          {/* Furo central estilo rosca (donut) para leitura mais limpa */}
          <Circle cx={cx} cy={cy} r={r * 0.48} fill="#F6F8F8" />
        </G>
      </Svg>

      <View style={styles.legend}>
        {slices.map((slice, idx) => (
          <View key={`${slice.label}-${idx}`} style={styles.legendRow}>
            <View
              style={[styles.legendDot, { backgroundColor: slice.color }]}
            />
            <Text style={styles.legendLabel} numberOfLines={1}>
              {slice.label}
            </Text>
            <Text style={styles.legendValue}>
              {formatValue(slice.value)} ({slice.pct.toFixed(0)}%)
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingTop: 4,
  },
  empty: {
    fontSize: 13,
    color: "#5C6B71",
    textAlign: "center",
    marginVertical: 16,
  },
  legend: {
    width: "100%",
    marginTop: 18,
    gap: 8,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E6ECEE",
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  legendLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "#12303A",
    marginRight: 8,
  },
  legendValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#12303A",
  },
});
