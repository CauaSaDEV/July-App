import { useCallback, useMemo, useState } from "react";
import { getFinanceRecords, getFinanceSummary } from "../services/finance";
import { getMonthRange } from "../utils/date";
import { buildDashboardData } from "../utils/chartData";

// selectedDate é opcional: sem ele, usa o mês atual (como antes).
export function useFinanceDashboard(selectedDate) {
  const [paidRecords, setPaidRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  // Só números nas dependências, para o refetch não mudar a cada render
  const base = selectedDate ?? new Date();
  const year = base.getFullYear();
  const month = base.getMonth();

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { start, end } = getMonthRange(new Date(year, month, 1));

      const [response, summaryResponse] = await Promise.all([
        getFinanceRecords({
          status: "PAID",
          receivedStart: start,
          receivedEnd: end,
          start,
          end,
        }),
        getFinanceSummary(start, end),
      ]);

      // Segurança extra: só registros pagos entram nos gráficos.
      const paid = Array.isArray(response)
        ? response.filter((record) => record?.paymentStatus === "PAID")
        : [];

      setPaidRecords(paid);
      setSummary(summaryResponse || null);
      setUpdatedAt(new Date());
    } catch (err) {
      console.log(
        "[useFinanceDashboard] Erro ao carregar financeiro:",
        err?.response?.data || err,
      );
      setError(err);
      setPaidRecords([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  const data = useMemo(() => buildDashboardData(paidRecords), [paidRecords]);

  return {
    ...data,
    paidRecords,
    summary,
    loading,
    error,
    updatedAt,
    refetch,
  };
}