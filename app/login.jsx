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
  Image,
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

    if (emailLimpo === "" || password === "") {
      exibirAlerta("Erro", "Por favor, preencha todos os campos.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email: emailLimpo,
        password: password,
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
          "Credenciais inválidas",
          mensagemServidor || "E-mail ou senha inválidos."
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
        style={{ backgroundColor: "#f4c5e9" }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formBox}>
          <Image
            source={require("../assets/favicon.png")}
            style={styles.logo}
          />
          <Text style={styles.title}>Login</Text>

          <Text style={styles.label}>E-mail</Text>
          <TextInput
            style={styles.input}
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
                color="#9E7B92"
              />
            </Pressable>
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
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
    backgroundColor: "#f4c5e9",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  formBox: {
    backgroundColor: "#ffffff",
    width: width * 0.9,
    maxWidth: 400,
    padding: 30,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  logo: {
    width: 50,
    height: 50,
    marginBottom: 20,
    alignSelf: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#9E7B92",
    marginBottom: 24,
    textAlign: "center",
  },
  label: {
    fontSize: 14,
    color: "#CE9DBB",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 15,
    padding: 12,
    fontSize: 16,
    color: "#333",
    marginBottom: 20,
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 15,
    paddingHorizontal: 12,
    marginBottom: 20,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
  },
  eyeButton: {
    paddingLeft: 8,
  },
  button: {
    backgroundColor: "#D1779F",
    padding: 14,
    borderRadius: 15,
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
