import { useMemo, useState } from "react";
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const COLORS = {
  primary: "#CE9DBB",
  card: "#FFFFFF",
  border: "#EEEEEE",
  text: "#333333",
  placeholder: "#999999",
};

/**
 * Busca + lista reutilizável.
 *
 * Dois modos de uso:
 * 1) Filtro local: passa só `items` (com campo `label`) e deixa o componente
 *    filtrar sozinho por texto digitado (ex: SelectModal, listas já carregadas).
 * 2) Busca remota: passa `search` + `onSearchChange` controlados de fora
 *    (ex: tela de Clientes/Serviços, que busca via API com debounce).
 *    Nesse caso passe `filterLocally={false}` pra não filtrar duas vezes.
 */

export default function SearchableList({
  items,
  loading = false,
  search,
  onSearchChange,
  filterLocally = true,
  searchPlaceholder = "Buscar...",
  iconSize = 22, // <-- Ajuste aqui o tamanho da lupa (ex: 22, 24, 26)
  keyExtractor,
  renderItem,
  emptyText = "Nada encontrado.",
  refreshing,
  onRefresh,
  style,
  belowSearch,
}) {
  const [internalSearch, setInternalSearch] = useState("");
  const isControlled = typeof search === "string" && !!onSearchChange;
  const searchValue = isControlled ? search : internalSearch;

  const displayedItems = useMemo(() => {
    if (!filterLocally) return items;
    if (!searchValue.trim()) return items;
    const q = searchValue.toLowerCase();
    return items.filter((item) => (item.label ?? "").toLowerCase().includes(q));
  }, [items, searchValue, filterLocally]);

  function handleChange(text) {
    if (isControlled) {
      onSearchChange(text);
    } else {
      setInternalSearch(text);
    }
  }

  return (
    <View style={[{ flex: 1 }, style]}>
      {/* Container da barra de busca com ícone */}
      <View style={styles.searchContainer}>
        <Ionicons
          name="search-outline"
          size={iconSize}
          color={COLORS.placeholder}
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder={searchPlaceholder}
          placeholderTextColor={COLORS.placeholder}
          value={searchValue}
          onChangeText={handleChange}
        />
      </View>

      {belowSearch}

      {loading && displayedItems.length === 0 ? (
        <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={displayedItems}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
  },
  list: { paddingBottom: 150 },
  empty: { textAlign: "center", color: COLORS.placeholder, marginTop: 40 },
});