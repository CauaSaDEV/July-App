import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from "react-native";
import { useState, useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../src/hooks/useAuth";
import AgendaCalendar from "../../src/components/AppointmentCalendar";
import { useAppointments } from "../../src/hooks/useAppointments";
import { formatTime } from "../../src/utils/date";
import { abrirWhatsApp } from "../../src/utils/whatsapp";
import AppointmentFormModal from "../../src/components/AppointmentFormModal";
import AppointmentDetailModal from "../../src/components/AppointmentDetailModal";
import RetroactiveLaunchModal from "../../src/components/RetroactiveLaunchModal";

const COLORS = {
  primary: "#B76E79",
  primaryDark: "#B76E79",
  primaryMedium: "#B76E79",
  primaryLight: "#FAF0F5",
  primarySurface: "#FAF0F5",

  statusScheduled: "#D1779F",
  statusDone: "#4CAF50",
  statusCanceled: "#bbbbbb",
  statusFallback: "#fcfcfc",

  whatsapp: "#25D366",
  whatsappBg: "#E8F8EE",

  background: "#F5F0E6",
  surface: "#f9f9f9",
  border: "#eeeeee",
  textPrimary: "#333333",
  textSecondary: "#888888",
  textMuted: "#999999",
  white: "#ffffff",
  shadow: "#000000",
};

const STATUS_COLORS = {
  SCHEDULED: COLORS.statusScheduled,
  DONE: COLORS.statusDone,
  CANCELED: COLORS.statusCanceled,
};

export default function Agendamentos() {
  const { user } = useAuth();
  const isManager = user?.role === "MANAGER";

  const {
    setCurrentMonth,
    selectedDate,
    setSelectedDate,
    markedDates,
    dayAppointments,
    loading,
    refetch,
    clients,
    services,
    staffList,
    loadingOptions,
    loadOptions,
    saveAppointment,
    cancelAppointment,
  } = useAppointments();

  const [formVisible, setFormVisible] = useState(false);
  const [retroactiveVisible, setRetroactiveVisible] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [editingAppointment, setEditingAppointment] = useState(null);

  // Chave para forçar o calendário a voltar ao mês atual se selectedDate já for hoje
  const [calendarKey, setCalendarKey] = useState(0);

  // Menu em leque do botão "+"
  const [menuOpen, setMenuOpen] = useState(false);
  const menuAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      loadOptions();
      refetch();
    }, [])
  );

  function toggleMenu() {
    const toValue = menuOpen ? 0 : 1;
    setMenuOpen(!menuOpen);
    Animated.spring(menuAnim, {
      toValue,
      friction: 7,
      tension: 80,
      useNativeDriver: true,
    }).start();
  }

  function closeMenu() {
    setMenuOpen(false);
    Animated.timing(menuAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }

  function openNewAppointment() {
    closeMenu();
    setEditingAppointment(null);
    setFormVisible(true);
  }

  function openRetroactive() {
    closeMenu();
    setRetroactiveVisible(true);
  }

  function handleEdit(appointment) {
    setSelectedAppointment(null);
    // pequeno atraso: o Modal de detalhes precisa terminar de fechar
    setTimeout(() => setEditingAppointment(appointment), 350);
  }

  function closeForm() {
    setFormVisible(false);
    setEditingAppointment(null);
  }

  function handleGoToday() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(todayKey);
    setCalendarKey((prev) => prev + 1);
  }

  const FAN_ITEMS = [
    {
      key: "new",
      icon: "calendar-outline",
      label: "Novo agendamento",
      x: 0,
      y: -70,
      onPress: openNewAppointment,
    },
    ...(isManager
      ? [
          {
            key: "retroactive",
            icon: "time-outline",
            label: "Lançamento retroativo",
            x: 0,
            y: -130,
            onPress: openRetroactive,
          },
        ]
      : []),
  ];

  function getPhone(item) {
    return clients.find((c) => c.id === item.clientId)?.subtitle;
  }

  function getClientNotes(item) {
    return clients.find((c) => c.id === item.clientId)?.notes;
  }

  function lembrarPeloWhatsApp(item) {
    const hora = formatTime(item.startAt);
    const [ano, mes, dia] = selectedDate.split("-");
    const mensagem =
      `Olá ${item.clientName}! Passando para lembrar do seu horário` +
      `${item.serviceName ? ` de ${item.serviceName}` : ""}` +
      ` no dia ${dia}/${mes}/${ano} às ${hora}. Podemos confirmar?`;
    abrirWhatsApp(getPhone(item), mensagem);
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <FlatList
        data={dayAppointments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <AgendaCalendar
              key={calendarKey}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onMonthChange={setCurrentMonth}
              markedDates={markedDates}
            />

            {/* Botão Hoje abaixo do calendário */}
            <View style={styles.todayRow}>
              <TouchableOpacity
                style={styles.todayButton}
                onPress={handleGoToday}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="calendar-outline"
                  size={20}
                  color={COLORS.white}
                />
                <Text style={styles.todayButtonText}>Hoje</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Agendamentos do dia</Text>
              {loading && (
                <ActivityIndicator size="small" color={COLORS.white} />
              )}
            </View>
          </>
        }
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.empty}>Nenhum agendamento neste dia.</Text>
          ) : null
        }
        renderItem={({ item }) => {
          const clientNotes = getClientNotes(item);

          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() => setSelectedAppointment(item)}
            >
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor:
                      STATUS_COLORS[item.status] ?? COLORS.statusFallback,
                  },
                ]}
              />
              <View style={styles.rowTimeBox}>
                <Text style={styles.rowTime}>{formatTime(item.startAt)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowClient}>{item.clientName}</Text>
                <Text style={styles.rowDetail}>
                  {item.serviceName ?? "Sem serviço"}
                  {isManager && item.staffName ? ` · ${item.staffName}` : ""}
                </Text>

                {item.notes ? (
                  <Text style={styles.rowNotes} numberOfLines={2}>
                    {item.notes}
                  </Text>
                ) : null}

                {clientNotes ? (
                  <Text style={styles.rowClientNotes} numberOfLines={2}>
                    {clientNotes}
                  </Text>
                ) : null}
              </View>

              {item.status === "SCHEDULED" && (
                <TouchableOpacity
                  style={styles.whatsBtn}
                  onPress={() => lembrarPeloWhatsApp(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name="logo-whatsapp"
                    size={28}
                    color={COLORS.whatsapp}
                  />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          );
        }}
      />

      {/* Toque fora do leque para fechar */}
      {menuOpen && (
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={closeMenu}
        />
      )}

      {/* Botões do leque (ficam atrás do "+") */}
      {FAN_ITEMS.map((item) => {
        const translateX = menuAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, item.x],
        });
        const translateY = menuAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, item.y],
        });
        const scale = menuAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.3, 1],
        });

        return (
          <Animated.View
            key={item.key}
            pointerEvents={menuOpen ? "auto" : "none"}
            style={[
              styles.fanItem,
              {
                opacity: menuAnim,
                transform: [{ translateX }, { translateY }, { scale }],
              },
            ]}
          >
            <View style={styles.fanLabelBox}>
              <Text style={styles.fanLabel}>{item.label}</Text>
            </View>
            <TouchableOpacity
              style={styles.fanButton}
              onPress={item.onPress}
              activeOpacity={0.8}
            >
              <Ionicons
                name={item.icon}
                size={22}
                color={COLORS.primaryDark}
              />
            </TouchableOpacity>
          </Animated.View>
        );
      })}

      {/* Botão Principal (abre/fecha o leque) */}
      <TouchableOpacity
        style={styles.fab}
        onPress={toggleMenu}
        activeOpacity={0.85}
      >
        <Animated.Text
          style={[
            styles.fabText,
            {
              transform: [
                {
                  rotate: menuAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "45deg"],
                  }),
                },
              ],
            },
          ]}
        >
          +
        </Animated.Text>
      </TouchableOpacity>

      {/* Modal Agendamento (criar ou editar) */}
      <AppointmentFormModal
        visible={formVisible || !!editingAppointment}
        appointment={editingAppointment}
        onClose={closeForm}
        dateKey={selectedDate}
        currentUser={user}
        clients={clients}
        services={services}
        staffList={staffList}
        loadingOptions={loadingOptions}
        onSave={saveAppointment}
      />

      {/* Modal Lançamento Retroativo */}
      <RetroactiveLaunchModal
        visible={retroactiveVisible}
        onClose={() => setRetroactiveVisible(false)}
        onSuccess={refetch}
        clients={clients}
        staffs={staffList}
        services={services}
      />

      {/* Detalhes do Agendamento */}
      <AppointmentDetailModal
        visible={!!selectedAppointment}
        appointment={selectedAppointment}
        onClose={() => setSelectedAppointment(null)}
        onCancel={cancelAppointment}
        onEdit={handleEdit}
        isManager={isManager}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  todayRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 4,
  },
  todayButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 24,
  },
  todayButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.white,
  },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  listTitle: { fontSize: 16, fontWeight: "bold", color: COLORS.primaryDark },
  list: { paddingBottom: 200 },
  empty: { textAlign: "center", color: COLORS.textMuted, marginTop: 30 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  rowTimeBox: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginRight: 12,
  },
  rowTime: { fontSize: 13, fontWeight: "bold", color: COLORS.primaryDark },
  rowClient: { fontSize: 14, fontWeight: "600", color: COLORS.textPrimary },
  rowDetail: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  rowNotes: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontStyle: "italic",
    marginTop: 4,
  },
  whatsBtn: {
    marginLeft: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.whatsappBg,
  },

  fab: {
    position: "absolute",
    right: 24,
    bottom: 110,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    zIndex: 11,
  },
  fabText: { color: COLORS.white, fontSize: 30, lineHeight: 32 },

  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
  },
  fanItem: {
    position: "absolute",
    right: 24,
    bottom: 110,
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  fanButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primarySurface,
    borderWidth: 1,
    borderColor: COLORS.primaryMedium,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  fanLabelBox: {
    position: "absolute",
    right: 64,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    elevation: 3,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  fanLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primaryDark,
    width: 150,
    textAlign: "right",
  },
});