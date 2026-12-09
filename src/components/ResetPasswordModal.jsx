import { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { resetUserPassword } from "../services/users";

const COLORS = {
  primary: "#B76E79",
  primaryDark: "#B76E79",
  primaryMedium: "#B76E79",
  primaryLight: "#FAF0F5",
  primarySurface: "#FAF0F5",

  buttonBg: "#B76E79",
    buttonText: "#FFFFFF",
  background: "#F5F0E6",
  overlay: "rgba(0,0,0,0.5)",

  border: "#DDD",
  textPrimary: "#333333",
  textSecondary: "#666666",
  textPlaceholder: "#999999",
  textCancel: "#777777",
  inputText: "#000000",
  white: "#FFFFFF",
};

/**
 * @param {object|null} user usuário que terá a senha redefinida
 */
export default function ResetPasswordModal({ visible, user, onClose }) {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) setPassword("");
  }, [visible]);

  async function handleSubmit() {
    if (password.length < 6 || password.length > 100) {
      Alert.alert("Atenção", "A senha deve ter entre 6 e 100 caracteres.");
      return;
    }

    setSubmitting(true);
    try {
      await resetUserPassword(user.id, password);
      Alert.alert("Pronto", "Senha redefinida com sucesso.");
      onClose();
    } catch (err) {
      // erro já mostrado pelo interceptor global
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.card}>
          <Text style={styles.title}>Redefinir senha</Text>
          <Text style={styles.subtitle}>{user.name}</Text>

          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Nova senha (mín. 6 caracteres)"
            placeholderTextColor={COLORS.textPlaceholder}
            secureTextEntry
            autoCapitalize="none"
          />

          <TouchableOpacity style={styles.submitButton} onPress={handleSubmit} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color={COLORS.buttonText} />
            ) : (
              <Text style={styles.submitButtonText}>Salvar nova senha</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={submitting}>
            <Text style={styles.cancelButtonText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    backgroundColor: COLORS.background,
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    elevation: 5,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.primaryDark,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 16,
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    backgroundColor: COLORS.white,
    color: COLORS.inputText,
    fontSize: 15,
    marginBottom: 16,
  },
  submitButton: {
    backgroundColor: COLORS.buttonBg,
    borderRadius: 15,
    padding: 14,
    alignItems: "center",
  },
  submitButtonText: {
    color: COLORS.buttonText,
    fontWeight: "bold",
    fontSize: 15,
  },
  cancelButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    alignItems: "center",
    padding: 12,
    marginTop: 10,
  },
  cancelButtonText: {
    color: COLORS.textCancel,
    fontWeight: "600",
  },
});