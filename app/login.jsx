import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import api from "../src/services/api";
import { getMe } from "../src/services/Auth";
import { salvarItem, removerItem } from "../src/services/storage";

const COLORS = {
  
  primary: "#B76E79",
  dark: "#B76E79",
  highlight: "#B76370",
  action: "#B76E79",

  // superfícies
  white: "#F5F0E6",

  // textos
  text: "#333333",

  // bordas / sombras
  border: "#CCCCCC",
  shadow: "#000000",
};

const { width } = Dimensions.get("window");

function exibirAlerta(titulo, mensagem) {
  if (Platform.OS === "web") {
    window.alert(`${titulo}\n${mensagem}`);
  } else {
    Alert.alert(titulo, mensagem);
  }
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showValues, setShowValues] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async () => {
    const emailLimpo = email.trim();
    const passwordLimpo = password.trim();

    if (emailLimpo === "" || passwordLimpo === "") {
      exibirAlerta("Erro", "Por favor, preencha todos os campos.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email: emailLimpo,
        password: passwordLimpo,
      });

      const token = response.data.token;
      if (!token) {
        exibirAlerta(
          "Erro",
          "O servidor respondeu, mas não retornou um token válido."
        );
        return;
      }

      await salvarItem("token", token);

      const me = await getMe();
      if (me?.role !== "MANAGER") {
        await removerItem("token");
        exibirAlerta("Acesso negado", "Apenas gerentes podem acessar o app.");
        return;
      }

      router.replace("/(tabs)/Home");
    } catch (error) {
      const status = error?.response?.status;
      const mensagemServidor = error?.response?.data?.message;

      if (status === 401 || status === 403) {
        exibirAlerta(
          "E-mail ou senha incorretos.",
          mensagemServidor
        );
      } else if (!error?.isAxiosError) {
        exibirAlerta("Erro inesperado", String(error?.message ?? error));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView
        style={{ backgroundColor: COLORS.highlight }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formBox}>
          <Text style={styles.title}>Login</Text>

          <Text style={styles.label}>E-mail</Text>
          <TextInput
            style={styles.input}
            placeholderTextColor= "#777777"
            placeholder="seu@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
          />

          <Text style={styles.label}>Senha</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholderTextColor= "#777777"
              placeholder="********"
              secureTextEntry={!showValues}
              value={password}
              onChangeText={setPassword}
              editable={!loading}
            />
            <Pressable
              onPress={() => setShowValues((s) => !s)}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showValues ? "eye-outline" : "eye-off-outline"}
                size={23}
                color={COLORS.dark}
              />
            </Pressable>
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.buttonText}>Entrar</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: COLORS.highlight,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  formBox: {
    backgroundColor: COLORS.white,
    width: width * 0.9,
    maxWidth: 400,
    padding: 30,
    borderRadius: 8,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.dark,
    marginBottom: 24,
    textAlign: "center",
  },
  label: {
    fontSize: 14,
    color: COLORS.primary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 12,
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 20,
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    paddingHorizontal: 12,
    marginBottom: 20,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
  },
  eyeButton: {
    paddingLeft: 8,
  },
  button: {
    backgroundColor: COLORS.action,
    padding: 14,
    borderRadius: 15,
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "bold",
  },
});