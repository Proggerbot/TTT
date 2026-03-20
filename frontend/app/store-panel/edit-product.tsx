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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { productsAPI, categoriesAPI } from '../../src/utils/api';
import { Category, Product } from '../../src/types';

export default function EditProductScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [oldPrice, setOldPrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [status, setStatus] = useState('in_stock');
  const [brand, setBrand] = useState('');
  const [sku, setSku] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        categoriesAPI.getAll(),
        productsAPI.getById(id!),
      ]);
      setCategories(catRes.data);

      const product: Product = prodRes.data.product;
      setName(product.name);
      setDescription(product.description || '');
      setPrice(String(product.price));
      setOldPrice(product.old_price ? String(product.old_price) : '');
      setCategoryId(product.category_id);
      setQuantity(product.quantity ? String(product.quantity) : '');
      setStatus(product.status);
      setBrand(product.brand || '');
      setSku(product.sku || '');
      setPhotos(product.photos || []);
    } catch (error) {
      console.error('Error loading product:', error);
      Alert.alert('Ошибка', 'Не удалось загрузить товар');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    if (photos.length >= 5) {
      Alert.alert('Ограничение', 'Максимум 5 фотографий');
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled && result.assets[0].base64) {
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setPhotos([...photos, base64Image]);
      }
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось загрузить изображение');
    }
  };

  const takePhoto = async () => {
    if (photos.length >= 5) {
      Alert.alert('Ограничение', 'Максимум 5 фотографий');
      return;
    }
    const { status: camStatus } = await ImagePicker.requestCameraPermissionsAsync();
    if (camStatus !== 'granted') {
      Alert.alert('Внимание', 'Для съёмки нужен доступ к камере');
      return;
    }
    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled && result.assets[0].base64) {
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setPhotos([...photos, base64Image]);
      }
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось сделать фото');
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(photos.filter((_, i) => i !== index));
  };

  const showPhotoOptions = () => {
    Alert.alert('Добавить фото', 'Выберите источник', [
      { text: 'Камера', onPress: takePhoto },
      { text: 'Галерея', onPress: pickImage },
      { text: 'Отмена', style: 'cancel' },
    ]);
  };

  const getQuantityText = (qty: string) => {
    if (!qty) return undefined;
    const num = parseInt(qty);
    if (num > 10) return 'много';
    if (num > 3) return 'есть';
    return `${num} шт`;
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Ошибка', 'Введите название товара');
      return;
    }
    if (!price.trim() || isNaN(parseFloat(price))) {
      Alert.alert('Ошибка', 'Введите корректную цену');
      return;
    }
    if (!categoryId) {
      Alert.alert('Ошибка', 'Выберите категорию');
      return;
    }

    setSaving(true);
    try {
      await productsAPI.update(id!, {
        name: name.trim(),
        description: description.trim() || undefined,
        price: parseFloat(price),
        old_price: oldPrice ? parseFloat(oldPrice) : null,
        category_id: categoryId,
        quantity: quantity ? parseInt(quantity) : null,
        quantity_text: getQuantityText(quantity),
        status,
        brand: brand.trim() || null,
        sku: sku.trim() || null,
        photos,
      });
      Alert.alert('Сохранено!', 'Товар обновлён', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert('Ошибка', error.response?.data?.detail || 'Не удалось обновить товар');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Удалить товар?', 'Это действие нельзя отменить', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await productsAPI.delete(id!);
            Alert.alert('Удалено', 'Товар удалён');
            router.back();
          } catch (error) {
            Alert.alert('Ошибка', 'Не удалось удалить товар');
          }
        },
      },
    ]);
  };

  const statusOptions = [
    { value: 'in_stock', label: 'В наличии', color: '#10B981' },
    { value: 'low_stock', label: 'Мало', color: '#F59E0B' },
    { value: 'on_order', label: 'Под заказ', color: '#3B82F6' },
    { value: 'coming_soon', label: 'Скоро', color: '#8B5CF6' },
    { value: 'out_of_stock', label: 'Нет в наличии', color: '#EF4444' },
  ];

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Загрузка товара...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Редактирование</Text>
          <TouchableOpacity onPress={handleDelete} style={styles.deleteButton}>
            <Ionicons name="trash-outline" size={22} color="#EF4444" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Photo Section */}
          <View style={styles.photoSection}>
            <Text style={styles.label}>Фотографии</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoList}
            >
              {photos.map((photo, index) => (
                <View key={index} style={styles.photoItem}>
                  <Image source={{ uri: photo }} style={styles.photoImage} />
                  <TouchableOpacity
                    style={styles.removePhotoButton}
                    onPress={() => removePhoto(index)}
                  >
                    <Ionicons name="close-circle" size={24} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
              {photos.length < 5 && (
                <TouchableOpacity style={styles.addPhotoButton} onPress={showPhotoOptions}>
                  <Ionicons name="camera" size={28} color="#9CA3AF" />
                  <Text style={styles.addPhotoText}>Добавить</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Название *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Название товара"
              placeholderTextColor="#9CA3AF"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Описание</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="Характеристики, особенности..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.inputContainer, { flex: 1 }]}>
              <Text style={styles.label}>Цена *</Text>
              <TextInput
                style={styles.input}
                value={price}
                onChangeText={setPrice}
                placeholder="0"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.inputContainer, { flex: 1, marginLeft: 12 }]}>
              <Text style={styles.label}>Старая цена</Text>
              <TextInput
                style={styles.input}
                value={oldPrice}
                onChangeText={setOldPrice}
                placeholder="0"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Категория *</Text>
            <View style={styles.categoriesGrid}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.category_id}
                  style={[
                    styles.categoryChip,
                    categoryId === cat.category_id && styles.categoryChipActive,
                  ]}
                  onPress={() => setCategoryId(cat.category_id)}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      categoryId === cat.category_id && styles.categoryChipTextActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Статус</Text>
            <View style={styles.statusOptions}>
              {statusOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.statusChip,
                    status === option.value && {
                      backgroundColor: option.color + '20',
                      borderColor: option.color,
                    },
                  ]}
                  onPress={() => setStatus(option.value)}
                >
                  <View style={[styles.statusDot, { backgroundColor: option.color }]} />
                  <Text
                    style={[
                      styles.statusChipText,
                      status === option.value && { color: option.color },
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.inputContainer, { flex: 1 }]}>
              <Text style={styles.label}>Количество</Text>
              <TextInput
                style={styles.input}
                value={quantity}
                onChangeText={setQuantity}
                placeholder="Штук"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.inputContainer, { flex: 1, marginLeft: 12 }]}>
              <Text style={styles.label}>Бренд</Text>
              <TextInput
                style={styles.input}
                value={brand}
                onChangeText={setBrand}
                placeholder="Производитель"
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Артикул / SKU</Text>
            <TextInput
              style={styles.input}
              value={sku}
              onChangeText={setSku}
              placeholder="Необязательно"
              placeholderTextColor="#9CA3AF"
            />
          </View>

          {/* Spacer for footer */}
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
                <Text style={styles.saveButtonText}>Сохранить изменения</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  keyboardView: { flex: 1 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: '#6B7280' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButton: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#1F2937', textAlign: 'center' },
  deleteButton: { padding: 4 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16 },
  photoSection: { marginBottom: 20 },
  photoList: { flexDirection: 'row', gap: 12 },
  photoItem: { width: 100, height: 100, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  photoImage: { width: '100%', height: '100%' },
  removePhotoButton: { position: 'absolute', top: 4, right: 4, backgroundColor: '#FFF', borderRadius: 12 },
  addPhotoButton: {
    width: 100, height: 100, borderRadius: 12, borderWidth: 2,
    borderColor: '#E5E7EB', borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#F9FAFB',
  },
  addPhotoText: { fontSize: 12, color: '#9CA3AF', marginTop: 4 },
  inputContainer: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: {
    backgroundColor: '#F9FAFB', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: '#1F2937', borderWidth: 1, borderColor: '#E5E7EB',
  },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  row: { flexDirection: 'row' },
  categoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFF',
  },
  categoryChipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  categoryChipText: { fontSize: 13, color: '#6B7280' },
  categoryChipTextActive: { color: '#FFF', fontWeight: '600' },
  statusOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusChip: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', gap: 6,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusChipText: { fontSize: 13, color: '#6B7280' },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  saveButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#4F46E5', paddingVertical: 16, borderRadius: 12, gap: 8,
  },
  saveButtonDisabled: { opacity: 0.7 },
  saveButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
