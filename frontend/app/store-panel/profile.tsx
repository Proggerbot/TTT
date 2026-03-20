import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { storesAPI } from '../../src/utils/api';
import { Store, WorkingHours } from '../../src/types';

const DAYS = [
  { key: 'monday', label: 'Понедельник', short: 'Пн' },
  { key: 'tuesday', label: 'Вторник', short: 'Вт' },
  { key: 'wednesday', label: 'Среда', short: 'Ср' },
  { key: 'thursday', label: 'Четверг', short: 'Чт' },
  { key: 'friday', label: 'Пятница', short: 'Пт' },
  { key: 'saturday', label: 'Суббота', short: 'Сб' },
  { key: 'sunday', label: 'Воскресенье', short: 'Вс' },
];

export default function StoreProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [hasDelivery, setHasDelivery] = useState(false);
  const [deliveryRadius, setDeliveryRadius] = useState('');
  const [paymentMethods, setPaymentMethods] = useState<string[]>(['cash', 'card']);
  const [workingHours, setWorkingHours] = useState<Record<string, string>>({});

  useEffect(() => {
    loadStore();
  }, []);

  const loadStore = async () => {
    try {
      const res = await storesAPI.getMy();
      const store: Store = res.data;
      setName(store.name);
      setDescription(store.description || '');
      setPhone(store.phone);
      setEmail(store.email || '');
      setWebsite(store.website || '');
      setStreet(store.address.street);
      setCity(store.address.city);
      setDistrict(store.address.district || '');
      setPostalCode(store.address.postal_code || '');
      setLat(store.address.lat ? String(store.address.lat) : '');
      setLng(store.address.lng ? String(store.address.lng) : '');
      setHasDelivery(store.has_delivery);
      setDeliveryRadius(store.delivery_radius ? String(store.delivery_radius) : '');
      setPaymentMethods(store.payment_methods);
      if (store.working_hours) {
        const hrs: Record<string, string> = {};
        for (const day of DAYS) {
          const val = (store.working_hours as any)[day.key];
          if (val) hrs[day.key] = val;
        }
        setWorkingHours(hrs);
      }
    } catch (error) {
      console.error('Error loading store:', error);
      Alert.alert('Ошибка', 'Не удалось загрузить данные магазина');
    } finally {
      setLoading(false);
    }
  };

  const togglePayment = (method: string) => {
    if (paymentMethods.includes(method)) {
      if (paymentMethods.length <= 1) return; // At least one required
      setPaymentMethods(paymentMethods.filter((m) => m !== method));
    } else {
      setPaymentMethods([...paymentMethods, method]);
    }
  };

  const updateWorkingHours = (day: string, value: string) => {
    setWorkingHours({ ...workingHours, [day]: value });
  };

  const setAllDaysHours = (hours: string) => {
    const newHours: Record<string, string> = {};
    DAYS.forEach((d) => (newHours[d.key] = hours));
    setWorkingHours(newHours);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Ошибка', 'Введите название магазина');
      return;
    }
    if (!phone.trim()) {
      Alert.alert('Ошибка', 'Введите телефон');
      return;
    }
    if (!street.trim() || !city.trim()) {
      Alert.alert('Ошибка', 'Заполните адрес');
      return;
    }

    setSaving(true);
    try {
      const updateData: any = {
        name: name.trim(),
        description: description.trim() || null,
        phone: phone.trim(),
        email: email.trim() || null,
        website: website.trim() || null,
        address: {
          street: street.trim(),
          city: city.trim(),
          district: district.trim() || null,
          postal_code: postalCode.trim() || null,
          lat: lat ? parseFloat(lat) : null,
          lng: lng ? parseFloat(lng) : null,
        },
        has_delivery: hasDelivery,
        delivery_radius: deliveryRadius ? parseFloat(deliveryRadius) : null,
        payment_methods: paymentMethods,
        working_hours: Object.keys(workingHours).length > 0 ? workingHours : null,
      };

      await storesAPI.updateMy(updateData);
      Alert.alert('Сохранено!', 'Данные магазина обновлены');
    } catch (error: any) {
      Alert.alert('Ошибка', error.response?.data?.detail || 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Настройки магазина</Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Basic Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Основная информация</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Название *</Text>
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Название магазина" placeholderTextColor="#9CA3AF" />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Описание</Text>
              <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="Расскажите о магазине..." placeholderTextColor="#9CA3AF" multiline numberOfLines={3} />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Телефон *</Text>
              <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="+7 (___) ___-__-__" placeholderTextColor="#9CA3AF" keyboardType="phone-pad" />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email</Text>
              <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="shop@example.com" placeholderTextColor="#9CA3AF" keyboardType="email-address" autoCapitalize="none" />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Сайт</Text>
              <TextInput style={styles.input} value={website} onChangeText={setWebsite} placeholder="https://example.com" placeholderTextColor="#9CA3AF" autoCapitalize="none" />
            </View>
          </View>

          {/* Address */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Адрес</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Улица, дом *</Text>
              <TextInput style={styles.input} value={street} onChangeText={setStreet} placeholder="ул. Ленина, 10" placeholderTextColor="#9CA3AF" />
            </View>

            <View style={styles.row}>
              <View style={[styles.inputContainer, { flex: 1 }]}>
                <Text style={styles.label}>Город *</Text>
                <TextInput style={styles.input} value={city} onChangeText={setCity} placeholder="Москва" placeholderTextColor="#9CA3AF" />
              </View>
              <View style={[styles.inputContainer, { flex: 1, marginLeft: 12 }]}>
                <Text style={styles.label}>Район</Text>
                <TextInput style={styles.input} value={district} onChangeText={setDistrict} placeholder="Центральный" placeholderTextColor="#9CA3AF" />
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.inputContainer, { flex: 1 }]}>
                <Text style={styles.label}>Широта</Text>
                <TextInput style={styles.input} value={lat} onChangeText={setLat} placeholder="55.7558" placeholderTextColor="#9CA3AF" keyboardType="numeric" />
              </View>
              <View style={[styles.inputContainer, { flex: 1, marginLeft: 12 }]}>
                <Text style={styles.label}>Долгота</Text>
                <TextInput style={styles.input} value={lng} onChangeText={setLng} placeholder="37.6173" placeholderTextColor="#9CA3AF" keyboardType="numeric" />
              </View>
            </View>

            <Text style={styles.hint}>
              Координаты нужны для расчёта расстояния до покупателей. Можно найти в Яндекс.Картах.
            </Text>
          </View>

          {/* Working Hours */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Время работы</Text>
            <TouchableOpacity
              style={styles.quickSetButton}
              onPress={() => setAllDaysHours('09:00-21:00')}
            >
              <Ionicons name="time-outline" size={16} color="#4F46E5" />
              <Text style={styles.quickSetText}>Установить 09:00-21:00 на все дни</Text>
            </TouchableOpacity>

            {DAYS.map((day) => (
              <View key={day.key} style={styles.dayRow}>
                <Text style={styles.dayLabel}>{day.short}</Text>
                <TextInput
                  style={styles.hoursInput}
                  value={workingHours[day.key] || ''}
                  onChangeText={(v) => updateWorkingHours(day.key, v)}
                  placeholder="09:00-21:00"
                  placeholderTextColor="#C4C4C4"
                />
              </View>
            ))}
            <Text style={styles.hint}>Оставьте пустым для выходного дня</Text>
          </View>

          {/* Delivery & Payment */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Доставка и оплата</Text>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setHasDelivery(!hasDelivery)}
            >
              <Ionicons
                name={hasDelivery ? 'checkbox' : 'square-outline'}
                size={24}
                color={hasDelivery ? '#4F46E5' : '#9CA3AF'}
              />
              <Text style={styles.checkboxLabel}>Есть доставка</Text>
            </TouchableOpacity>

            {hasDelivery && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Радиус доставки (км)</Text>
                <TextInput
                  style={styles.input}
                  value={deliveryRadius}
                  onChangeText={setDeliveryRadius}
                  placeholder="5"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                />
              </View>
            )}

            <Text style={[styles.label, { marginTop: 8 }]}>Способы оплаты</Text>
            <View style={styles.paymentRow}>
              {[
                { value: 'cash', label: 'Наличные', icon: 'cash-outline' as const },
                { value: 'card', label: 'Карта', icon: 'card-outline' as const },
                { value: 'transfer', label: 'Перевод', icon: 'swap-horizontal-outline' as const },
              ].map((pm) => (
                <TouchableOpacity
                  key={pm.value}
                  style={[
                    styles.paymentChip,
                    paymentMethods.includes(pm.value) && styles.paymentChipActive,
                  ]}
                  onPress={() => togglePayment(pm.value)}
                >
                  <Ionicons
                    name={pm.icon}
                    size={18}
                    color={paymentMethods.includes(pm.value) ? '#4F46E5' : '#9CA3AF'}
                  />
                  <Text
                    style={[
                      styles.paymentChipText,
                      paymentMethods.includes(pm.value) && styles.paymentChipTextActive,
                    ]}
                  >
                    {pm.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={{ height: 24 }} />
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="checkmark" size={20} color="#FFF" />
                <Text style={styles.saveButtonText}>Сохранить</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  backButton: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#1F2937', textAlign: 'center' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 16 },
  section: {
    backgroundColor: '#FFF', marginTop: 12, padding: 16,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#1F2937', marginBottom: 16 },
  inputContainer: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    backgroundColor: '#F9FAFB', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#1F2937', borderWidth: 1, borderColor: '#E5E7EB',
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row' },
  hint: { fontSize: 12, color: '#9CA3AF', marginTop: 4, fontStyle: 'italic' },
  quickSetButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#EEF2FF', padding: 12, borderRadius: 10, marginBottom: 12,
  },
  quickSetText: { fontSize: 13, color: '#4F46E5', fontWeight: '600' },
  dayRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 12,
  },
  dayLabel: { width: 28, fontSize: 14, fontWeight: '600', color: '#4B5563' },
  hoursInput: {
    flex: 1, backgroundColor: '#F9FAFB', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 15, color: '#1F2937', borderWidth: 1, borderColor: '#E5E7EB', textAlign: 'center',
  },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  checkboxLabel: { fontSize: 15, color: '#1F2937', fontWeight: '500' },
  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  paymentChip: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 12, borderWidth: 1.5, borderColor: '#E5E7EB', gap: 8, backgroundColor: '#FFF',
  },
  paymentChipActive: { backgroundColor: '#EEF2FF', borderColor: '#4F46E5' },
  paymentChipText: { fontSize: 14, color: '#9CA3AF', fontWeight: '500' },
  paymentChipTextActive: { color: '#4F46E5' },
  footer: { padding: 16, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  saveButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#4F46E5', paddingVertical: 16, borderRadius: 12, gap: 8,
  },
  saveButtonDisabled: { opacity: 0.7 },
  saveButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
