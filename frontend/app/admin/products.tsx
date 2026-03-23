import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator,
  Alert, RefreshControl, Image, Modal, ScrollView, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminAPI, categoriesAPI } from '../../src/utils/api';
import { Category } from '../../src/types';

interface AdminProduct {
  product_id: string;
  store_id: string;
  store_name: string;
  store_city: string;
  name: string;
  description?: string;
  category_id: string;
  price: number;
  old_price?: number;
  brand?: string;
  manufacturer?: string;
  photos: string[];
  status: string;
  moderation_status: string;
  rejection_reason?: string;
  reports_count: number;
  views_count: number;
  created_at: string;
}

interface ProductDetail {
  product: any;
  store: any;
  category_name: string;
  reports: any[];
}

const MOD_STATUS: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  published: { label: 'Опубликован', color: '#10B981', bg: '#D1FAE5', icon: 'checkmark-circle' },
  on_moderation: { label: 'На модерации', color: '#F59E0B', bg: '#FEF3C7', icon: 'time' },
  rejected: { label: 'Отклонён', color: '#EF4444', bg: '#FEE2E2', icon: 'close-circle' },
};

export default function AdminProductsScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [modFilter, setModFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<string>('');
  const [reportsFilter, setReportsFilter] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);

  // Detail modal
  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Unpublish modal
  const [showUnpubModal, setShowUnpubModal] = useState(false);
  const [unpubReason, setUnpubReason] = useState('');

  // Notify modal
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState('');

  // Delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');

  const loadData = useCallback(async () => {
    try {
      const params: any = {};
      if (modFilter !== 'all') params.moderation_status = modFilter;
      if (catFilter) params.category_id = catFilter;
      if (reportsFilter) params.has_reports = true;
      params.sort_by = reportsFilter ? 'reports_count' : 'created_at';

      const [prodsRes, catsRes] = await Promise.all([
        adminAPI.getProducts(params),
        categoriesAPI.getAll(),
      ]);
      setProducts(prodsRes.data);
      setCategories(catsRes.data);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [modFilter, catFilter, reportsFilter]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const openDetail = async (productId: string) => {
    setDetailLoading(true);
    try {
      const res = await adminAPI.getProductDetail(productId);
      setDetail(res.data);
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось загрузить товар');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => { setDetail(null); };

  const handleUnpublish = async () => {
    if (!detail?.product?.product_id || !unpubReason.trim()) {
      Alert.alert('Ошибка', 'Укажите причину');
      return;
    }
    setActionLoading(true);
    try {
      await adminAPI.unpublishProduct(detail.product.product_id, unpubReason.trim());
      Alert.alert('Снято', 'Товар снят с публикации, магазин уведомлён');
      setShowUnpubModal(false);
      setUnpubReason('');
      closeDetail();
      loadData();
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось снять');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!detail?.product?.product_id) return;
    setActionLoading(true);
    try {
      await adminAPI.publishProduct(detail.product.product_id);
      Alert.alert('Опубликовано', 'Товар восстановлен');
      closeDetail();
      loadData();
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось опубликовать');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!detail?.product?.product_id) return;
    setActionLoading(true);
    try {
      await adminAPI.deleteProduct(detail.product.product_id, deleteReason.trim() || undefined);
      Alert.alert('Удалено', 'Товар удалён');
      setShowDeleteModal(false);
      setDeleteReason('');
      closeDetail();
      loadData();
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось удалить');
    } finally {
      setActionLoading(false);
    }
  };

  const handleNotify = async () => {
    if (!detail?.product?.product_id || !notifyMessage.trim()) {
      Alert.alert('Ошибка', 'Введите текст уведомления');
      return;
    }
    setActionLoading(true);
    try {
      await adminAPI.notifyStoreAboutProduct(detail.product.product_id, notifyMessage.trim());
      Alert.alert('Отправлено', 'Уведомление отправлено магазину');
      setShowNotifyModal(false);
      setNotifyMessage('');
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось отправить');
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (d: string) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  };

  const activeFilters = [modFilter !== 'all', !!catFilter, reportsFilter].filter(Boolean).length;

  const renderProduct = ({ item }: { item: AdminProduct }) => {
    const mod = MOD_STATUS[item.moderation_status] || MOD_STATUS.published;
    return (
      <TouchableOpacity style={s.card} onPress={() => openDetail(item.product_id)} activeOpacity={0.7}>
        <View style={s.cardImage}>
          {item.photos?.[0] ? (
            <Image source={{ uri: item.photos[0] }} style={s.img} />
          ) : (
            <View style={s.imgPlaceholder}><Ionicons name="image-outline" size={20} color="#D1D5DB" /></View>
          )}
        </View>
        <View style={s.cardInfo}>
          <Text style={s.cardName} numberOfLines={1}>{item.name}</Text>
          <Text style={s.cardStore} numberOfLines={1}>
            {item.store_name}{item.store_city ? ` · ${item.store_city}` : ''}
          </Text>
          <View style={s.cardRow}>
            <Text style={s.cardPrice}>{item.price.toLocaleString('ru-RU')} ₽</Text>
            <View style={[s.modBadge, { backgroundColor: mod.bg }]}>
              <Ionicons name={mod.icon as any} size={11} color={mod.color} />
              <Text style={[s.modText, { color: mod.color }]}>{mod.label}</Text>
            </View>
          </View>
          <View style={s.cardBottom}>
            <Text style={s.cardDate}>{formatDate(item.created_at)}</Text>
            {item.reports_count > 0 && (
              <View style={s.reportsBadge}>
                <Ionicons name="warning" size={12} color="#EF4444" />
                <Text style={s.reportsText}>{item.reports_count}</Text>
              </View>
            )}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#D1D5DB" style={{ alignSelf: 'center' }} />
      </TouchableOpacity>
    );
  };

  // ===== DETAIL MODAL =====
  const p = detail?.product;
  const st = detail?.store;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Модерация товаров</Text>
        <TouchableOpacity style={s.filterBtn} onPress={() => setShowFilterSheet(true)}>
          <Ionicons name="filter" size={20} color={activeFilters > 0 ? '#4F46E5' : '#6B7280'} />
          {activeFilters > 0 && <View style={s.filterDot} />}
        </TouchableOpacity>
      </View>

      {/* Quick status filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.quickFilter} contentContainerStyle={s.quickFilterContent}>
        {[
          { key: 'all', label: 'Все' },
          { key: 'published', label: 'Опубликованы' },
          { key: 'on_moderation', label: 'На модерации' },
          { key: 'rejected', label: 'Отклонены' },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[s.qfTab, modFilter === f.key && s.qfTabActive]}
            onPress={() => setModFilter(f.key)}
          >
            <Text style={[s.qfText, modFilter === f.key && s.qfTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={s.center}><ActivityIndicator size="large" color="#4F46E5" /></View>
      ) : (
        <FlatList
          data={products}
          renderItem={renderProduct}
          keyExtractor={(item) => item.product_id}
          contentContainerStyle={s.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} colors={['#4F46E5']} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="cube-outline" size={64} color="#D1D5DB" />
              <Text style={s.emptyTitle}>Нет товаров</Text>
            </View>
          }
        />
      )}

      {/* ===== FILTER SHEET ===== */}
      <Modal visible={showFilterSheet} transparent animationType="slide">
        <View style={s.sheetOverlay}>
          <View style={s.sheet}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Фильтры</Text>
              <TouchableOpacity onPress={() => setShowFilterSheet(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={s.sheetLabel}>Категория</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipsRow}>
                <TouchableOpacity style={[s.chip, !catFilter && s.chipActive]} onPress={() => setCatFilter('')}>
                  <Text style={[s.chipText, !catFilter && s.chipTextActive]}>Все</Text>
                </TouchableOpacity>
                {categories.map((c) => (
                  <TouchableOpacity key={c.category_id} style={[s.chip, catFilter === c.category_id && s.chipActive]} onPress={() => setCatFilter(c.category_id)}>
                    <Text style={[s.chipText, catFilter === c.category_id && s.chipTextActive]}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={s.toggleRow} onPress={() => setReportsFilter(!reportsFilter)}>
                <Ionicons name={reportsFilter ? 'checkbox' : 'square-outline'} size={22} color={reportsFilter ? '#EF4444' : '#9CA3AF'} />
                <Text style={s.toggleLabel}>Только с жалобами</Text>
              </TouchableOpacity>
            </ScrollView>
            <TouchableOpacity style={s.applyBtn} onPress={() => setShowFilterSheet(false)}>
              <Text style={s.applyText}>Применить</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ===== PRODUCT DETAIL MODAL ===== */}
      <Modal visible={!!detail || detailLoading} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={s.modalContainer}>
          <View style={s.modalHeader}>
            <TouchableOpacity onPress={closeDetail}><Ionicons name="close" size={24} color="#1F2937" /></TouchableOpacity>
            <Text style={s.modalTitle}>Карточка товара</Text>
            <View style={{ width: 24 }} />
          </View>

          {detailLoading ? (
            <View style={s.center}><ActivityIndicator size="large" color="#4F46E5" /></View>
          ) : p ? (
            <ScrollView style={s.modalScroll} keyboardShouldPersistTaps="handled">
              {/* Photos */}
              {p.photos?.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.photoRow}>
                  {p.photos.map((ph: string, i: number) => (
                    <Image key={i} source={{ uri: ph }} style={s.detailPhoto} />
                  ))}
                </ScrollView>
              )}

              {/* Main info */}
              <View style={s.dSection}>
                <View style={s.dRow}>
                  <View style={[s.modBadge, { backgroundColor: (MOD_STATUS[p.moderation_status] || MOD_STATUS.published).bg }]}>
                    <Ionicons name={(MOD_STATUS[p.moderation_status] || MOD_STATUS.published).icon as any} size={13} color={(MOD_STATUS[p.moderation_status] || MOD_STATUS.published).color} />
                    <Text style={[s.modText, { color: (MOD_STATUS[p.moderation_status] || MOD_STATUS.published).color }]}>{(MOD_STATUS[p.moderation_status] || MOD_STATUS.published).label}</Text>
                  </View>
                  {p.reports_count > 0 && (
                    <View style={s.reportsBadge}>
                      <Ionicons name="warning" size={14} color="#EF4444" />
                      <Text style={s.reportsText}>{p.reports_count} жалоб</Text>
                    </View>
                  )}
                </View>
                <Text style={s.dName}>{p.name}</Text>
                <View style={s.dPriceRow}>
                  <Text style={s.dPrice}>{p.price?.toLocaleString('ru-RU')} ₽</Text>
                  {p.old_price ? <Text style={s.dOldPrice}>{p.old_price?.toLocaleString('ru-RU')} ₽</Text> : null}
                </View>
                {p.description ? <Text style={s.dDesc}>{p.description}</Text> : null}
              </View>

              {/* Product details */}
              <View style={s.dSection}>
                <Text style={s.dSectionTitle}>Детали</Text>
                {p.brand ? <View style={s.dInfoRow}><Text style={s.dLabel}>Бренд:</Text><Text style={s.dValue}>{p.brand}</Text></View> : null}
                {p.manufacturer ? <View style={s.dInfoRow}><Text style={s.dLabel}>Производитель:</Text><Text style={s.dValue}>{p.manufacturer}</Text></View> : null}
                <View style={s.dInfoRow}><Text style={s.dLabel}>Категория:</Text><Text style={s.dValue}>{detail?.category_name}</Text></View>
                {p.sku ? <View style={s.dInfoRow}><Text style={s.dLabel}>Артикул:</Text><Text style={s.dValue}>{p.sku}</Text></View> : null}
                <View style={s.dInfoRow}><Text style={s.dLabel}>Статус:</Text><Text style={s.dValue}>{p.status}</Text></View>
                <View style={s.dInfoRow}><Text style={s.dLabel}>Просмотров:</Text><Text style={s.dValue}>{p.views_count}</Text></View>
                <View style={s.dInfoRow}><Text style={s.dLabel}>Добавлен:</Text><Text style={s.dValue}>{formatDate(p.created_at)}</Text></View>
              </View>

              {/* Rejection reason */}
              {p.rejection_reason ? (
                <View style={s.rejBanner}>
                  <Ionicons name="alert-circle" size={18} color="#EF4444" />
                  <View style={{ flex: 1 }}>
                    <Text style={s.rejLabel}>Причина блокировки:</Text>
                    <Text style={s.rejText}>{p.rejection_reason}</Text>
                  </View>
                </View>
              ) : null}

              {/* Store info */}
              {st && (
                <TouchableOpacity style={s.dSection} onPress={() => { closeDetail(); router.push(`/store/${st.store_id}`); }}>
                  <Text style={s.dSectionTitle}>Магазин</Text>
                  <View style={s.storeBlock}>
                    <View style={s.storeAv}>
                      <Ionicons name="storefront" size={22} color="#C4B5FD" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.storeN}>{st.name}</Text>
                      <Text style={s.storeA}>{st.address?.street}, {st.address?.city}</Text>
                      <Text style={s.storeP}>{st.phone}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
                  </View>
                </TouchableOpacity>
              )}

              {/* Reports */}
              {detail?.reports?.length ? (
                <View style={s.dSection}>
                  <Text style={s.dSectionTitle}>Жалобы ({detail.reports.length})</Text>
                  {detail.reports.map((r: any, i: number) => (
                    <View key={i} style={s.reportItem}>
                      <View style={s.reportTop}>
                        <Text style={s.reportUser}>{r.user_name || 'Аноним'}</Text>
                        <Text style={s.reportDate}>{formatDate(r.created_at)}</Text>
                      </View>
                      <Text style={s.reportReason}>{r.reason || 'Без описания'}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={{ height: 24 }} />
            </ScrollView>
          ) : null}

          {/* Action footer */}
          {p && (
            <View style={s.modalFooter}>
              <TouchableOpacity style={s.fBtnNotify} onPress={() => setShowNotifyModal(true)}>
                <Ionicons name="mail-outline" size={18} color="#4F46E5" />
              </TouchableOpacity>
              {p.moderation_status === 'rejected' ? (
                <TouchableOpacity style={s.fBtnPublish} onPress={handlePublish} disabled={actionLoading}>
                  <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                  <Text style={s.fBtnText}>Восстановить</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={s.fBtnUnpub} onPress={() => setShowUnpubModal(true)} disabled={actionLoading}>
                  <Ionicons name="eye-off" size={18} color="#F59E0B" />
                  <Text style={s.fBtnUnpubText}>Снять</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={s.fBtnDelete} onPress={() => setShowDeleteModal(true)} disabled={actionLoading}>
                <Ionicons name="trash" size={18} color="#EF4444" />
              </TouchableOpacity>
            </View>
          )}
        </SafeAreaView>

        {/* Unpublish reason */}
        <Modal visible={showUnpubModal} transparent animationType="fade">
          <View style={s.overlay}>
            <View style={s.dialog}>
              <Text style={s.dialogTitle}>Причина снятия</Text>
              <TextInput style={s.dialogInput} value={unpubReason} onChangeText={setUnpubReason} placeholder="Опишите причину..." placeholderTextColor="#9CA3AF" multiline autoFocus />
              <View style={s.dialogActions}>
                <TouchableOpacity style={s.dialogCancel} onPress={() => { setShowUnpubModal(false); setUnpubReason(''); }}>
                  <Text style={s.dialogCancelText}>Отмена</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.dialogConfirm, { backgroundColor: '#F59E0B' }]} onPress={handleUnpublish} disabled={actionLoading || !unpubReason.trim()}>
                  {actionLoading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={s.dialogConfirmText}>Снять</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Delete reason */}
        <Modal visible={showDeleteModal} transparent animationType="fade">
          <View style={s.overlay}>
            <View style={s.dialog}>
              <Text style={s.dialogTitle}>Удалить товар</Text>
              <TextInput style={s.dialogInput} value={deleteReason} onChangeText={setDeleteReason} placeholder="Причина удаления (необязательно)" placeholderTextColor="#9CA3AF" multiline />
              <View style={s.dialogActions}>
                <TouchableOpacity style={s.dialogCancel} onPress={() => { setShowDeleteModal(false); setDeleteReason(''); }}>
                  <Text style={s.dialogCancelText}>Отмена</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.dialogConfirm, { backgroundColor: '#EF4444' }]} onPress={handleDelete} disabled={actionLoading}>
                  {actionLoading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={s.dialogConfirmText}>Удалить</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Notify store */}
        <Modal visible={showNotifyModal} transparent animationType="fade">
          <View style={s.overlay}>
            <View style={s.dialog}>
              <Text style={s.dialogTitle}>Уведомление магазину</Text>
              <TextInput style={s.dialogInput} value={notifyMessage} onChangeText={setNotifyMessage} placeholder="Текст уведомления о товаре..." placeholderTextColor="#9CA3AF" multiline autoFocus />
              <View style={s.dialogActions}>
                <TouchableOpacity style={s.dialogCancel} onPress={() => { setShowNotifyModal(false); setNotifyMessage(''); }}>
                  <Text style={s.dialogCancelText}>Отмена</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.dialogConfirm} onPress={handleNotify} disabled={actionLoading || !notifyMessage.trim()}>
                  {actionLoading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={s.dialogConfirmText}>Отправить</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#1F2937', textAlign: 'center' },
  filterBtn: { padding: 4, position: 'relative' },
  filterDot: { position: 'absolute', top: 2, right: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444' },
  quickFilter: { maxHeight: 50, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  quickFilterContent: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  qfTab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, backgroundColor: '#F3F4F6' },
  qfTabActive: { backgroundColor: '#4F46E5' },
  qfText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  qfTextActive: { color: '#FFF' },
  listContent: { padding: 16 },

  // Card
  card: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 14, padding: 12, marginBottom: 8, gap: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  cardImage: { width: 64, height: 64, borderRadius: 10, overflow: 'hidden', backgroundColor: '#F3F4F6' },
  img: { width: '100%', height: '100%' },
  imgPlaceholder: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  cardStore: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  cardPrice: { fontSize: 15, fontWeight: '700', color: '#1F2937' },
  modBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, gap: 4 },
  modText: { fontSize: 11, fontWeight: '600' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  cardDate: { fontSize: 11, color: '#9CA3AF' },
  reportsBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FEF2F2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  reportsText: { fontSize: 11, fontWeight: '600', color: '#EF4444' },
  empty: { alignItems: 'center', paddingVertical: 64 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#4B5563', marginTop: 16 },

  // Filter sheet
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '70%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  sheetLabel: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 10 },
  chipsRow: { gap: 8, paddingBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB' },
  chipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  chipText: { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  chipTextActive: { color: '#FFF' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  toggleLabel: { fontSize: 15, color: '#1F2937' },
  applyBtn: { backgroundColor: '#4F46E5', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 16 },
  applyText: { color: '#FFF', fontSize: 15, fontWeight: '600' },

  // Modal
  modalContainer: { flex: 1, backgroundColor: '#FFF' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#1F2937' },
  modalScroll: { flex: 1 },
  photoRow: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  detailPhoto: { width: 200, height: 200, borderRadius: 12, backgroundColor: '#F3F4F6' },

  // Detail sections
  dSection: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  dSectionTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937', marginBottom: 10 },
  dRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  dName: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  dPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 },
  dPrice: { fontSize: 22, fontWeight: '800', color: '#1F2937' },
  dOldPrice: { fontSize: 15, color: '#9CA3AF', textDecorationLine: 'line-through' },
  dDesc: { fontSize: 14, color: '#6B7280', lineHeight: 20, marginTop: 10 },
  dInfoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  dLabel: { fontSize: 13, color: '#6B7280' },
  dValue: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  rejBanner: { flexDirection: 'row', gap: 10, margin: 16, padding: 14, backgroundColor: '#FEF2F2', borderRadius: 12, borderWidth: 1, borderColor: '#FECACA' },
  rejLabel: { fontSize: 12, fontWeight: '600', color: '#EF4444' },
  rejText: { fontSize: 14, color: '#7F1D1D', marginTop: 2 },

  // Store
  storeBlock: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  storeAv: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  storeN: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  storeA: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  storeP: { fontSize: 12, color: '#4F46E5', marginTop: 2 },

  // Reports
  reportItem: { backgroundColor: '#FEF2F2', borderRadius: 10, padding: 12, marginBottom: 8 },
  reportTop: { flexDirection: 'row', justifyContent: 'space-between' },
  reportUser: { fontSize: 13, fontWeight: '600', color: '#374151' },
  reportDate: { fontSize: 11, color: '#9CA3AF' },
  reportReason: { fontSize: 13, color: '#6B7280', marginTop: 4 },

  // Footer
  modalFooter: { flexDirection: 'row', padding: 16, gap: 8, borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  fBtnNotify: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  fBtnUnpub: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 12, backgroundColor: '#FEF3C7' },
  fBtnUnpubText: { fontSize: 14, fontWeight: '600', color: '#D97706' },
  fBtnPublish: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981' },
  fBtnText: { fontSize: 14, fontWeight: '600', color: '#FFF' },
  fBtnDelete: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },

  // Dialogs
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: '#FFF', borderRadius: 20, padding: 24 },
  dialogTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginBottom: 16 },
  dialogInput: { backgroundColor: '#F9FAFB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#1F2937', borderWidth: 1, borderColor: '#E5E7EB', minHeight: 80, textAlignVertical: 'top' },
  dialogActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  dialogCancel: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center' },
  dialogCancelText: { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  dialogConfirm: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#4F46E5', alignItems: 'center' },
  dialogConfirmText: { fontSize: 14, fontWeight: '600', color: '#FFF' },
});
