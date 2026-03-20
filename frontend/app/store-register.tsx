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
import { storesAPI, categoriesAPI } from '../src/utils/api';
import { Category } from '../src/types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../src/store/authStore';

export default function StoreRegisterScreen() {
  const router = useRouter();
  const { checkAuth } = useAuthStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  
  // Step 1: Basic info
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  
  // Step 2: Address
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  
  // Step 3: Details
  const [description, setDescription] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [hasDelivery, setHasDelivery] = useState(false);
  const [acceptsCard, setAcceptsCard] = useState(true);
  const [acceptsCash, setAcceptsCash] = useState(true);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const response = await categoriesAPI.getAll();
      setCategories(response.data);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const validateStep1 = () => {
    if (!name.trim()) {
      Alert.alert('Ошибка', 'Введите название магазина');
      return false;
    }
    if (!email.trim() || !email.includes('@')) {
      Alert.alert('Ошибка', 'Введите корректный email');
      return false;
    }
    if (!password.trim() || password.length < 6) {
      Alert.alert('Ошибка', 'Пароль должен быть не менее 6 символов');
      return false;
    }
    if (!phone.trim()) {
      Alert.alert('Ошибка', 'Введите телефон');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!street.trim()) {
      Alert.alert('Ошибка', 'Введите адрес');
      return false;
    }
    if (!city.trim()) {
      Alert.alert('Ошибка', 'Введите город');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      router.back();
    }
  };

  const toggleCategory = (categoryId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const handleSubmit = async () => {
    if (selectedCategories.length === 0) {
      Alert.alert('Ошибка', 'Выберите хотя бы одну категорию');
      return;
    }

    setLoading(true);
    try {
      const paymentMethods = [];
      if (acceptsCash) paymentMethods.push('cash');
      if (acceptsCard) paymentMethods.push('card');

      const response = await storesAPI.register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        description: description.trim() || undefined,
        address: {
          street: street.trim(),
          city: city.trim(),
          district: district.trim() || undefined,
        },
        categories: selectedCategories,
        has_delivery: hasDelivery,
        payment_methods: paymentMethods,
        photos: [],
      });

      // Save token
      if (response.data.token) {
        await AsyncStorage.setItem('auth_token', response.data.token);
        await checkAuth();
      }

      Alert.alert(
        'Успешно!',
        'Ваш магазин зарегистрирован и отправлен на модерацию. Вы можете начать добавлять товары.',
        [{ text: 'OK', onPress: () => router.replace('/profile') }]
      );
    } catch (error: any) {
      Alert.alert('Ошибка', error.response?.data?.detail || 'Не удалось зарегистрировать магазин');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Регистрация магазина</Text>
          <View style={styles.stepIndicator}>
            <Text style={styles.stepText}>{step}/3</Text>
          </View>
        </View>

        {/* Progress */}
        <View style={styles.progressContainer}>
          <View style={[styles.progressBar, { width: `${(step / 3) * 100}%` }]} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {step === 1 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Основная информация</Text>
              <Text style={styles.stepSubtitle}>Введите данные вашего магазина</Text>

              <View style={styles.inputContainer}>
                <Ionicons name="storefront-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Название магазина *"
                  placeholderTextColor="#9CA3AF"
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.inputContainer}>
                <Ionicons name="mail-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Email *"
                  placeholderTextColor="#9CA3AF"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputContainer}>
                <Ionicons name="lock-closed-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Пароль *"
                  placeholderTextColor="#9CA3AF"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                />
              </View>

              <View style={styles.inputContainer}>
                <Ionicons name="call-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Телефон *"
                  placeholderTextColor="#9CA3AF"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </View>
            </View>
          )}

          {step === 2 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Адрес магазина</Text>
              <Text style={styles.stepSubtitle}>Где находится ваш магазин?</Text>

              <View style={styles.inputContainer}>
                <Ionicons name="business-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Город *"
                  placeholderTextColor="#9CA3AF"
                  value={city}
                  onChangeText={setCity}
                />
              </View>

              <View style={styles.inputContainer}>
                <Ionicons name="location-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Улица, дом *"
                  placeholderTextColor="#9CA3AF"
                  value={street}
                  onChangeText={setStreet}
                />
              </View>

              <View style={styles.inputContainer}>
                <Ionicons name="map-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Район (необязательно)"
                  placeholderTextColor="#9CA3AF"
                  value={district}
                  onChangeText={setDistrict}
                />
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Детали</Text>
              <Text style={styles.stepSubtitle}>Расскажите больше о магазине</Text>

              <View style={styles.inputContainerLarge}>
                <TextInput
                  style={styles.inputLarge}
                  placeholder="Описание магазина"
                  placeholderTextColor="#9CA3AF"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                />
              </View>

              <Text style={styles.sectionLabel}>Категории товаров *</Text>
              <View style={styles.categoriesGrid}>
                {categories.map((cat) => (
                  <TouchableOpacity
                    key={cat.category_id}
                    style={[
                      styles.categoryChip,
                      selectedCategories.includes(cat.category_id) && styles.categoryChipActive,
                    ]}
                    onPress={() => toggleCategory(cat.category_id)}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        selectedCategories.includes(cat.category_id) && styles.categoryChipTextActive,
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.sectionLabel}>Услуги</Text>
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

              <Text style={styles.sectionLabel}>Способы оплаты</Text>
              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setAcceptsCash(!acceptsCash)}
              >
                <Ionicons
                  name={acceptsCash ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={acceptsCash ? '#4F46E5' : '#9CA3AF'}
                />
                <Text style={styles.checkboxLabel}>Наличные</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setAcceptsCard(!acceptsCard)}
              >
                <Ionicons
                  name={acceptsCard ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={acceptsCard ? '#4F46E5' : '#9CA3AF'}
                />
                <Text style={styles.checkboxLabel}>Карта</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* Actions */}
        <View style={styles.actions}>
          {step < 3 ? (
            <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
              <Text style={styles.nextButtonText}>Далее</Text>
              <Ionicons name="arrow-forward" size={20} color="#FFF" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="checkmark" size={20} color="#FFF" />
                  <Text style={styles.submitButtonText}>Зарегистрировать</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2937',
    textAlign: 'center',
  },
  stepIndicator: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  stepText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4F46E5',
  },
  progressContainer: {
    height: 3,
    backgroundColor: '#F3F4F6',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4F46E5',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  stepSubtitle: {
    fontSize: 15,
    color: '#6B7280',
    marginTop: 8,
    marginBottom: 24,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 52,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
  },
  inputContainerLarge: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 16,
  },
  inputLarge: {
    fontSize: 16,
    color: '#1F2937',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 12,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFF',
  },
  categoryChipActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  categoryChipText: {
    fontSize: 14,
    color: '#6B7280',
  },
  categoryChipTextActive: {
    color: '#FFF',
    fontWeight: '600',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },
  checkboxLabel: {
    fontSize: 15,
    color: '#4B5563',
  },
  actions: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F46E5',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  nextButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
