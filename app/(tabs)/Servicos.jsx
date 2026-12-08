import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
} from "react-native";
import { useState } from "react";
import { useAuth } from "../../src/hooks/useAuth";
import { useServiceCatalog } from "../../src/hooks/useServiceCatalog";
import { deactivateService } from "../../src/services/catalog";
import { formatCurrency } from "../../src/utils/date";
import SearchableList from "../../src/components/SearchableList";
import ServiceFormModal from "../../src/components/ServiceFormModal";
import InactiveList from "../../src/components/InactiveList";
import StatusToggle from "../../src/components/StatusToggle";

const COLORS = {
  // marca / estados
  accent: "#B76E79",
  danger: "#DC2626",

  // superfícies
  white: "#F5F0E6",
  card: "#F9F9F9",
  dropdownActive: "#F0F0F0",

  // textos
  black: "#000000",
  textDark: "#222222",
  text: "#333333",
  textSoft: "#444444",
  textMuted: "#666666",

  // bordas
  border: "#EEEEEE",
  borderStrong: "#DDDDDD",
};

export default function Servicos() {
  const { user } = useAuth();
  const isManager = user?.role === "MANAGER";

  const { query, setQuery, services, loading, refetch } = useServiceCatalog();

  const [formVisible, setFormVisible] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const [showInactive, setShowInactive] = useState(false);

  function openCreate() {
    setEditingService(null);
    setFormVisible(true);
  }

  function openEdit(service) {
    if (!isManager) return;
    setEditingService(service);
    setFormVisible(true);
  }

  function handleDeactivate(service) {
    const executarDesativacao = async () => {
      try {
        await deactivateService(service.id);
        refetch();
      } catch (err) {
        // erro já mostrado pelo interceptor global
      }
    };

    if (Platform.OS === "web") {
      if (
        window.confirm(
          `Tem certeza que deseja desativar "${service.name}"? Ele deixará de aparecer como opção em novos agendamentos.`
        )
      ) {
        executarDesativacao();
      }
      return;
    }

    Alert.alert(
      "Desativar serviço",
      `Tem certeza que deseja desativar "${service.name}"? Ele deixará de aparecer como opção em novos agendamentos.`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Desativar",
          style: "destructive",
          onPress: executarDesativacao,
        },
      ]
    );
  }

  // Lista apenas dos ativos para quando showInactive for false
  const activeItems = services
    .filter((s) => s.active !== false)
    .map((s) => ({
      ...s,
      label: s.name,
    }));

  const statusToggle = (
    <StatusToggle showInactive={showInactive} onChange={setShowInactive} />
  );

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: COLORS.white,
        padding: 20,
        paddingBottom: 0,
      }}
    >
      {showInactive ? (
        <InactiveList
          services={services}
          loading={loading}
          query={query}
          onSearchChange={setQuery}
          onRefresh={refetch}
          onEdit={openEdit}
          isManager={isManager}
          belowSearch={statusToggle}
        />
      ) : (
        <SearchableList
          items={activeItems}
          loading={loading}
          search={query}
          onSearchChange={setQuery}
          filterLocally={false}
          searchPlaceholder="Buscar serviço"
          iconSize={24}
          keyExtractor={(item) => item.id}
          refreshing={loading}
          onRefresh={refetch}
          belowSearch={statusToggle}
          emptyText={
            query
              ? "Nenhum serviço encontrado."
              : "Nenhum serviço ativo cadastrado."
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => openEdit(item)}
              disabled={!isManager}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.name}>{item.name}</Text>
                </View>
                <Text style={styles.detail}>
                  {formatCurrency(item.defaultPrice)} · {item.durationMinutes}{" "}
                  min
                </Text>
              </View>

              {isManager && (
                <TouchableOpacity
                  style={styles.deactivateButton}
                  onPress={() => handleDeactivate(item)}
                >
                  <Text style={styles.deactivateButtonText}>Desativar</Text>
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          )}
        />
      )}

      {isManager && !showInactive && (
        <TouchableOpacity style={styles.fab} onPress={openCreate}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}

      <ServiceFormModal
        visible={formVisible}
        service={editingService}
        onClose={() => setFormVisible(false)}
        onSaved={refetch}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dropdownContainer: {
    marginBottom: 12,
    zIndex: 10,
  },
  dropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.white,
  },
  dropdownButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.textDark,
  },
  dropdownArrow: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  dropdownMenu: {
    marginTop: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.white,
    overflow: "hidden",
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  dropdownItemActive: {
    backgroundColor: COLORS.dropdownActive,
  },
  dropdownItemText: {
    fontSize: 15,
    color: COLORS.textSoft,
  },
  dropdownItemTextActive: {
    fontWeight: "700",
    color: COLORS.black,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  name: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  detail: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  deactivateButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  deactivateButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "600",
    backgroundColor: COLORS.danger,
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    overflow: "hidden",
  },
  fab: {
    position: "absolute",
    right: 24,
    bottom: 110,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  fabText: { color: COLORS.white, fontSize: 30, lineHeight: 32 },
});