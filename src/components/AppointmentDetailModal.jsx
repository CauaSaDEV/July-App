import { useState } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Pressable,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatTime } from "../utils/date";

const COLORS = {
  primary: "#B76E79",
  primaryDark: "#B76E79",
  primaryMedium: "#B76E79",
  primaryLight: "#FAF0F5",
  primarySurface: "#FAF0F5",

  buttonBg: "#B76E79",
  buttonText: "#FFFFFF",

  statusScheduled: "#B76E79",
  statusDone: "#4CAF50",
  statusCanceled: "#888888",
  danger: "#DC2626",

  background: "#F5F0E6",
  overlay: "rgba(0, 0, 0, 0.5)",
  border: "#DDD",

  textPrimary: "#222222",
  textSecondary: "#333333",
  textMuted: "#666666",
  textCancel: "#777777",
  white: "#FFFFFF",
  shadow: "#000000",
};

const STATUS_CONFIG = {
  SCHEDULED: {
    label: "Agendado",
    color: COLORS.statusScheduled,
    icon: "calendar-outline",
  },
  DONE: {
    label: "Concluído",
    color: COLORS.statusDone,
    icon: "checkmark-circle-outline",
  },
  CANCELED: {
    label: "Cancelado",
    color: COLORS.statusCanceled,
    icon: "close-circle-outline",
  },
};

export default function AppointmentDetailModal({
  visible,
  appointment,
  onClose,
  onCancel,
  onEdit,
  isManager,
}) {
  const [loading, setLoading] = useState(false);

  if (!appointment) return null;

  const statusInfo = STATUS_CONFIG[appointment.status] ?? {
    label: appointment.status,
    color: COLORS.statusCanceled,
    icon: "information-circle-outline",
  };

  function handleSafeClose() {
    if (!loading) {
      onClose();
    }
  }

  function confirmCancel() {
    Alert.alert(
      "Cancelar agendamento",
      `Tem certeza que deseja cancelar o horário de ${appointment.clientName}?`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Sim, cancelar",
          style: "destructive",
          onPress: executeCancel,
        },
      ]
    );
  }

  async function executeCancel() {
    setLoading(true);
    try {
      await onCancel(appointment.id);
      onClose();
    } catch (err) {
      // Erro tratado pelo interceptor global da API
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={handleSafeClose}
    >
      {/* Backdrop clicável para fechar */}
      <Pressable style={styles.backdrop} onPress={handleSafeClose}>
        {/* Card (Pressable interno impede que o clique no card feche o modal) */}
        <Pressable
          style={styles.card}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Cabeçalho: Badge de Status + Botão X */}
          <View style={styles.header}>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: `${statusInfo.color}20` },
              ]}
            >
              <Ionicons
                name={statusInfo.icon}
                size={14}
                color={statusInfo.color}
                style={styles.statusIcon}
              />
              <Text style={[styles.statusText, { color: statusInfo.color }]}>
                {statusInfo.label}
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleSafeClose}
              disabled={loading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Nome do Cliente em destaque */}
          <Text style={styles.clientName}>{appointment.clientName}</Text>

          {/* Lista de Detalhes */}
          <View style={styles.detailsList}>
            <DetailRow
              icon="time-outline"
              text={`${formatTime(appointment.startAt)} – ${formatTime(appointment.endAt)}`}
              bold
            />

            {appointment.serviceName && (
              <DetailRow icon="cut-outline" text={appointment.serviceName} />
            )}

            {isManager && appointment.staffName && (
              <DetailRow
                icon="person-outline"
                text={`Profissional: ${appointment.staffName}`}
              />
            )}
          </View>

          {/* Bloco de Observações */}
          {appointment.notes ? (
            <View style={styles.notesBox}>
              <Text style={styles.notesText}>"{appointment.notes}"</Text>
            </View>
          ) : null}

          {/* Ações */}
          <View style={styles.actionsContainer}>
            {appointment.status === "SCHEDULED" && (
              <TouchableOpacity
                style={[styles.editButton, loading && styles.disabledButton]}
                onPress={() => onEdit?.(appointment)}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="create-outline"
                  size={18}
                  color={COLORS.buttonText}
                  style={styles.cancelIcon}
                />
                <Text style={styles.editButtonText}>Editar agendamento</Text>
              </TouchableOpacity>
            )}

            {appointment.status === "SCHEDULED" && (
              <TouchableOpacity
                style={[styles.cancelButton, loading && styles.disabledButton]}
                onPress={confirmCancel}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <>
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={COLORS.white}
                      style={styles.cancelIcon}
                    />
                    <Text style={styles.cancelButtonText}>
                      Cancelar agendamento
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleSafeClose}
              disabled={loading}
              activeOpacity={0.85}
            >
              <Text style={styles.closeButtonText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Subcomponente interno para padronizar as linhas de detalhe */
function DetailRow({ icon, text, bold = false }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons
        name={icon}
        size={16}
        color={COLORS.primaryDark}
        style={styles.detailIcon}
      />
      <Text style={[styles.detailText, bold && styles.detailTextBold]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
    backgroundColor: COLORS.overlay,
  },
  card: {
    backgroundColor: COLORS.background,
    padding: 20,
    width: "100%",
    maxWidth: 400,
    borderRadius: 20,
    elevation: 5,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  statusIcon: {
    marginRight: 4,
  },
  statusText: {
    fontWeight: "bold",
    fontSize: 12,
  },
  clientName: {
    fontSize: 20,
    fontWeight: "bold",
    color: COLORS.primaryDark,
    marginBottom: 10,
  },
  detailsList: {
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  detailIcon: {
    marginRight: 8,
  },
  detailText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  detailTextBold: {
    fontWeight: "bold",
    color: COLORS.textSecondary,
  },
  notesBox: {
    padding: 12,
    marginTop: 8,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primaryMedium,
  },
  notesText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontStyle: "italic",
  },
  actionsContainer: {
    marginTop: 16,
  },
  editButton: {
    backgroundColor: COLORS.buttonBg,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
    marginBottom: 8,
  },
  editButtonText: {
    color: COLORS.buttonText,
    fontWeight: "bold",
    fontSize: 14,
  },
  cancelButton: {
    backgroundColor: COLORS.danger,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
    marginBottom: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  cancelIcon: {
    marginRight: 8,
  },
  cancelButtonText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 14,
  },
  closeButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    alignItems: "center",
    paddingVertical: 12,
  },
  closeButtonText: {
    color: COLORS.textCancel,
    fontWeight: "bold",
    fontSize: 14,
  },
});