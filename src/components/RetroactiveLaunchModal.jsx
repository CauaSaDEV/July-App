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
import { getClients } from "../services/clients";
import { getServiceCatalog } from "../services/catalog";
import { getUsers } from "../services/users";
import { createRetroactiveAppointment } from "../services/appointments";
import { combineDateAndTime, formatTime, dateToKey, formatCurrency } from "../utils/date";

// Todas as cores do componente ficam aqui
const colors = {
    primary: "#B76E79",
    link: "#8A3B5C",

    background: "#F5F0E6",
    inputBackground: "#FFFFFF",

    white: "#ffffff",
    black: "#000000",

    textPrimary: "#B76E79",
    textSecondary: "#666666",
    textMuted: "#999999",
    textStrong: "#555555",
    placeholder: "#5c3940",

    border: "#cccccc",
    borderLight: "#e3e3e3",
    divider: "#eeeeee",

    surfaceMuted: "#f9f9f9",
    handle: "#cccccc",
    overlay: "rgba(0, 0, 0, 0.4)",

    required: "#d9534f",
    success: "#2E7D32",
    totalBackground: "#F8F8F8",
    selectedBackground: "#FDF5F9",
};

const SCREEN_HEIGHT = Dimensions.get("window").height;
const COLLAPSED_HEIGHT = SCREEN_HEIGHT * 0.75;
const EXPANDED_HEIGHT = SCREEN_HEIGHT * 0.90;
const IOS_SAFE_BOTTOM = 34;

// Confira no backend quais valores o enum de paymentMethod aceita
const PAYMENT_METHODS = [
    { id: "PIX", label: "Pix" },
    { id: "CASH", label: "Dinheiro" },
    { id: "CREDIT_CARD", label: "Cartão de crédito" },
    { id: "DEBIT_CARD", label: "Cartão de débito" },
    { id: "TRANSFER", label: "Transferência" },
    { id: "OTHER", label: "Outro" },
];

const PAYMENT_STATUSES = [
    { id: "PAID", label: "Pago" },
    { id: "PENDING", label: "Pendente" },
];

// Aceita "120", "120,50" e "120.50". Vazio vira null.
function parseMoney(text) {
    if (!text || !text.trim()) return null;
    return parseFloat(text.trim().replace(",", "."));
}

function defaultTime(hours, minutes) {
    const d = new Date();
    d.setHours(hours, minutes, 0, 0);
    return d;
}

function Field({ label, value, placeholder, onPress, required }) {
    return (
        <View style={{ marginBottom: 16 }}>
            <Text style={styles.label}>
                {label} {required && <Text style={styles.requiredMark}>*</Text>}
            </Text>
            <TouchableOpacity style={styles.input} onPress={onPress}>
                <Text style={value ? styles.inputValue : styles.inputPlaceholder}>
                    {value || placeholder}
                </Text>
            </TouchableOpacity>
        </View>
    );
}

