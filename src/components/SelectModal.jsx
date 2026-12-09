import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import SearchableList from "./SearchableList";

const COLORS = {
  primary: "#B76E79",
  primaryDark: "#B76E79",
  primaryMedium: "#B76E79",
  primaryLight: "#FAF0F5",
  primarySurface: "#FAF0F5",

  buttonBg: "#B76E79",
  buttonText: "#FFFFFF",

  background: "#F5F0E6",
  border: "#DDD",
  divider: "#E8E2D6",

  textPrimary: "#333333",
  textSecondary: "#666666",
  white: "#FFFFFF",
};

/**
 * items: [{ id, label, subtitle? }]
 *
 * Por dentro, usa o SearchableList (filtro local) pra busca + lista.
 * A key força o SearchableList a "reiniciar" (limpar o campo de busca)
 * toda vez que o modal reabre.
 */
export default function SelectModal({ visible, title, items, loading, onSelect, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <Text style={styles.title}>{title}</Text>

        <SearchableList
          key={visible ? "open" : "closed"}
          items={items}
          loading={loading}
          filterLocally
          searchPlaceholder="Buscar..."
          keyExtractor={(item) => item.id}
          emptyText="Nada encontrado."
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.item} onPress={() => onSelect(item)} activeOpacity={0.75}>
              <Text style={styles.itemLabel}>{item.label}</Text>
              {item.subtitle ? <Text style={styles.itemSubtitle}>{item.subtitle}</Text> : null}
            </TouchableOpacity>
          )}
        />

        <TouchableOpacity style={styles.closeButton} onPress={onClose} activeOpacity={0.85}>
          <Text style={styles.closeButtonText}>Fechar</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: COLORS.primaryDark,
    marginBottom: 16,
  },
  item: {
    backgroundColor: COLORS.white,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemLabel: {
    fontSize: 15,
    color: COLORS.textPrimary,
    fontWeight: "600",
  },
  itemSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeButton: {
    marginTop: 12,
    backgroundColor: COLORS.buttonBg,
    borderRadius: 15,
    padding: 14,
    alignItems: "center",
  },
  closeButtonText: {
    color: COLORS.buttonText,
    fontWeight: "bold",
    fontSize: 15,
  },
});