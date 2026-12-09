import { useCallback, useEffect, useRef, useState } from "react";
import { getClients, createClient as createClientService, updateClient as updateClientService } from "../services/clients";

export function useClients() {
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  const fetchClients = useCallback(async (q) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const data = await getClients(q ? { q } : {});
      if (id !== requestId.current) return;
      setClients(data);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const q = query.trim();
    const delay = q ? 400 : 0;
    const timeout = setTimeout(() => fetchClients(q), delay);
    return () => clearTimeout(timeout);
  }, [query, fetchClients]);

  useEffect(() => {
    return () => {
      requestId.current++;
    };
  }, []);

  const refetch = useCallback(() => fetchClients(query.trim()), [fetchClients, query]);

  const createClient = useCallback(async (payload) => {
    return await createClientService(payload);
  }, []);

  const updateClient = useCallback(async (id, payload) => {
    return await updateClientService(id, payload);
  }, []);

  return { query, setQuery, clients, loading, error, refetch, createClient, updateClient };
}