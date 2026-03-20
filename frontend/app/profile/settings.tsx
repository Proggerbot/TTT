import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/authStore';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, updateProfile } = useAuthStore();
  
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [saving, setSaving] = useState(false);
  const [edited, setEdited] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setCity(user.city || '');
      setDistrict(user.district || '');
    }
  }, [user]);

  const hasChanges = () => {
    return (
      name !== (user?.name || '') ||
      phone !== (user?.phone || '') ||
      city !== (user?.city || '') ||
      district !== (user?.district || '')
    );
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Ошибка', 'Имя не может быть пустым');
      return;
    }
    
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
        city: city.trim() || undefined,
        district: district.trim() || undefined,
      });
      setEdited(false);
      Alert.alert('Готово', 'Профиль обновлён');
    } catch (err: any) {
      Alert.alert('Ошибка', err.message || 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (hasChanges()) {
      Alert.alert('Несохранённые изменения', 'Сохранить изменения перед выходом?', [
        { text: 'Не сохранять', style: 'destructive', onPress: () => router.back() },
        { text: 'Сохранить', onPress: async () => { await handleSave(); router.back(); } },
        { text: 'Отмена', style: 'cancel' },
      ]);
    } else {
      router.back();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Настройки профиля</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {/* Email (read-only) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <View style={styles.readOnlyField}>
              <Ionicons name="mail" size={20} color="#9CA3AF" />
              <Text style={styles.readOnlyText}>{user?.email}</Text>
              {user?.email_verified ? (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                </View>
              ) : (
                <TouchableOpacity style={styles.verifyLink} onPress={() => router.push('/verify')}>
                  <Text style={styles.verifyLinkText}>Подтвердить</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Имя</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="person" size={20} color="#9CA3AF" />
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={(t) => { setName(t); setEdited(true); }}
                placeholder="Ваше имя"
                placeholderTextColor="#D1D5DB"
              />
            </View>
          </View>

          {/* Phone */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Телефон</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="call" size={20} color="#9CA3AF" />
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={(t) => { setPhone(t); setEdited(true); }}
                placeholder="+7 (999) 123-45-67"
                placeholderTextColor="#D1D5DB"
                keyboardType="phone-pad"
              />
              {user?.phone_verified ? (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                </View>
              ) : phone ? (
                <TouchableOpacity style={styles.verifyLink} onPress={() => router.push('/verify')}>
                  <Text style={styles.verifyLinkText}>Подтвердить</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* City */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Город</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="location" size={20} color="#9CA3AF" />
              <TextInput
                style={styles.input}
                value={city}
                onChangeText={(t) => { setCity(t); setEdited(true); }}
                placeholder="Ваш город"
                placeholderTextColor="#D1D5DB"
              />
            </View>
            <Text style={styles.hint}>Используется как город по умолчанию для поиска</Text>
          </View>

          {/* District */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Район</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="map" size={20} color="#9CA3AF" />
              <TextInput
                style={styles.input}
                value={district}
                onChangeText={(t) => { setDistrict(t); setEdited(true); }}
                placeholder="Ваш район"
                placeholderTextColor="#D1D5DB"
              />
            </View>
            <Text style={styles.hint}>Для более точных результатов поиска</Text>
          </View>

          {/* Verification Status */}
          <View style={styles.verificationSection}>
            <Text style={styles.sectionTitle}>Статус верификации</Text>
            <View style={styles.verificationRow}>
              <Ionicons
                name={user?.email_verified ? 'checkmark-circle' : 'close-circle'}
                size={22}
                color={user?.email_verified ? '#10B981' : '#EF4444'}
              />
              <Text style={styles.verificationLabel}>Email</Text>
              <Text style={[styles.verificationStatus, user?.email_verified ? styles.verified : styles.unverified]}>
                {user?.email_verified ? 'Подтверждён' : 'Не подтверждён'}
              </Text>
            </View>
            <View style={styles.verificationRow}>
              <Ionicons
                name={user?.phone_verified ? 'checkmark-circle' : 'close-circle'}
                size={22}
                color={user?.phone_verified ? '#10B981' : '#EF4444'}
              />
              <Text style={styles.verificationLabel}>Телефон</Text>
              <Text style={[styles.verificationStatus, user?.phone_verified ? styles.verified : styles.unverified]}>
                {user?.phone_verified ? 'Подтверждён' : phone ? 'Не подтверждён' : 'Не указан'}
              </Text>
            </View>
            {(!user?.email_verified || (!user?.phone_verified && phone)) && (
              <TouchableOpacity style={styles.verifyBtn} onPress={() => router.push('/verify')}>
                <Ionicons name="shield-checkmark" size={18} color="#FFF" />
                <Text style={styles.verifyBtnText}>Подтвердить аккаунт</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>

        {/* Save Button */}
        {hasChanges() && (
          <View style={styles.saveContainer}>
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveText}>Сохранить изменения</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 100 },
  // Fields
  fieldGroup: { marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, gap: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  input: { flex: 1, fontSize: 16, color: '#1F2937' },
  readOnlyField: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  readOnlyText: { flex: 1, fontSize: 16, color: '#6B7280' },
  hint: { fontSize: 12, color: '#9CA3AF', marginTop: 6, marginLeft: 4 },
  // Verified badges
  verifiedBadge: { paddingLeft: 4 },
  verifyLink: { paddingHorizontal: 10, paddingVertical: 4, backgroundColor: '#EEF2FF', borderRadius: 8 },
  verifyLinkText: { fontSize: 12, fontWeight: '600', color: '#4F46E5' },
  // Verification Section
  verificationSection: { backgroundColor: '#FFF', borderRadius: 16, padding: 20, marginTop: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#1F2937', marginBottom: 16 },
  verificationRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  verificationLabel: { flex: 1, fontSize: 15, color: '#4B5563' },
  verificationStatus: { fontSize: 13, fontWeight: '600' },
  verified: { color: '#10B981' },
  unverified: { color: '#EF4444' },
  verifyBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#4F46E5', borderRadius: 12, paddingVertical: 14, marginTop: 16, gap: 8 },
  verifyBtnText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  // Save
  saveContainer: { padding: 16, borderTopWidth: 1, borderTopColor: '#E5E7EB', backgroundColor: '#FFF' },
  saveButton: { backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  saveDisabled: { opacity: 0.6 },
  saveText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
