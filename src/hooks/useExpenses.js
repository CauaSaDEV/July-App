import { useCallback, useState } from "react";
import {
  getExpensesSummary,
  getExpenseEntries,
  createExpenseEntry,
  cancelExpenseEntry,
  getExpenseCategories,
  createExpenseCategory,
} from "../services/expenses";
import { getMonthRange } from "../utils/date";

export function useExpenses(selectedDate) {
  const [expenseSummary, setExpenseSummary] = useState(null);
  const [expenseEntries, setExpenseEntries] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const base = selectedDate ?? new Date();
  const year = base.getFullYear();
  const month = base.getMonth();

  // ---------- Listagem do mês ----------
  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { start, end } = getMonthRange(new Date(year, month, 1));

      const [summaryResponse, entriesResponse] = await Promise.all([
        getExpensesSummary(start, end),
        getExpenseEntries({ start, end }),
      ]);

      setExpenseSummary(summaryResponse || null);
      setExpenseEntries(Array.isArray(entriesResponse) ? entriesResponse : []);
    } catch (err) {
      console.log(
        "[useExpenses] Erro ao carregar despesas:",
        err?.response?.data || err,
      );
      setError(err);
      setExpenseSummary(null);
      setExpenseEntries([]);
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  // ---------- Categorias ----------
  const loadCategories = useCallback(async () => {
    try {
      const data = await getExpenseCategories({ active: true });
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setCategories([]);
    }
  }, []);

  // Retorna a categoria criada. Se falhar, lança o erro para a tela tratar.
  const addCategory = useCallback(async ({ name, description }) => {
    const created = await createExpenseCategory({
      name: name.trim(),
      description: description?.trim() || undefined,
    });
    setCategories((prev) => [...prev, created]);
    return created;
  }, []);

  // ---------- Criar / cancelar ----------
  // A tela passa os dados do formulário; o hook monta o payload.
  const createExpense = useCallback(
    async ({ title, amount, categoryId, paymentMethod, date }) => {
      setSaving(true);
      try {
        return await createExpenseEntry({
          categoryId,
          title: title.trim(),
          amount,
          discount: 0,
          paymentMethod,
          paymentStatus: "PAID",
          occurredAt: date.toISOString(),
          competenceMonth: date.getMonth() + 1,
          competenceYear: date.getFullYear(),
        });
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const cancelExpense = useCallback(async (id) => {
    return cancelExpenseEntry(id);
  }, []);

  return {
    expenseSummary,
    expenseEntries,
    categories,
    loading,
    saving,
    error,
    loadExpenses,
    loadCategories,
    addCategory,
    createExpense,
    cancelExpense,
  };
}