function formatDateDisplay(date) {
    if (!date) return "";
    return date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

export default function RetroactiveAppointmentFormModal({
    visible,
    onClose,
    currentUser,
    onCreated,
}) {
    const [clients, setClients] = useState([]);
    const [staffList, setStaffList] = useState([]);
    const [services, setServices] = useState([]);
    const [loadingOptions, setLoadingOptions] = useState(false);

    const [client, setClient] = useState(null);
    const [staff, setStaff] = useState(null);
    const [service, setService] = useState(null);
    const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
    const [paymentStatus, setPaymentStatus] = useState("PAID");
    const [amountText, setAmountText] = useState("");
    const [discountText, setDiscountText] = useState("");

    const [selectedDate, setSelectedDate] = useState(new Date());
    const [dateInputText, setDateInputText] = useState("");
    const [useManualDateInput, setUseManualDateInput] = useState(false);

    const [startTime, setStartTime] = useState(defaultTime(9, 0));
    const [endTime, setEndTime] = useState(defaultTime(10, 0));
    const [notes, setNotes] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [pickerOpen, setPickerOpen] = useState(null);
    // "start" | "end" | "date" | null
    const [timePicker, setTimePicker] = useState(null);

    const isPending = paymentStatus === "PENDING";
    const amount = parseMoney(amountText);
    const discount = parseMoney(discountText) ?? 0;
    const total = amount != null ? amount - discount : null;

    const modalHeight = useRef(new Animated.Value(COLLAPSED_HEIGHT)).current;
    const isExpanded = useRef(false);

    const startY = useRef(0);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    // Deslocamento vertical medido pela posição absoluta do dedo na tela
    // (não depende de gestureState.dy, que fica instável quando a própria
    // altura do formulário muda debaixo do dedo)
    function getDy(evt) {
        const y = evt?.nativeEvent?.pageY;
        if (typeof y !== "number") return 0;
        return y - startY.current;
    }

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: (evt) => {
                startY.current = evt.nativeEvent.pageY;
            },
            onPanResponderMove: (evt) => {
                const dy = getDy(evt);
                if (Math.abs(dy) < 5) return;

                const baseHeight = isExpanded.current ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT;
                const newHeight = baseHeight - dy;

                // Nunca deixa o formulário descer até o fim da tela durante o arrasto
                modalHeight.setValue(
                    Math.min(EXPANDED_HEIGHT + 40, Math.max(COLLAPSED_HEIGHT * 0.4, newHeight))
                );
            },
            onPanResponderRelease: (evt, gestureState) => {
                const dy = getDy(evt);
                const baseHeight = isExpanded.current ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT;

                // Toque simples (sem arrasto): mantém o tamanho atual
                if (Math.abs(dy) < 5) {
                    modalHeight.setValue(baseHeight);
                    return;
                }

                // Só fecha com arrasto real para baixo
                if (dy > 180 || (gestureState.vy > 1.2 && dy > 40)) {
                    onCloseRef.current();
                    return;
                }

                const currentH = baseHeight - dy;
                const threshold = (EXPANDED_HEIGHT + COLLAPSED_HEIGHT) / 2;
                const expand = currentH > threshold || (gestureState.vy < -0.5 && dy < -20);
                isExpanded.current = expand;

                Animated.spring(modalHeight, {
                    toValue: expand ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT,
                    bounciness: 4,
                    useNativeDriver: false,
                }).start();
            },
            onPanResponderTerminate: () => {
                modalHeight.setValue(isExpanded.current ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT);
            },
        })
    ).current;

    useEffect(() => {
        isExpanded.current = false;
        modalHeight.setValue(COLLAPSED_HEIGHT);
        if (!visible) return;

        setTimePicker(null);

        setClient(null);
        setService(null);
        setPaymentMethod(PAYMENT_METHODS[0]);
        setPaymentStatus("PAID");
        setAmountText("");
        setDiscountText("");
        setNotes("");
        const initialDate = new Date();
        setSelectedDate(initialDate);
        setDateInputText(formatDateDisplay(initialDate));
        setUseManualDateInput(false);

        setStartTime(defaultTime(9, 0));
        setEndTime(defaultTime(10, 0));

        if (currentUser) {
            setStaff({ id: currentUser.id, label: currentUser.name });
        } else {
            setStaff(null);
        }

        loadOptions();
    }, [visible]);

    async function loadOptions() {
        setLoadingOptions(true);
        try {
            const tasks = [getClients(), getServiceCatalog(), getUsers()];
            const results = await Promise.all(tasks);

            setClients(results[0].map((c) => ({ id: c.id, label: c.name, subtitle: c.phone })));

            setServices(
                results[1]
                    .filter((s) => s.active !== false)
                    .map((s) => ({
                        id: s.id,
                        label: s.name,
                        price: s.defaultPrice ?? s.price,
                        durationMinutes: s.durationMinutes,
                        subtitle: `${s.durationMinutes} min`,
                    }))
            );

            setStaffList(
                results[2]
                    .filter((u) => u.active !== false)
                    .map((u) => ({ id: u.id, label: u.name, subtitle: u.role }))
            );
        } catch (err) {
            // Trato no interceptor da API
        } finally {
            setLoadingOptions(false);
        }
    }

    function handleSelectService(selectedService) {
        setService(selectedService);
        setPickerOpen(null);

        if (selectedService?.price != null) {
            setAmountText(String(selectedService.price).replace(".", ","));
        }

        if (selectedService?.durationMinutes) {
            const newEndTime = new Date(startTime.getTime() + selectedService.durationMinutes * 60000);
            setEndTime(newEndTime);
        }
    }

    function handleStartTimeChange(selectedDateValue) {
        setStartTime(selectedDateValue);
        if (service?.durationMinutes) {
            const newEndTime = new Date(selectedDateValue.getTime() + service.durationMinutes * 60000);
            setEndTime(newEndTime);
        }
    }

    function handleDateTextChange(text) {
        const cleaned = text.replace(/\D/g, "");
        let formatted = cleaned;

        if (cleaned.length > 2 && cleaned.length <= 4) {
            formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`;
        } else if (cleaned.length > 4) {
            formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}/${cleaned.slice(4, 8)}`;
        }

        setDateInputText(formatted);

        if (formatted.length === 10) {
            const [day, month, year] = formatted.split("/").map(Number);
            const parsedDate = new Date(year, month - 1, day);
            const isValid =
                !isNaN(parsedDate.getTime()) &&
                parsedDate.getDate() === day &&
                parsedDate.getMonth() === month - 1;
            if (isValid) {
                setSelectedDate(parsedDate);
            }
        }
    }

    async function handleSubmit() {
        if (!client?.id) {
            Alert.alert("Atenção", "Selecione um cliente.");
            return;
        }
        if (!staff?.id) {
            Alert.alert("Atenção", "Selecione um profissional.");
            return;
        }
        if (!service?.id) {
            Alert.alert("Atenção", "O campo Serviço é obrigatório.");
            return;
        }
        if (amount != null && (isNaN(amount) || amount < 0)) {
            Alert.alert("Atenção", "Informe um valor válido.");
            return;
        }
        if (isNaN(discount) || discount < 0) {
            Alert.alert("Atenção", "Informe um desconto válido.");
            return;
        }
        if (amount != null && discount > amount) {
            Alert.alert("Atenção", "O desconto não pode ser maior que o valor.");
            return;
        }
        if (amount == null && discount > 0) {
            Alert.alert("Atenção", "Informe o valor para aplicar o desconto.");
            return;
        }
        if (!isPending && !paymentMethod?.id) {
            Alert.alert("Atenção", "Selecione a forma de pagamento.");
            return;
        }

        let finalDate = selectedDate;
        if (useManualDateInput) {
            const [day, month, year] = dateInputText.split("/").map(Number);
            const parsedDate = new Date(year, month - 1, day);
            if (
                isNaN(parsedDate.getTime()) ||
                dateInputText.length !== 10 ||
                parsedDate.getDate() !== day ||
                parsedDate.getMonth() !== month - 1
            ) {
                Alert.alert("Atenção", "Informe uma data válida no formato DD/MM/AAAA.");
                return;
            }
            finalDate = parsedDate;
        }

        const dateKey = dateToKey(finalDate);
        const startAt = combineDateAndTime(dateKey, startTime);
        const endAt = combineDateAndTime(dateKey, endTime);

        if (endAt <= startAt) {
            Alert.alert("Atenção", "O horário de término deve ser depois do início.");
            return;
        }
        if (endAt >= new Date()) {
            Alert.alert("Atenção", "O horário de término deve estar no passado.");
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                clientId: client.id,
                staffId: staff.id,
                serviceItemId: service.id,
                startAt: startAt.toISOString(),
                endAt: endAt.toISOString(),
                appointmentNotes: notes || undefined,
                discount,
                paymentStatus,
                paymentMethod: isPending ? null : paymentMethod.id,
                ...(amount != null && { amount }),
                ...(!isPending && { receivedAt: startAt.toISOString() }),
            };

            await createRetroactiveAppointment(payload);
            onCreated?.();
            onClose();
        } catch (err) {
            const message = err.response?.data?.message || "Erro ao registrar lançamento retroativo.";
            Alert.alert("Erro no Cadastro", message);
        } finally {
            setSubmitting(false);
        }
    }

    const handleDateChange = (event, dateValue) => {
        if (Platform.OS === "android") {
            setTimePicker(null);
        }
        if (event?.type === "dismissed" || !dateValue) return;

        if (timePicker === "date") {
            setSelectedDate(dateValue);
            setDateInputText(formatDateDisplay(dateValue));
        } else if (timePicker === "start") {
            handleStartTimeChange(dateValue);
        } else if (timePicker === "end") {
            setEndTime(dateValue);
        }
    };

    const pickerValue =
        timePicker === "date" ? selectedDate : timePicker === "start" ? startTime : endTime;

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
                            <Animated.View style={[styles.modalContent, { height: modalHeight }]}>
                                <KeyboardAvoidingView
                                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                                    style={{ flex: 1 }}
                                >
                                    <View style={styles.dragHeaderArea} {...panResponder.panHandlers}>
                                        <View style={styles.dragIndicator} />
                                        <Text style={styles.title}>Lançar agendamento retroativo</Text>
                                        <Text style={styles.subtitleDescription}>
                                            Registre atendimentos já realizados
                                        </Text>
                                    </View>

                                    <ScrollView
                                        style={styles.scrollArea}
                                        contentContainerStyle={styles.scrollContainer}
                                        showsVerticalScrollIndicator={false}
                                    >
                                        <View style={{ marginBottom: 16 }}>
                                            <View style={styles.dateHeaderRow}>
                                                <Text style={styles.label}>
                                                    Data do atendimento <Text style={styles.requiredMark}>*</Text>
                                                </Text>
                                                <TouchableOpacity
                                                    onPress={() => setUseManualDateInput(!useManualDateInput)}
                                                >
                                                    <Text style={styles.toggleModeText}>
                                                        {useManualDateInput ? "Usar calendário" : "Digitar data"}
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>

                                            {useManualDateInput ? (
                                                <TextInput
                                                    style={styles.textInputStyle}
                                                    value={dateInputText}
                                                    onChangeText={handleDateTextChange}
                                                    placeholder="DD/MM/AAAA"
                                                    keyboardType="numeric"
                                                    maxLength={10}
                                                    placeholderTextColor={colors.placeholder}
                                                />
                                            ) : (
                                                <TouchableOpacity
                                                    style={styles.input}
                                                    onPress={() => setTimePicker("date")}
                                                >
                                                    <Text style={styles.inputValue}>
                                                        {formatDateDisplay(selectedDate)}
                                                    </Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>

                                        <Field
                                            label="Cliente"
                                            required
                                            value={client?.label}
                                            placeholder="Selecionar cliente"
                                            onPress={() => setPickerOpen("client")}
                                        />

                                        <Field
                                            label="Profissional"
                                            required
                                            value={staff?.label}
                                            placeholder="Selecionar profissional"
                                            onPress={() => setPickerOpen("staff")}
                                        />

                                        <Field
                                            label="Serviço"
                                            required
                                            value={service?.label}
                                            placeholder="Selecionar serviço (Obrigatório)"
                                            onPress={() => setPickerOpen("service")}
                                        />

                                        <View style={styles.row}>
                                            <View style={{ flex: 1, marginRight: 8 }}>
                                                <Text style={styles.label}>Valor (R$)</Text>
                                                <TextInput
                                                    style={styles.textInputStyle}
                                                    value={amountText}
                                                    onChangeText={setAmountText}
                                                    keyboardType="decimal-pad"
                                                    placeholder="Preço do serviço"
                                                    placeholderTextColor={colors.placeholder}
                                                />
                                            </View>
                                            <View style={{ flex: 1, marginLeft: 8 }}>
                                                <Text style={styles.label}>Desconto (R$)</Text>
                                                <TextInput
                                                    style={styles.textInputStyle}
                                                    value={discountText}
                                                    onChangeText={setDiscountText}
                                                    keyboardType="decimal-pad"
                                                    placeholder="0,00"
                                                    placeholderTextColor={colors.placeholder}
                                                />
                                            </View>
                                        </View>

                                        <View style={styles.totalBox}>
                                            <Text style={styles.totalLabel}>Valor total:</Text>
                                            <Text style={styles.totalValue}>
                                                {total != null && !isNaN(total)
                                                    ? formatCurrency(Math.max(total, 0))
                                                    : "Preço do serviço"}
                                            </Text>
                                        </View>

                                        <Text style={styles.label}>Situação do pagamento</Text>
                                        <View style={styles.statusRow}>
                                            {PAYMENT_STATUSES.map((status) => {
                                                const selected = paymentStatus === status.id;
                                                return (
                                                    <TouchableOpacity
                                                        key={status.id}
                                                        style={[
                                                            styles.statusOption,
                                                            selected && styles.statusOptionSelected,
                                                        ]}
                                                        onPress={() => setPaymentStatus(status.id)}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.statusText,
                                                                selected && styles.statusTextSelected,
                                                            ]}
                                                        >
                                                            {status.label}
                                                        </Text>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>

                                        {!isPending && (
                                            <Field
                                                label="Forma de pagamento"
                                                required
                                                value={paymentMethod?.label}
                                                placeholder="Selecionar forma de pagamento"
                                                onPress={() => setPickerOpen("payment")}
                                            />
                                        )}

                                        <View style={styles.row}>
                                            <View style={{ flex: 1, marginRight: 8 }}>
                                                <Field
                                                    label="Início"
                                                    required
                                                    value={formatTime(startTime.toISOString())}
                                                    onPress={() => setTimePicker("start")}
                                                />
                                            </View>
                                            <View style={{ flex: 1, marginLeft: 8 }}>
                                                <Field
                                                    label="Fim"
                                                    required
                                                    value={formatTime(endTime.toISOString())}
                                                    onPress={() => setTimePicker("end")}
                                                />
                                            </View>
                                        </View>

                                        <Text style={styles.label}>Observações</Text>
                                        <TextInput
                                            style={[styles.textInputStyle, { height: 80, textAlignVertical: "top" }]}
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
                                                <Text style={styles.submitButtonText}>Salvar registro</Text>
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
                                    maximumDate={new Date()}
                                    is24Hour={true}
                                    display={timePicker === "date" ? "inline" : "spinner"}
                                    locale="pt-BR"
                                    textColor={colors.black}
                                    themeVariant="light"
                                    onChange={handleDateChange}
                                    style={
                                        timePicker === "date"
                                            ? styles.dateTimePickerInline
                                            : styles.dateTimePickerSpinner
                                    }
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
                        maximumDate={new Date()}
                        is24Hour={true}
                        display={timePicker === "date" ? "calendar" : "clock"}
                        onChange={handleDateChange}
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
            <SelectModal
                visible={pickerOpen === "payment"}
                title="Forma de pagamento"
                items={PAYMENT_METHODS}
                loading={false}
                onSelect={(item) => {
                    setPaymentMethod(item);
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
        paddingTop: 12,
        backgroundColor: colors.background,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
    },
    dragIndicator: {
        width: 44,
        height: 5,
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
    subtitleDescription: {
        fontSize: 14,
        color: colors.textSecondary,
        marginBottom: 16,
    },
    label: {
        fontSize: 14,
        fontWeight: "bold",
        color: colors.textPrimary,
        marginBottom: 6,
    },
    requiredMark: {
        color: colors.required,
        fontWeight: "bold",
    },
    dateHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    toggleModeText: {
        fontSize: 12,
        color: colors.link,
        fontWeight: "bold",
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
    textInputStyle: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 8,
        padding: 12,
        backgroundColor: colors.inputBackground,
        fontSize: 16,
        color: colors.black,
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
    totalBox: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: colors.totalBackground,
        padding: 12,
        borderRadius: 8,
        marginTop: 12,
        marginBottom: 16,
    },
    totalLabel: {
        fontSize: 14,
        fontWeight: "600",
        color: colors.textStrong,
    },
    totalValue: {
        fontSize: 16,
        fontWeight: "bold",
        color: colors.success,
    },
    statusRow: {
        flexDirection: "row",
        marginBottom: 16,
    },
    statusOption: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.inputBackground,
        marginRight: 8,
    },
    statusOptionSelected: {
        borderColor: colors.primary,
        backgroundColor: colors.selectedBackground,
    },
    statusText: {
        fontSize: 14,
        color: colors.black,
    },
    statusTextSelected: {
        color: colors.primary,
        fontWeight: "bold",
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
        color: colors.textSecondary,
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
    // Calendário "inline" precisa de altura própria (cerca de 340)
    dateTimePickerInline: {
        width: "100%",
        height: 340,
    },
    dateTimePickerSpinner: {
        width: "100%",
        height: 216,
    },
});