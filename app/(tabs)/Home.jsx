import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Animated,
} from 'react-native';
import { useState, useCallback, useRef } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/hooks/useAuth';
import { useHomeData } from '../../src/hooks/useHomeData';
import { formatTime, formatWeekdayDate } from '../../src/utils/date';
import { abrirWhatsApp } from '../../src/utils/whatsapp';
import { getClients } from '../../src/services/clients';
import FinishAppointmentModal from '../../src/components/FinishAppointmentModal';
import {
  finishAppointment,
  cancelAppointment,
} from '../../src/services/appointments';

const COLORS = {
  primary: '#B76E79',
  primaryDark: '#B76E79',
  primaryMedium: '#B76E79',
  primaryLight: '#FAF0F5',
  primarySurface: '#FAF0F5',

  statusScheduled: '#D1779F',
  statusDone: '#4CAF50',
  statusCanceled: '#bbbbbb',
  statusFallback: '#fcfcfc',
  danger: '#DC2626',

  whatsapp: '#25D366',
  whatsappBg: '#E8F8EE',

  background: '#F5F0E6',
  surface: '#f9f9f9',
  emptyBackground: '#FDFDFD',
  dropdownActive: '#F5F5F5',

  border: '#eeeeee',
  borderLight: '#F0F0F0',
  dropdownBorder: '#E5E5E5',
  dropdownDivider: '#F2F2F2',

  textPrimary: '#333333',
  textSecondary: '#888888',
  textMuted: '#999999',
  textDarkMuted: '#555555',
  white: '#ffffff',
  shadow: '#000000',
};

const ROLE_LABELS = {
  MANAGER: 'Gerente',
  STAFF: 'Funcionário(a)',
};

const PERIOD_OPTIONS = [
  { key: 'DAY', label: 'Hoje', title: 'Agendamentos de Hoje' },
  { key: 'WEEK', label: 'Semana', title: 'Agendamentos da Semana' },
  { key: 'MONTH', label: 'Mês', title: 'Agendamentos do Mês' },
];

const EMPTY_MESSAGES = {
  DAY: 'Nenhum agendamento para hoje.',
  WEEK: 'Nenhum agendamento para esta semana.',
  MONTH: 'Nenhum agendamento para este mês.',
};

