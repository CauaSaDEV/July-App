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

const SCREEN_HEIGHT = Dimensions.get("window").height;
const COLLAPSED_HEIGHT = SCREEN_HEIGHT * 0.75;
const EXPANDED_HEIGHT = SCREEN_HEIGHT * 0.90;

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

                if (gestureState.dy > 180 || gestureState.vy > 1.2) {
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
        if (!selected) return;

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
                                        placeholderTextColor="#999"
                                    />

                                    <TouchableOpacity
                                        style={styles.submitButton}
                                        onPress={handleSubmit}
                                        disabled={submitting}
                                    >
                                        {submitting ? (
                                            <ActivityIndicator color="#fff" />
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

            {timePicker && (
                <View style={Platform.OS === "ios" ? styles.iosPickerWrapper : undefined}>
                    {Platform.OS === "ios" && (
                        <View style={styles.iosPickerHeader}>
                            <TouchableOpacity onPress={() => setTimePicker(null)}>
                                <Text style={styles.iosPickerDone}>Concluir</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    <View style={styles.pickerContainer}>
                        <DateTimePicker
                            value={pickerValue}
                            mode={timePicker === "date" ? "date" : "time"}
                            is24Hour={true}
                            display={Platform.OS === "ios" ? "spinner" : "default"}
                            textColor="#000000"
                            themeVariant="light"
                            onChange={handlePickerChange}
                            onValueChange={handlePickerChange}
                            onDismiss={() => setTimePicker(null)}
                            style={styles.dateTimePicker}
                        />
                    </View>
                </View>
            )}
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.4)",
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: "#fff",
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        width: "100%",
        overflow: "hidden",
    },
    dragHeaderArea: {
        paddingHorizontal: 20,
        paddingTop: 12,
        backgroundColor: "#fff",
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
    },
    dragIndicator: {
        width: 44,
        height: 5,
        backgroundColor: "#ccc",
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
        color: "#333",
    },
    dateLabel: {
        fontSize: 16,
        color: "#666",
        marginBottom: 12,
        textTransform: "capitalize",
    },
    label: {
        fontSize: 14,
        fontWeight: "bold",
        color: "#333",
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        padding: 12,
        backgroundColor: "#fff",
        justifyContent: "center",
    },
    inputValue: {
        color: "#000",
        fontSize: 16,
    },
    inputPlaceholder: {
        color: "#999",
        fontSize: 16,
    },
    row: {
        flexDirection: "row",
    },
    submitButton: {
        backgroundColor: "#D1779F",
        padding: 16,
        borderRadius: 8,
        alignItems: "center",
        marginTop: 24,
    },
    submitButtonText: {
        color: "#fff",
        fontWeight: "bold",
        fontSize: 16,
    },
    cancelButton: {
        padding: 16,
        alignItems: "center",
        marginTop: 8,
    },
    cancelButtonText: {
        color: "#999",
        fontSize: 16,
    },
    iosPickerWrapper: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "#ffffff",
        borderTopWidth: 1,
        borderTopColor: "#e3e3e3",
        zIndex: 999,
    },
    iosPickerHeader: {
        flexDirection: "row",
        justifyContent: "flex-end",
        padding: 12,
        backgroundColor: "#f9f9f9",
        borderBottomWidth: 1,
        borderBottomColor: "#eee",
        width: "100%",
    },
    iosPickerDone: {
        color: "#D1779F",
        fontWeight: "bold",
        fontSize: 16,
    },
    pickerContainer: {
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#ffffff",
        paddingBottom: 20,
    },
    dateTimePicker: {
        width: "100%",
    },
});