import { useEffect, useState, useRef } from "react";
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    Platform,
    Alert,
    KeyboardAvoidingView,
    TouchableWithoutFeedback,
    Animated,
    PanResponder,
    Dimensions,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import SelectModal from "./SelectModal";
import { formatTime } from "../utils/date";

// Todas as cores do componente ficam aqui
const colors = {
    primary: "#B76E79",

    background: "#F5F0E6",
    inputBackground: "#FFFFFF",

    white: "#ffffff",
    black: "#000000",

    textPrimary: "#B76E79",
    textSecondary: "#666666",
    textMuted: "#999999",
    placeholder: "#5c3940",

    border: "#cccccc",
    borderLight: "#e3e3e3",
    divider: "#eeeeee",

    surfaceMuted: "#f9f9f9",
    handle: "#cccccc",
    overlay: "rgba(0, 0, 0, 0.4)",
};

const SCREEN_HEIGHT = Dimensions.get("window").height;
const COLLAPSED_HEIGHT = SCREEN_HEIGHT * 0.75;
const EXPANDED_HEIGHT = SCREEN_HEIGHT * 0.90;
const IOS_SAFE_BOTTOM = 34;

function defaultTime(hours, minutes) {
    const d = new Date();
    d.setHours(hours, minutes, 0, 0);
    return d;
}

// "2026-12-03" -> Date (meia-noite local)
function keyToDate(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
}

// Date -> "2026-12-03" (data local, sem problema de fuso)
function dateToKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function Field({ label, value, placeholder, onPress }) {
    return (
        <View style={{ marginBottom: 16 }}>
            <Text style={styles.label}>{label}</Text>
            <TouchableOpacity style={styles.input} onPress={onPress}>
                <Text style={value ? styles.inputValue : styles.inputPlaceholder}>
                    {value || placeholder}
                </Text>
            </TouchableOpacity>
        </View>
    );
}

function formatDateFull(dateString) {
    if (!dateString) return "";

    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
}