export default function Home() {
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [viewMode, setViewMode] = useState('WEEK');
  const { user, refetch: refetchAuth, logout } = useAuth();
  const {
    nextAppointments = [],
    loading: dataLoading,
    refetch: refetchData,
  } = useHomeData(user?.role, viewMode);

  const [periodOpen, setPeriodOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedApptToFinish, setSelectedApptToFinish] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [clients, setClients] = useState([]);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuAnim = useRef(new Animated.Value(0)).current;

  const loadClients = useCallback(async () => {
    try {
      const res = await getClients();
      setClients(
        res.map((c) => ({ id: c.id, phone: c.phone, notes: c.notes }))
      );
    } catch (err) {
      // Tratado via interceptor da API
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadClients();
      if (user?.role) {
        refetchData();
      }
    }, [user?.role, refetchData, loadClients]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchAuth?.(), refetchData?.(), loadClients()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchAuth, refetchData, loadClients]);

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
    if (!menuOpen) return;
    setMenuOpen(false);
    Animated.timing(menuAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }

  function goToUsers() {
    closeMenu();
    router.navigate('/Usuarios');
  }

  function handleLogout() {
    closeMenu();
    Alert.alert('Sair da conta', 'Tem certeza que quer sair?', [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } finally {
            router.replace('/login');
          }
        },
      },
    ]);
  }

  function getPhone(item) {
    const direct = item.clientPhone || item.client?.phone;
    if (direct) return direct;
    const clientId = item.clientId ?? item.client?.id;
    return clients.find((c) => c.id === clientId)?.phone;
  }

  function getClientNotes(item) {
    const clientId = item.clientId ?? item.client?.id;
    return clients.find((c) => c.id === clientId)?.notes;
  }

  function lembrarPeloWhatsApp(item) {
    const clientName = item.clientName || item.client?.name || 'Cliente';
    const serviceName =
      item.serviceName || item.service?.name || item.serviceItem?.name;
    const hora = formatTime(item.startAt);

    const dataObj = new Date(item.startAt);
    const dia = String(dataObj.getDate()).padStart(2, '0');
    const mes = String(dataObj.getMonth() + 1).padStart(2, '0');
    const ano = dataObj.getFullYear();

    const mensagem =
      `Olá ${clientName}! Passando para lembrar do seu horário` +
      `${serviceName ? ` de ${serviceName}` : ''}` +
      ` no dia ${dia}/${mes}/${ano} às ${hora}. Podemos confirmar?`;

    abrirWhatsApp(getPhone(item), mensagem);
  }

  const FAN_ITEMS = [
    {
      key: 'users',
      icon: 'people-outline',
      label: 'Usuários',
      x: -55,
      y: 0,
      onPress: goToUsers,
    },
    {
      key: 'logout',
      icon: 'log-out-outline',
      label: 'Sair',
      x: -25,
      y: 52,
      onPress: handleLogout,
      danger: true,
    },
  ];

  async function handleConfirmFinish(id, paymentDetails) {
    setSubmitting(true);
    try {
      await finishAppointment(id, paymentDetails);
      setSelectedApptToFinish(null);
      Alert.alert('Sucesso', 'Agendamento finalizado com sucesso!');
      refetchData();
    } catch (err) {
      Alert.alert('Erro', 'Não foi possível finalizar o agendamento.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCancelAppointment(id) {
    Alert.alert(
      'Cancelar agendamento',
      'Tem certeza que quer cancelar este agendamento?',
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Cancelar agendamento',
          style: 'destructive',
          onPress: async () => {
            try {
              setSubmitting(true);
              await cancelAppointment(id);
              Alert.alert('Cancelado', 'Agendamento cancelado com sucesso!');
              refetchData();
            } catch (err) {
              Alert.alert('Erro', 'Não foi possível cancelar o agendamento.');
            } finally {
              setSubmitting(false);
            }
          },
        },
      ],
    );
  }

  const firstName = user?.name?.split(' ')[0] ?? 'Usuário';

  return (
    <View style={styles.root}>
      {/* Cabeçalho fixo, acima do backdrop */}
      <View style={[styles.header, { padding: width * 0.05 }]}>
        <View style={styles.welcomeBox}>
          <Text style={styles.title}>Olá, {firstName}</Text>
          {user?.role && (
            <Text style={styles.roleTag}>
              {ROLE_LABELS[user.role] ?? user.role}
            </Text>
          )}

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
                pointerEvents={menuOpen ? 'auto' : 'none'}
                style={[
                  styles.fanItem,
                  {
                    opacity: menuAnim,
                    transform: [{ translateX }, { translateY }, { scale }],
                  },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.fanButton,
                    item.danger && styles.fanButtonDanger,
                  ]}
                  onPress={item.onPress}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={item.danger ? COLORS.white : COLORS.primaryDark}
                  />
                </TouchableOpacity>
                <Text style={styles.fanLabel}>{item.label}</Text>
              </Animated.View>
            );
          })}

          <TouchableOpacity
            style={styles.gearButton}
            onPress={toggleMenu}
            activeOpacity={0.8}
          >
            <Animated.View
              style={{
                transform: [
                  {
                    rotate: menuAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '90deg'],
                    }),
                  },
                ],
              }}
            >
              <Ionicons
                name="settings-outline"
                size={22}
                color={COLORS.primaryDark}
              />
            </Animated.View>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={{ backgroundColor: COLORS.background }}
        contentContainerStyle={[
          styles.container,
          { paddingHorizontal: width * 0.05, paddingBottom: width * 0.05 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <TouchableOpacity
              style={styles.titleTrigger}
              onPress={() => setPeriodOpen((prev) => !prev)}
              activeOpacity={0.7}
            >
              <Text style={styles.sectionTitle}>
                {PERIOD_OPTIONS.find((o) => o.key === viewMode)?.title}
              </Text>
              <Text style={styles.dropdownArrow}>{periodOpen ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {periodOpen && (
              <View style={styles.dropdownList}>
                {PERIOD_OPTIONS.map((item, index) => {
                  const isActive = viewMode === item.key;
                  const isLast = index === PERIOD_OPTIONS.length - 1;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[
                        styles.dropdownItem,
                        isActive && styles.dropdownItemActive,
                        isLast && { borderBottomWidth: 0 },
                      ]}
                      onPress={() => {
                        setViewMode(item.key);
                        setPeriodOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          isActive && styles.dropdownItemTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                      {isActive && <Text style={styles.dropdownCheck}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {dataLoading ? (
            <ActivityIndicator
              size="small"
              color={COLORS.primary}
              style={{ marginTop: 10 }}
            />
          ) : nextAppointments.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{EMPTY_MESSAGES[viewMode]}</Text>
            </View>
          ) : (
            nextAppointments.map((appt, index) => {
              const clientName =
                appt.clientName || appt.client?.name || 'Cliente';
              const serviceName =
                appt.serviceName ||
                appt.service?.name ||
                appt.serviceItem?.name ||
                'Serviço não informado';
              const staffName = appt.staffName || appt.staff?.name;
              const clientNotes = getClientNotes(appt);

              return (
                <View key={appt.id ?? index} style={styles.appointmentCard}>
                  <TouchableOpacity
                    style={styles.whatsBtn}
                    onPress={() => lembrarPeloWhatsApp(appt)}
                    disabled={submitting}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name="logo-whatsapp"
                      size={28}
                      color={COLORS.whatsapp}
                    />
                  </TouchableOpacity>

                  <View style={styles.appointmentHeader}>
                    <View style={styles.appointmentTimeBox}>
                      <Text style={styles.appointmentTime}>
                        {formatTime(appt.startAt)}
                      </Text>
                      <Text style={styles.appointmentDay}>
                        {formatWeekdayDate(appt.startAt)}
                      </Text>
                    </View>

                    <View style={styles.appointmentInfo}>
                      <Text style={styles.appointmentClient}>{clientName}</Text>
                      <Text style={styles.appointmentDetail}>{serviceName}</Text>
                      {!!staffName && (
                        <Text style={styles.appointmentDetail}>
                          Profissional: {staffName}
                        </Text>
                      )}

                      {!!appt.notes && (
                        <Text style={styles.appointmentNotes} numberOfLines={2}>
                          {appt.notes}
                        </Text>
                      )}

                      {!!clientNotes && (
                        <Text
                          style={styles.appointmentClientNotes}
                          numberOfLines={2}
                        >
                          Cliente: {clientNotes}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={() => handleCancelAppointment(appt.id)}
                      disabled={submitting}
                    >
                      <Text style={styles.cancelText}>Cancelar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.finishButton}
                      onPress={() => setSelectedApptToFinish(appt)}
                      disabled={submitting}
                    >
                      <Text style={styles.finishText}>Finalizar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <FinishAppointmentModal
          visible={!!selectedApptToFinish}
          appointment={selectedApptToFinish}
          onClose={() => setSelectedApptToFinish(null)}
          onConfirm={handleConfirmFinish}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: {
    alignItems: 'center',
    zIndex: 10,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
  },
  container: {
    flexGrow: 1,
    alignItems: 'center',
  },
  welcomeBox: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: COLORS.white,
    padding: 20,
    paddingRight: 70,
    minHeight: 130,
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 0,
    zIndex: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    marginBottom: 5,
  },
  roleTag: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  gearButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  fanItem: {
    position: 'absolute',
    top: 12,
    right: 0,
    width: 64,
    alignItems: 'center',
    zIndex: 1,
  },
  fanButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  fanButtonDanger: {
    backgroundColor: COLORS.danger,
  },
  fanLabel: {
    marginTop: 3,
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  section: {
    width: '100%',
    maxWidth: 500,
    marginTop: 10,
  },
  sectionHeader: {
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  titleTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
  },
  emptyCard: {
    backgroundColor: COLORS.emptyBackground,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  appointmentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  appointmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  appointmentTimeBox: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginRight: 12,
  },
  appointmentTime: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  appointmentDay: {
    fontSize: 11,
    color: COLORS.primaryDark,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  appointmentInfo: {
    flex: 1,
    paddingRight: 52,
  },
  appointmentClient: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  appointmentDetail: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  appointmentNotes: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontStyle: 'italic',
    marginTop: 4,
  },
  appointmentClientNotes: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  whatsBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.whatsappBg,
    zIndex: 1,
  },
  finishButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  finishText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: COLORS.danger,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 12,
  },
  dropdownArrow: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginLeft: 8,
  },
  dropdownList: {
    marginTop: 8,
    alignSelf: 'flex-end',
    minWidth: 130,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.dropdownBorder,
    borderRadius: 10,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.dropdownDivider,
  },
  dropdownItemActive: {
    backgroundColor: COLORS.dropdownActive,
  },
  dropdownItemText: {
    fontSize: 14,
    color: COLORS.textDarkMuted,
  },
  dropdownItemTextActive: {
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  dropdownCheck: {
    marginLeft: 12,
    color: COLORS.textDarkMuted,
    fontWeight: 'bold',
  },
});