import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { promotionsAPI, storesAPI, productsAPI } from '../../src/utils/api';
import { Product } from '../../src/types';

interface PromotionItem {
  promotion: {
    promotion_id: string;
    store_id: string;
    product_id: string;
    promotion_type: string;
    description?: string;
    start_date: string;
    end_date: string;
  };
  product: Product;
}

const PROMO_TYPES = [
  { value: 'discount', label: 'Скидка', icon: 'pricetag', color: '#EF4444' },
  { value: 'gift', label: 'Подарок', icon: 'gift', color: '#8B5CF6' },
  { value: 'day_deal', label: 'Товар дня', icon: 'flame', color: '#F59E0B' },
  { value: 'happy_hours', label: 'Счастливые часы', icon: 'time', color: '#10B981' },
];

export default function PromotionsScreen() {
  const router = useRouter();
  const [promotions, setPromotions] = useState<PromotionItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [selectedProductId, setSelectedProductId] = useState('');
  const [promoType, setPromoType] = useState('discount');
  const [promoDescription, setPromoDescription] = useState('');
  const [durationDays, setDurationDays] = useState('7');
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [promosRes, storeRes] = await Promise.all([
        promotionsAPI.getActive(),
        storesAPI.getMy(),
      ]);

      // Filter promotions for our store
      const myStoreId = storeRes.data.store_id;
      const myPromos = promosRes.data.filter(
        (p: PromotionItem) => p.promotion.store_id === myStoreId
      );
      setPromotions(myPromos);

      // Load products for create modal
      const prodsRes = await storesAPI.getProducts(myStoreId, { limit: 100 });
      setProducts(prodsRes.data);
    } catch (error) {
      console.error('Error loading promotions:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleDelete = (promoId: string) => {
    Alert.alert('Удалить акцию?', 'Акция будет снята с товара', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await promotionsAPI.delete(promoId);
            setPromotions((prev) =>
              prev.filter((p) => p.promotion.promotion_id !== promoId)
            );
          } catch (error) {
            Alert.alert('Ошибка', 'Не удалось удалить акцию');
          }
        },
      },
    ]);
  };

  const handleCreate = async () => {
    if (!selectedProductId) {
      Alert.alert('Ошибка', 'Выберите товар');
      return;
    }

    setCreating(true);
    try {
      const now = new Date();
      const end = new Date();
      end.setDate(end.getDate() + parseInt(durationDays || '7'));

      await promotionsAPI.create({
        product_id: selectedProductId,
        promotion_type: promoType,
        description: promoDescription.trim() || undefined,
        start_date: now.toISOString(),
        end_date: end.toISOString(),
      });

      Alert.alert('Акция создана!', 'Акция успешно добавлена');
      setShowCreateModal(false);
      resetForm();
      loadData();
    } catch (error: any) {
      Alert.alert('Ошибка', error.response?.data?.detail || 'Не удалось создать акцию');
    } finally {
      setCreating(false);
    }
  };

  const resetForm = () => {
    setSelectedProductId('');
    setPromoType('discount');
    setPromoDescription('');
    setDurationDays('7');
  };

  const getPromoType = (type: string) => {
    return PROMO_TYPES.find((t) => t.value === type) || PROMO_TYPES[0];
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
    });
  };

  const renderPromotion = ({ item }: { item: PromotionItem }) => {
    const type = getPromoType(item.promotion.promotion_type);
    const isExpired = new Date(item.promotion.end_date) < new Date();

    return (
      <View style={[styles.promoCard, isExpired && styles.promoCardExpired]}>
        <View style={styles.promoHeader}>
          <View style={[styles.promoTypeBadge, { backgroundColor: type.color + '20' }]}>
            <Ionicons name={type.icon as any} size={16} color={type.color} />
            <Text style={[styles.promoTypeText, { color: type.color }]}>{type.label}</Text>
          </View>
          {isExpired && (
            <View style={styles.expiredBadge}>
              <Text style={styles.expiredText}>Завершена</Text>
            </View>
          )}
        </View>

        <Text style={styles.promoProductName} numberOfLines={2}>
          {item.product.name}
        </Text>

        <Text style={styles.promoPrice}>
          {item.product.price.toLocaleString('ru-RU')} ₽
          {item.product.old_price && (
            <Text style={styles.promoOldPrice}>
              {' '}{item.product.old_price.toLocaleString('ru-RU')} ₽
            </Text>
          )}
        </Text>

        {item.promotion.description && (
          <Text style={styles.promoDescription}>{item.promotion.description}</Text>
        )}

        <View style={styles.promoDates}>
          <Ionicons name="calendar-outline" size={14} color="#6B7280" />
          <Text style={styles.promoDateText}>
            {formatDate(item.promotion.start_date)} — {formatDate(item.promotion.end_date)}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.deletePromoButton}
          onPress={() => handleDelete(item.promotion.promotion_id)}
        >
          <Ionicons name="trash-outline" size={18} color="#EF4444" />
          <Text style={styles.deletePromoText}>Удалить</Text>
        </TouchableOpacity>
      </View>
    );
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
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.title}>Акции</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowCreateModal(true)}
        >
          <Ionicons name="add" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={promotions}
        renderItem={renderPromotion}
        keyExtractor={(item) => item.promotion.promotion_id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#4F46E5']} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="pricetag-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Нет активных акций</Text>
            <Text style={styles.emptyText}>Создайте акцию, чтобы привлечь покупателей</Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => setShowCreateModal(true)}
            >
              <Text style={styles.emptyButtonText}>Создать акцию</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Create Promotion Modal */}
      <Modal visible={showCreateModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Новая акция</Text>
            <TouchableOpacity onPress={() => { setShowCreateModal(false); resetForm(); }}>
              <Ionicons name="close" size={24} color="#1F2937" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
            {/* Promotion Type */}
            <View style={styles.modalSection}>
              <Text style={styles.modalLabel}>Тип акции</Text>
              <View style={styles.promoTypesGrid}>
                {PROMO_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type.value}
                    style={[
                      styles.promoTypeOption,
                      promoType === type.value && {
                        backgroundColor: type.color + '15',
                        borderColor: type.color,
                      },
                    ]}
                    onPress={() => setPromoType(type.value)}
                  >
                    <Ionicons
                      name={type.icon as any}
                      size={24}
                      color={promoType === type.value ? type.color : '#9CA3AF'}
                    />
                    <Text
                      style={[
                        styles.promoTypeOptionText,
                        promoType === type.value && { color: type.color, fontWeight: '600' },
                      ]}
                    >
                      {type.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Product Selection */}
            <View style={styles.modalSection}>
              <Text style={styles.modalLabel}>Товар</Text>
              {products.length === 0 ? (
                <Text style={styles.noProductsText}>Сначала добавьте товары в магазин</Text>
              ) : (
                <ScrollView style={styles.productsList} nestedScrollEnabled>
                  {products.map((product) => (
                    <TouchableOpacity
                      key={product.product_id}
                      style={[
                        styles.productOption,
                        selectedProductId === product.product_id && styles.productOptionActive,
                      ]}
                      onPress={() => setSelectedProductId(product.product_id)}
                    >
                      <View style={styles.productOptionInfo}>
                        <Text style={styles.productOptionName} numberOfLines={1}>{product.name}</Text>
                        <Text style={styles.productOptionPrice}>{product.price.toLocaleString('ru-RU')} ₽</Text>
                      </View>
                      {selectedProductId === product.product_id && (
                        <Ionicons name="checkmark-circle" size={22} color="#4F46E5" />
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Description */}
            <View style={styles.modalSection}>
              <Text style={styles.modalLabel}>Описание акции</Text>
              <TextInput
                style={styles.modalInput}
                value={promoDescription}
                onChangeText={setPromoDescription}
                placeholder="Например: Скидка 20% на масло до конца месяца"
                placeholderTextColor="#9CA3AF"
                multiline
              />
            </View>

            {/* Duration */}
            <View style={styles.modalSection}>
              <Text style={styles.modalLabel}>Длительность (дней)</Text>
              <View style={styles.durationRow}>
                {['3', '7', '14', '30'].map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.durationChip, durationDays === d && styles.durationChipActive]}
                    onPress={() => setDurationDays(d)}
                  >
                    <Text style={[styles.durationText, durationDays === d && styles.durationTextActive]}>
                      {d} дн.
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.createButton, creating && styles.createButtonDisabled]}
              onPress={handleCreate}
              disabled={creating || !selectedProductId}
            >
              {creating ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="checkmark" size={20} color="#FFF" />
                  <Text style={styles.createButtonText}>Создать акцию</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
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
  title: { flex: 1, fontSize: 18, fontWeight: '600', color: '#1F2937', textAlign: 'center' },
  addButton: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#4F46E5', alignItems: 'center', justifyContent: 'center',
  },
  listContent: { padding: 16 },
  // Promotion Card
  promoCard: {
    backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  promoCardExpired: { opacity: 0.6 },
  promoHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  promoTypeBadge: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, gap: 6,
  },
  promoTypeText: { fontSize: 13, fontWeight: '600' },
  expiredBadge: { backgroundColor: '#FEE2E2', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  expiredText: { fontSize: 11, color: '#EF4444', fontWeight: '600' },
  promoProductName: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  promoPrice: { fontSize: 18, fontWeight: '700', color: '#4F46E5', marginTop: 4 },
  promoOldPrice: { fontSize: 14, color: '#9CA3AF', textDecorationLine: 'line-through', fontWeight: '400' },
  promoDescription: { fontSize: 13, color: '#6B7280', marginTop: 8 },
  promoDates: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6 },
  promoDateText: { fontSize: 12, color: '#6B7280' },
  deletePromoButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginTop: 12, paddingVertical: 10, borderRadius: 10,
    backgroundColor: '#FEF2F2', gap: 6,
  },
  deletePromoText: { fontSize: 14, color: '#EF4444', fontWeight: '600' },
  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 64 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#4B5563', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', marginTop: 4, textAlign: 'center', paddingHorizontal: 32 },
  emptyButton: {
    backgroundColor: '#4F46E5', paddingHorizontal: 24, paddingVertical: 12,
    borderRadius: 12, marginTop: 24,
  },
  emptyButtonText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  // Modal
  modalContainer: { flex: 1, backgroundColor: '#FFF' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  modalScroll: { flex: 1 },
  modalSection: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  modalLabel: { fontSize: 15, fontWeight: '600', color: '#1F2937', marginBottom: 12 },
  promoTypesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  promoTypeOption: {
    width: '47%', flexDirection: 'row', alignItems: 'center',
    padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#E5E7EB', gap: 10,
  },
  promoTypeOptionText: { fontSize: 14, color: '#6B7280' },
  productsList: { maxHeight: 240 },
  productOption: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10,
    borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 8,
  },
  productOptionActive: { backgroundColor: '#EEF2FF', borderColor: '#4F46E5' },
  productOptionInfo: { flex: 1 },
  productOptionName: { fontSize: 14, fontWeight: '500', color: '#1F2937' },
  productOptionPrice: { fontSize: 13, color: '#4F46E5', fontWeight: '600', marginTop: 2 },
  noProductsText: { fontSize: 14, color: '#9CA3AF', fontStyle: 'italic' },
  modalInput: {
    backgroundColor: '#F9FAFB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#1F2937', borderWidth: 1, borderColor: '#E5E7EB',
    minHeight: 80, textAlignVertical: 'top',
  },
  durationRow: { flexDirection: 'row', gap: 10 },
  durationChip: {
    flex: 1, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E5E7EB', alignItems: 'center',
  },
  durationChipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  durationText: { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  durationTextActive: { color: '#FFF' },
  modalFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  createButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#4F46E5', paddingVertical: 16, borderRadius: 12, gap: 8,
  },
  createButtonDisabled: { opacity: 0.5 },
  createButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