export default function AppointmentFormModal({
    visible,
    onClose,
    dateKey,
    currentUser,
    appointment = null,
    clients = [],
    services = [],
    staffList = [],
    loadingOptions = false,
    onSave,
}) {
    const isEditing = !!appointment;

    const [client, setClient] = useState(null);
    const [staff, setStaff] = useState(null);
    const [service, setService] = useState(null);
    const [date, setDate] = useState(keyToDate(dateKey));
    const [startTime, setStartTime] = useState(defaultTime(9, 0));
    const [endTime, setEndTime] = useState(defaultTime(10, 0));
    const [notes, setNotes] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [pickerOpen, setPickerOpen] = useState(null);
    // "start" | "end" | "date" | null
    const [timePicker, setTimePicker] = useState(null);

    const modalHeight = useRef(new Animated.Value(COLLAPSED_HEIGHT)).current;
    const isExpanded = useRef(false);
    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderMove: (_, gestureState) => {
                const baseHeight = isExpanded.current ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT;
                const newHeight = baseHeight - gestureState.dy;

                if (newHeight <= EXPANDED_HEIGHT + 40 && newHeight >= 0) {
                    modalHeight.setValue(newHeight);
                }
            },
            onPanResponderRelease: (_, gestureState) => {
                const currentH = (isExpanded.current ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT) - gestureState.dy;

                if (gestureState.dy > 180 || (gestureState.vy > 1.2 && gestureState.dy > 40)) {
                    Animated.timing(modalHeight, {
                        toValue: 0,
                        duration: 200,
                        useNativeDriver: false,
                    }).start(() => {
                        onClose();
                    });
                    return;
                }

                const threshold = (EXPANDED_HEIGHT + COLLAPSED_HEIGHT) / 2;
                let targetHeight = COLLAPSED_HEIGHT;

                if (currentH > threshold || gestureState.vy < -0.5) {
                    targetHeight = EXPANDED_HEIGHT;
                    isExpanded.current = true;
                } else {
                    targetHeight = COLLAPSED_HEIGHT;
                    isExpanded.current = false;
                }

                Animated.spring(modalHeight, {
                    toValue: targetHeight,
                    bounciness: 4,
                    useNativeDriver: false,
                }).start();
            },
        })
    ).current;

    useEffect(() => {
        if (!visible) return;

        isExpanded.current = false;
        modalHeight.setValue(COLLAPSED_HEIGHT);
        setTimePicker(null);

        if (appointment) {
            setClient({ id: appointment.clientId, label: appointment.clientName });
            setStaff({ id: appointment.staffId, label: appointment.staffName });
            setService(
                appointment.serviceItemId
                    ? { id: appointment.serviceItemId, label: appointment.serviceName }
                    : null
            );
            setNotes(appointment.notes ?? "");
            setDate(new Date(appointment.startAt));
            setStartTime(new Date(appointment.startAt));
            setEndTime(new Date(appointment.endAt));
        } else {
            setClient(null);
            setService(null);
            setNotes("");
            setDate(keyToDate(dateKey));
            setStartTime(defaultTime(9, 0));
            setEndTime(defaultTime(10, 0));
            setStaff(currentUser ? { id: currentUser.id, label: currentUser.name } : null);
        }
    }, [visible]);

    // Na edição, completa o serviço atual com a duração quando a lista chegar
    useEffect(() => {
        if (!visible || !appointment?.serviceItemId) return;
        const current = services.find((s) => s.id === appointment.serviceItemId);
        if (current) setService(current);
    }, [services, appointment, visible]);

    function handleSelectService(selectedService) {
        setService(selectedService);
        setPickerOpen(null);

        if (selectedService?.durationMinutes) {
            setEndTime(new Date(startTime.getTime() + selectedService.durationMinutes * 60000));
        }
    }

    function handleStartTimeChange(selectedDate) {
        setStartTime(selectedDate);
        if (service?.durationMinutes) {
            setEndTime(new Date(selectedDate.getTime() + service.durationMinutes * 60000));
        }
    }

    async function handleSubmit() {
        setSubmitting(true);
        const result = await onSave({
            id: appointment?.id,
            client,
            staff,
            service,
            dateKey: dateToKey(date),
            startTime,
            endTime,
            notes,
        });
        setSubmitting(false);

        if (result?.error) {
            Alert.alert("Atenção", result.error);
            return;
        }
        if (result?.ok) onClose();
    }

    const handlePickerChange = (event, selected) => {
        if (Platform.OS === "android") {
            setTimePicker(null);
        }
        if (event?.type === "dismissed" || !selected) return;

        if (timePicker === "date") {
            setDate(selected);
        } else if (timePicker === "start") {
            handleStartTimeChange(selected);
        } else {
            setEndTime(selected);
        }
    };

    const pickerValue =
        timePicker === "date" ? date : timePicker === "start" ? startTime : endTime;

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            presentationStyle="overFullScreen"
            onRequestClose={onClose}
        >
            {/* Raiz única: o seletor é posicionado em relação a ela (tela inteira) */}
            <View style={styles.modalRoot}>
                <TouchableWithoutFeedback onPress={onClose}>
                    <View style={styles.modalOverlay}>
                        <TouchableWithoutFeedback onPress={() => {}}>
                            <Animated.View
                                style={[styles.modalContent, { height: modalHeight }]}
                            >
                                <KeyboardAvoidingView
                                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                                    style={{ flex: 1 }}
                                >
                                    <View style={styles.dragHeaderArea} {...panResponder.panHandlers}>
                                        <View style={styles.dragIndicator} />
                                        <Text style={styles.title}>
                                            {isEditing ? "Editar agendamento" : "Novo agendamento"}
                                        </Text>
                                        <Text style={styles.dateLabel}>
                                            {formatDateFull(dateToKey(date))}
                                        </Text>
                                    </View>

                                    <ScrollView
                                        style={styles.scrollArea}
                                        contentContainerStyle={styles.scrollContainer}
                                        showsVerticalScrollIndicator={false}
                                    >
                                        <Field
                                            label="Cliente"
                                            value={client?.label}
                                            placeholder="Selecionar cliente"
                                            onPress={() => setPickerOpen("client")}
                                        />

                                        <Field
                                            label="Profissional"
                                            value={staff?.label}
                                            placeholder="Selecionar profissional"
                                            onPress={() => setPickerOpen("staff")}
                                        />

                                        <Field
                                            label="Serviço"
                                            value={service?.label}
                                            placeholder="Selecionar serviço"
                                            onPress={() => setPickerOpen("service")}
                                        />

                                        <Field
                                            label="Data"
                                            value={date.toLocaleDateString("pt-BR")}
                                            onPress={() => setTimePicker("date")}
                                        />

                                        <View style={styles.row}>
                                            <View style={{ flex: 1, marginRight: 8 }}>
                                                <Field
                                                    label="Início"
                                                    value={formatTime(startTime.toISOString())}
                                                    onPress={() => setTimePicker("start")}
                                                />
                                            </View>
                                            <View style={{ flex: 1, marginLeft: 8 }}>
                                                <Field
                                                    label="Fim"
                                                    value={formatTime(endTime.toISOString())}
                                                    onPress={() => setTimePicker("end")}
                                                />
                                            </View>
                                        </View>

                                        <Text style={styles.label}>Observações</Text>
                                        <TextInput
                                            style={[styles.input, { height: 80, textAlignVertical: "top" }]}
                                            multiline
                                            value={notes}
                                            onChangeText={setNotes}
                                            placeholder="Opcional"
                                            placeholderTextColor={colors.placeholder}
                                        />

                                        <TouchableOpacity
                                            style={styles.submitButton}
                                            onPress={handleSubmit}
                                            disabled={submitting}
                                        >
                                            {submitting ? (
                                                <ActivityIndicator color={colors.white} />
                                            ) : (
                                                <Text style={styles.submitButtonText}>
                                                    {isEditing ? "Salvar alterações" : "Criar agendamento"}
                                                </Text>
                                            )}
                                        </TouchableOpacity>

                                        <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
                                            <Text style={styles.cancelButtonText}>Cancelar</Text>
                                        </TouchableOpacity>
                                    </ScrollView>
                                </KeyboardAvoidingView>
                            </Animated.View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>

                {/* iOS: seletor fixo no rodapé da tela, acima do formulário.
                    Tocar fora dele (no fundo) fecha só o seletor, não o modal. */}
                {timePicker && Platform.OS === "ios" && (
                    <View style={styles.pickerLayer} pointerEvents="box-none">
                        <TouchableWithoutFeedback onPress={() => setTimePicker(null)}>
                            <View style={styles.pickerBackdrop} />
                        </TouchableWithoutFeedback>

                        <View style={styles.iosPickerWrapper}>
                            <View style={styles.iosPickerHeader}>
                                <TouchableOpacity onPress={() => setTimePicker(null)}>
                                    <Text style={styles.iosPickerDone}>Concluir</Text>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.pickerContainer}>
                                <DateTimePicker
                                    value={pickerValue}
                                    mode={timePicker === "date" ? "date" : "time"}
                                    is24Hour={true}
                                    display="spinner"
                                    locale="pt-BR"
                                    textColor={colors.black}
                                    themeVariant="light"
                                    onChange={handlePickerChange}
                                    style={styles.dateTimePicker}
                                />
                            </View>
                        </View>
                    </View>
                )}

                {/* Android: o picker nativo abre como diálogo próprio */}
                {timePicker && Platform.OS === "android" && (
                    <DateTimePicker
                        value={pickerValue}
                        mode={timePicker === "date" ? "date" : "time"}
                        is24Hour={true}
                        display="default"
                        onChange={handlePickerChange}
                    />
                )}
            </View>

            <SelectModal
                visible={pickerOpen === "client"}
                title="Selecionar cliente"
                items={clients}
                loading={loadingOptions}
                onSelect={(item) => {
                    setClient(item);
                    setPickerOpen(null);
                }}
                onClose={() => setPickerOpen(null)}
            />
            <SelectModal
                visible={pickerOpen === "service"}
                title="Selecionar serviço"
                items={services}
                loading={loadingOptions}
                onSelect={handleSelectService}
                onClose={() => setPickerOpen(null)}
            />
            <SelectModal
                visible={pickerOpen === "staff"}
                title="Selecionar profissional"
                items={staffList}
                loading={loadingOptions}
                onSelect={(item) => {
                    setStaff(item);
                    setPickerOpen(null);
                }}
                onClose={() => setPickerOpen(null)}
            />
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalRoot: {
        flex: 1,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: colors.overlay,
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: colors.background,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        width: "100%",
        overflow: "hidden",
    },
    dragHeaderArea: {
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 4,
        backgroundColor: colors.background,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
    },
    dragIndicator: {
        width: 64,
        height: 6,
        backgroundColor: colors.handle,
        borderRadius: 3,
        alignSelf: "center",
        marginBottom: 16,
    },
    scrollArea: {
        flex: 1,
    },
    scrollContainer: {
        paddingHorizontal: 20,
        paddingBottom: 24,
    },
    title: {
        fontSize: 22,
        fontWeight: "bold",
        marginBottom: 4,
        color: colors.textPrimary,
    },
    dateLabel: {
        fontSize: 16,
        color: colors.textSecondary,
        marginBottom: 12,
        textTransform: "capitalize",
    },
    label: {
        fontSize: 14,
        fontWeight: "bold",
        color: colors.textPrimary,
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 8,
        padding: 12,
        backgroundColor: colors.inputBackground,
        justifyContent: "center",
    },
    inputValue: {
        color: colors.black,
        fontSize: 16,
    },
    inputPlaceholder: {
        color: colors.placeholder,
        fontSize: 16,
    },
    row: {
        flexDirection: "row",
    },
    submitButton: {
        backgroundColor: colors.primary,
        padding: 16,
        borderRadius: 8,
        alignItems: "center",
        marginTop: 24,
    },
    submitButtonText: {
        color: colors.white,
        fontWeight: "bold",
        fontSize: 16,
    },
    cancelButton: {
        padding: 16,
        alignItems: "center",
        marginTop: 8,
    },
    cancelButtonText: {
        color: colors.textMuted,
        fontSize: 16,
    },

    // Seletor de data/hora (iOS)
    pickerLayer: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: "flex-end",
        zIndex: 999,
        elevation: 999,
    },
    pickerBackdrop: {
        ...StyleSheet.absoluteFillObject,
    },
    iosPickerWrapper: {
        backgroundColor: colors.white,
        borderTopWidth: 1,
        borderTopColor: colors.borderLight,
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        overflow: "hidden",
        paddingBottom: IOS_SAFE_BOTTOM,
    },
    iosPickerHeader: {
        flexDirection: "row",
        justifyContent: "flex-end",
        padding: 12,
        backgroundColor: colors.surfaceMuted,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
        width: "100%",
    },
    iosPickerDone: {
        color: colors.primary,
        fontWeight: "bold",
        fontSize: 16,
    },
    pickerContainer: {
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.white,
    },
    dateTimePicker: {
        width: "100%",
        height: 216,
    },
});