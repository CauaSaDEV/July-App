import { useCallback, useEffect, useState } from "react";
import {
  getServiceCatalog,
  createService,
  updateService,
  deactivateService,
  activateService,
} from "../services/catalog";

/**
 * Gerencia o catálogo de serviços: listagem com busca (debounce 400ms) e mutações.
 */
export function useServiceCatalog() {
  const [query, setQuery] = useState("");
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const fetchServices = useCallback(async (q) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getServiceCatalog(q ? { q } : {});
      setServices(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      fetchServices(query);
    }, 400);
    return () => clearTimeout(timeout);
  }, [query, fetchServices]);

  const handleCreate = async (payload) => {
    setSaving(true);
    try {
      const created = await createService(payload);
      await fetchServices(query);
      return created;
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (id, payload) => {
    setSaving(true);
    try {
      const updated = await updateService(id, payload);
      setServices((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
      return updated;
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (service) => {
    setSaving(true);
    try {
      const updated = service.active
        ? await deactivateService(service.id)
        : await activateService(service.id);

      setServices((prev) =>
        prev.map((item) => (item.id === service.id ? updated : item))
      );
      return updated;
    } finally {
      setSaving(false);
    }
  };

  return {
    query,
    setQuery,
    services,
    loading,
    saving,
    error,
    refetch: () => fetchServices(query),
    createService: handleCreate,
    updateService: handleUpdate,
    toggleActive: handleToggleActive,
  };
}
