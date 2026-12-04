import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getAppointments,
  createAppointment,
  updateAppointment,
  finishAppointment,
  cancelAppointment,
} from "../services/appointments";
import { getClients } from "../services/clients";
import { getServiceCatalog } from "../services/catalog";
import { getUsers } from "../services/users";
import {
  combineDateAndTime,
  getMonthRange,
  toDateKey,
  todayDateKey,
} from "../utils/date";

const STATUS_DOT_COLOR = {
  SCHEDULED: "#D1779F",
  DONE: "#4CAF50",
  CANCELED: "#bbbbbb",
};

/**
 * Hook único de agendamentos:
 * - Calendário e lista do dia
 * - Opções dos seletores (clientes, serviços, profissionais)
 * - Mutações: salvar (criar/editar), cancelar e finalizar
 */
export function useAppointments() {
  // ---------- Calendário / lista ----------
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(todayDateKey());
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMonth = useCallback(async (monthDate) => {
    setLoading(true);
    setError(null);
    try {
      const { start, end } = getMonthRange(monthDate);
      const data = await getAppointments({ start, end });
      setAppointments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMonth(currentMonth);
  }, [currentMonth, fetchMonth]);

  const refetch = useCallback(() => fetchMonth(currentMonth), [currentMonth, fetchMonth]);

  const markedDates = useMemo(() => {
    const marks = {};
    appointments.forEach((appt) => {
      const key = toDateKey(appt.startAt);
      if (!marks[key]) {
        marks[key] = {
          marked: true,
          dotColor: STATUS_DOT_COLOR[appt.status] ?? "#D1779F",
        };
      }
    });
    marks[selectedDate] = {
      ...(marks[selectedDate] || {}),
      selected: true,
      selectedColor: "#f4c5e9",
    };
    return marks;
  }, [appointments, selectedDate]);

  const dayAppointments = useMemo(() => {
    return appointments
      .filter((a) => toDateKey(a.startAt) === selectedDate)
      .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  }, [appointments, selectedDate]);

  // ---------- Opções dos seletores ----------
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const [clientRes, serviceRes, userRes] = await Promise.all([
        getClients(),
        getServiceCatalog(),
        getUsers(),
      ]);

      setClients(
        clientRes.map((c) => ({ id: c.id, label: c.name, subtitle: c.phone, notes: c.notes, }))
      );

      setServices(
        serviceRes
          .filter((s) => s.active !== false)
          .map((s) => {
            const price = s.defaultPrice ?? s.price;
            return {
              id: s.id,
              label: s.name,
              price,
              durationMinutes: s.durationMinutes,
              subtitle: `R$ ${price ?? "0.00"} · ${s.durationMinutes} min`,
            };
          })
      );

      setStaffList(
        userRes
          .filter((u) => u.active !== false)
          .map((u) => ({ id: u.id, label: u.name, subtitle: u.role }))
      );
    } catch (err) {
      // Tratado no interceptor
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  // ---------- Mutações ----------

  // Cria (sem id) ou edita (com id). Retorna { ok: true } ou { ok: false, error? }
  const saveAppointment = useCallback(
    async ({ id, client, staff, service, dateKey, startTime, endTime, notes }) => {
      if (!client) return { ok: false, error: "Selecione um cliente." };
      if (!staff) return { ok: false, error: "Selecione um profissional." };
      if (!service?.id) return { ok: false, error: "Selecione um serviço para continuar." };

      const startAt = combineDateAndTime(dateKey, startTime);
      const endAt = combineDateAndTime(dateKey, endTime);

      if (endAt <= startAt) {
        return { ok: false, error: "O horário de término deve ser depois do início." };
      }

      const payload = {
        clientId: client.id,
        staffId: staff.id,
        serviceItemId: service.id,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        notes: notes || undefined,
      };

      try {
        if (id) {
          await updateAppointment(id, payload);
        } else {
          await createAppointment(payload);
        }
        await refetch();
        return { ok: true };
      } catch (err) {
        // Erro tratado no interceptor
        return { ok: false };
      }
    },
    [refetch]
  );

  const confirmAppointment = useCallback(
    async (id, paymentDetails = {}) => {
      await finishAppointment(id, paymentDetails);
      await refetch();
      return true;
    },
    [refetch]
  );

  const handleCancelAppointment = useCallback(
    async (id) => {
      await cancelAppointment(id);
      await refetch();
      return true;
    },
    [refetch]
  );

  return {
    // calendário / lista
    currentMonth,
    setCurrentMonth,
    selectedDate,
    setSelectedDate,
    appointments,
    markedDates,
    dayAppointments,
    loading,
    error,
    refetch,
    // opções
    clients,
    services,
    staffList,
    loadingOptions,
    loadOptions,
    // mutações
    saveAppointment,
    confirmAppointment,
    cancelAppointment: handleCancelAppointment,
  };
}