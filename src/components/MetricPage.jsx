import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import HorizontalBarChart from "./HorizontalBarChart";
import PieChart from "./PieChart";

const COLORS = {
  // textos
  ink: "#12303A",
  textMuted: "#5C6B71",

  // superfícies
  white: "#FFFFFF",
  chartBackground: "#F6F8F8",

  // bordas / fundo do seletor
  border: "#E6ECEE",

  // estados
  error: "#B3261E",

  // auxiliares
  shadow: "#000000",
};

const CHART_OPTIONS = [
  { key: "bar", label: "Barras", icon: "bar-chart-outline" },
  { key: "pie", label: "Rosca", icon: "pie-chart-outline" },
];

function formatUpdatedAt(date) {
  if (!date) return "";
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MetricPage({
  title,
  titleColor,
  headerColor,
  barColor,
  periodLabel,
  totalText,
  data = [],
  integer = false,
  formatValue,
  formatTick,
  loading = false,
  error = null,
  updatedAt = null,
}) {
  const [chartType, setChartType] = useState("bar"); // "bar" | "pie"
  const hasData = data.length > 0;

  let status = "";
  let statusIsError = false;
  if (loading) {
    status = "Atualizando…";
  } else if (error) {
    status =
      "Não foi possível atualizar. Puxe a tela para baixo para tentar de novo.";
    statusIsError = true;
  } else if (updatedAt) {
    status = `Atualizado às ${formatUpdatedAt(updatedAt)}`;
  }

  return (
    <View style={styles.page}>
      <View style={[styles.header, { backgroundColor: headerColor }]}>
        <Text
          style={[styles.headerTitle, { color: titleColor || COLORS.ink }]}
          accessibilityRole="header"
        >
          {title}
        </Text>
      </View>

      <View style={styles.sheet}>
        <Text style={styles.period}>Período: {periodLabel}</Text>

        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>TOTAL:</Text>
          <Text style={styles.totalValue}>{totalText}</Text>
        </View>

        <View style={styles.chartCard}>
          <View style={styles.chartHeaderRow}>
            <Text style={styles.chartTitle}>Distribuição no período</Text>
            <Text style={styles.chartSubtitle}>
              Ordem decrescente · Desempate alfabético
            </Text>
          </View>

          {loading && !hasData ? (
            <ActivityIndicator color={barColor} style={styles.loading} />
          ) : !hasData ? (
            <Text style={styles.empty}>
              Nenhum dado encontrado neste período.
            </Text>
          ) : chartType === "pie" ? (
            <PieChart
              data={data}
              baseColor={barColor}
              formatValue={formatValue}
            />
          ) : (
            <HorizontalBarChart
              data={data}
              color={barColor}
              integer={integer}
              formatValue={formatValue}
              formatTick={formatTick}
            />
          )}
        </View>

        {hasData && (
          <View style={styles.selector}>
            {CHART_OPTIONS.map((option) => {
              const selected = chartType === option.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  style={[
                    styles.selectorBtn,
                    selected && { backgroundColor: barColor },
                  ]}
                  onPress={() => setChartType(option.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Gráfico de ${option.label.toLowerCase()}`}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={option.icon}
                    size={18}
                    color={selected ? COLORS.white : COLORS.ink}
                  />
                  <Text
                    style={[
                      styles.selectorText,
                      selected && styles.selectorTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {!!status && (
          <Text
            style={[styles.status, statusIsError && styles.statusError]}
            accessibilityLiveRegion="polite"
          >
            {status}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 500,
  },
  header: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.ink,
  },
  sheet: {
    marginTop: -18,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  period: {
    fontSize: 14,
    color: COLORS.ink,
    marginBottom: 12,
  },
  totalCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderRadius: 14,
    paddingVertical: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
  },
  totalLabel: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  totalValue: {
    fontSize: 26,
    fontWeight: "700",
    color: COLORS.ink,
    marginTop: 2,
  },
  chartCard: {
    backgroundColor: COLORS.chartBackground,
    borderRadius: 18,
    padding: 16,
  },
  chartHeaderRow: {
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
  },
  chartSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  loading: {
    marginVertical: 24,
  },
  empty: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: "center",
    marginVertical: 24,
  },
  selector: {
    flexDirection: "row",
    marginTop: 16,
    backgroundColor: COLORS.border,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  selectorBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 9,
  },
  selectorText: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.ink,
  },
  selectorTextSelected: {
    color: COLORS.white,
  },
  status: {
    marginTop: 12,
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  statusError: {
    color: COLORS.error,
  },
});