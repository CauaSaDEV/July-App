import { useCallback, useEffect, useState } from "react";
import { getAppointments } from "../services/appointments";
import { getCurrentMonthRange, getCurrentWeekRange, getCurrentDayRange, toDateKey, todayDateKey } from "../utils/date";

function getRangeByViewMode(viewMode) {
  if (viewMode === "DAY"){
    return getCurrentDayRange();
}

if (viewMode === "MONTH"){
  return getCurrentMonthRange();
}

return getCurrentWeekRange();
}


export function useHomeData(role, viewMode = "WEEK") {
  const [periodAppointments, setPeriodAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { start, end } = getRangeByViewMode(viewMode);
      const data = await getAppointments({ start, end });
      setPeriodAppointments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.log("[useHomeData] Erro ao carregar agendamentos:", err);
      setError(err);
      setPeriodAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [role, viewMode]);

  useEffect(() => {
    if (role !== undefined && role !== null) {
      fetchData();
    }
  }, [fetchData, role]);

  const safeWeek = Array.isArray( periodAppointments) ? periodAppointments : [];

  const today = todayDateKey();
  const todayAppointments = safeWeek.filter(
    (a) => a?.startAt && toDateKey(a.startAt) === today,
  );

  
  const nextAppointments = safeWeek
    .filter((a) => a?.status === "SCHEDULED")
    .sort((a, b) => new Date(a?.startAt) - new Date(b?.startAt));

  return {
    appointments: todayAppointments, 
    weekAppointments: safeWeek,
    nextAppointments,
    loading,
    error,
    role,
    refetch: fetchData,
  };
}
