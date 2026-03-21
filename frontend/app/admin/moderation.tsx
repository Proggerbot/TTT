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
  Image,
  Modal,
  ScrollView,
  TextInput,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminAPI } from '../../src/utils/api';
import { Store } from '../../src/types';

interface StoreDetail {
  store: any;
  owner: any;
  products_count: number;
  history: any[];
  moderator_name: string | null;
}

const STATUS_MAP: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  pending: { label: 'Ожидает', color: '#F59E0B', bg: '#FEF3C7', icon: 'time' },
  verified: { label: 'Одобрен', color: '#10B981', bg: '#D1FAE5', icon: 'checkmark-circle' },
  rejected: { label: 'Отклонён', color: '#EF4444', bg: '#FEE2E2', icon: 'close-circle' },
  blocked: { label: 'Заблокирован', color: '#7C3AED', bg: '#EDE9FE', icon: 'ban' },
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Наличные',
  card: 'Карта',
  transfer: 'Перевод',
};

const DAYS_LABELS: Record<string, string> = {
  monday: 'Пн', tuesday: 'Вт', wednesday: 'Ср', thursday: 'Чт',
  friday: 'Пт', saturday: 'Сб', sunday: 'Вс',
};

export default function ModerationScreen() {
  const router = useRouter();
  const [stores, setStores] = useState<Store[]>([]);
  const [filter, setFilter] = useState<'pending' | 'all' | 'rejected' | 'blocked'>('pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Detail modal
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [detail, setDetail] = useState<StoreDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Reject modal
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Comment
  const [commentText, setCommentText] = useState('');
  const [commentSaving, setCommentSaving] = useState(false);

  const loadStores = useCallback(async () => {
    try {
      const status = filter === 'all' ? undefined : filter;
      const res = await adminAPI.getStores({ status });
      setStores(res.data);
    } catch (error) {
      console.error('Error loading stores:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    loadStores();
  }, [loadStores]);

  const openDetail = async (storeId: string) => {
    setSelectedStoreId(storeId);
    setDetailLoading(true);
    try {
      const res = await adminAPI.getStoreDetail(storeId);
      setDetail(res.data);
      setCommentText(res.data.store?.moderator_comment || '');
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось загрузить данные магазина');
      setSelectedStoreId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelectedStoreId(null);
    setDetail(null);
    setCommentText('');
  };

  const handleVerify = async () => {
    if (!selectedStoreId) return;
    setActionLoading(true);
    try {
      await adminAPI.verifyStore(selectedStoreId, commentText || undefined);
      Alert.alert('Одобрено!', 'Магазин верифицирован');
      closeDetail();
      loadStores();
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось одобрить');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedStoreId || !rejectReason.trim()) {
      Alert.alert('Ошибка', 'Укажите причину отклонения');
      return;
    }
    setActionLoading(true);
    try {
      await adminAPI.rejectStore(selectedStoreId, rejectReason.trim());
      Alert.alert('Отклонено', 'Магазин отклонён');
      setShowRejectModal(false);
      setRejectReason('');
      closeDetail();
      loadStores();
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось отклонить');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBlock = async () => {
    if (!selectedStoreId) return;
    Alert.alert('Заблокировать?', 'Магазин будет скрыт от покупателей', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Заблокировать',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          try {
            await adminAPI.blockStore(selectedStoreId, commentText || undefined);
            Alert.alert('Заблокировано', 'Магазин заблокирован');
            closeDetail();
            loadStores();
          } catch (error) {
            Alert.alert('Ошибка', 'Не удалось заблокировать');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const handleSaveComment = async () => {
    if (!selectedStoreId) return;
    setCommentSaving(true);
    try {
      await adminAPI.addComment(selectedStoreId, commentText.trim());
      Alert.alert('Сохранено', 'Комментарий добавлен');
    } catch (error) {
      Alert.alert('Ошибка', 'Не удалось сохранить');
    } finally {
      setCommentSaving(false);
    }
  };

  const openYandexMaps = (address: any) => {
    const query = encodeURIComponent(`${address.street}, ${address.city}`);
    Linking.openURL(`https://yandex.ru/maps/?text=${query}`);
  };

  const open2GIS = (address: any) => {
    const query = encodeURIComponent(`${address.street}, ${address.city}`);
    Linking.openURL(`https://2gis.ru/search/${query}`);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  const formatDateShort = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'short',
    });
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'verified': return 'Одобрен';
      case 'rejected': return 'Отклонён';
      case 'blocked': return 'Заблокирован';
      case 'comment': return 'Комментарий';
      default: return action;
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'verified': return '#10B981';
      case 'rejected': return '#EF4444';
      case 'blocked': return '#7C3AED';
      default: return '#6B7280';
    }
  };

  const filters = [
    { key: 'pending' as const, label: 'Ожидают', count: stores.length },
    { key: 'all' as const, label: 'Все' },
    { key: 'rejected' as const, label: 'Отклонены' },
    { key: 'blocked' as const, label: 'Заблокированы' },
  ];

  const renderStore = ({ item }: { item: Store }) => {
    const status = STATUS_MAP[item.status] || STATUS_MAP.pending;
    return (
      <TouchableOpacity style={styles.storeCard} onPress={() => openDetail(item.store_id)} activeOpacity={0.7}>
        <View style={styles.cardTop}>
          <View style={styles.storeAvatar}>
            {item.photos?.[0] ? (
              <Image source={{ uri: item.photos[0] }} style={styles.avatarImg} />
            ) : (
              <Ionicons name="storefront" size={24} color="#C4B5FD" />
            )}
          </View>
          <View style={styles.storeMainInfo}>
            <Text style={styles.storeName} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.storeAddress} numberOfLines={1}>
              {item.address.street}, {item.address.city}
            </Text>
            <Text style={styles.storePhone}>{item.phone}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
            <Ionicons name={status.icon as any} size={12} color={status.color} />
            <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>
        <View style={styles.cardBottom}>
          <Text style={styles.dateText}>Регистрация: {formatDateShort(item.created_at)}</Text>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </View>
      </TouchableOpacity>
    );
  };

  // ===== DETAIL MODAL =====
  const renderDetailModal = () => {
    const store = detail?.store;
    const owner = detail?.owner;
    const history = detail?.history || [];
    const status = store ? (STATUS_MAP[store.status] || STATUS_MAP.pending) : STATUS_MAP.pending;

    return (
      <Modal visible={!!selectedStoreId} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeDetail}>
              <Ionicons name="close" size={24} color="#1F2937" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Карточка модерации</Text>
            {store && (
              <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                <Ionicons name={status.icon as any} size={12} color={status.color} />
                <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
              </View>
            )}
          </View>

          {detailLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#4F46E5" />
            </View>
          ) : store ? (
            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
              {/* Store name & basic info */}
              <View style={styles.detailSection}>
                <Text style={styles.detailStoreName}>{store.name}</Text>
                {store.description && (
                  <Text style={styles.detailDescription}>{store.description}</Text>
                )}
              </View>

              {/* Rejection reason */}
              {store.rejection_reason && (
                <View style={styles.rejectionBanner}>
                  <Ionicons name="alert-circle" size={18} color="#EF4444" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rejectionLabel}>Причина отклонения:</Text>
                    <Text style={styles.rejectionText}>{store.rejection_reason}</Text>
                  </View>
                </View>
              )}

              {/* Address section */}
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Адрес</Text>
                <View style={styles.infoRow}>
                  <Ionicons name="location-outline" size={18} color="#6B7280" />
                  <Text style={styles.infoText}>{store.address.street}, {store.address.city}</Text>
                </View>
                {store.address.district && (
                  <View style={styles.infoRow}>
                    <Ionicons name="business-outline" size={18} color="#6B7280" />
                    <Text style={styles.infoText}>Район: {store.address.district}</Text>
                  </View>
                )}
                {store.address.lat && store.address.lng && (
                  <Text style={styles.coordsText}>
                    {store.address.lat.toFixed(4)}, {store.address.lng.toFixed(4)}
                  </Text>
                )}
                {/* Map Links */}
                <View style={styles.mapLinks}>
                  <TouchableOpacity style={styles.mapBtn} onPress={() => openYandexMaps(store.address)}>
                    <Ionicons name="map" size={16} color="#FFF" />
                    <Text style={styles.mapBtnText}>Яндекс.Карты</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.mapBtn, styles.mapBtn2GIS]} onPress={() => open2GIS(store.address)}>
                    <Ionicons name="navigate" size={16} color="#FFF" />
                    <Text style={styles.mapBtnText}>2ГИС</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Contact */}
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Контакты</Text>
                <View style={styles.infoRow}>
                  <Ionicons name="call-outline" size={18} color="#6B7280" />
                  <Text style={styles.infoText}>{store.phone}</Text>
                </View>
                {store.email && (
                  <View style={styles.infoRow}>
                    <Ionicons name="mail-outline" size={18} color="#6B7280" />
                    <Text style={styles.infoText}>{store.email}</Text>
                  </View>
                )}
                {store.website && (
                  <View style={styles.infoRow}>
                    <Ionicons name="globe-outline" size={18} color="#6B7280" />
                    <Text style={[styles.infoText, { color: '#4F46E5' }]}
                      onPress={() => Linking.openURL(store.website)}>
                      {store.website}
                    </Text>
                  </View>
                )}
              </View>

              {/* Working Hours */}
              {store.working_hours && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>Время работы</Text>
                  {Object.entries(DAYS_LABELS).map(([key, label]) => {
                    const value = store.working_hours?.[key];
                    return (
                      <View key={key} style={styles.hourRow}>
                        <Text style={styles.dayLabel}>{label}</Text>
                        <Text style={[styles.hourValue, !value && styles.hourClosed]}>
                          {value || 'Выходной'}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Payment & Delivery */}
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Оплата и доставка</Text>
                <View style={styles.tagsWrap}>
                  {store.payment_methods?.map((pm: string) => (
                    <View key={pm} style={styles.tag}>
                      <Ionicons
                        name={pm === 'cash' ? 'cash-outline' : pm === 'card' ? 'card-outline' : 'swap-horizontal-outline'}
                        size={14} color="#4F46E5"
                      />
                      <Text style={styles.tagText}>{PAYMENT_LABELS[pm] || pm}</Text>
                    </View>
                  ))}
                  {store.has_delivery && (
                    <View style={[styles.tag, styles.tagDelivery]}>
                      <Ionicons name="bicycle-outline" size={14} color="#059669" />
                      <Text style={[styles.tagText, { color: '#059669' }]}>
                        Доставка{store.delivery_radius ? ` ${store.delivery_radius} км` : ''}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Documents / INN / OGRN */}
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Документы</Text>
                {store.inn ? (
                  <View style={styles.docRow}>
                    <Text style={styles.docLabel}>ИНН:</Text>
                    <Text style={styles.docValue}>{store.inn}</Text>
                  </View>
                ) : (
                  <Text style={styles.noDataText}>ИНН не указан</Text>
                )}
                {store.ogrn ? (
                  <View style={styles.docRow}>
                    <Text style={styles.docLabel}>ОГРН:</Text>
                    <Text style={styles.docValue}>{store.ogrn}</Text>
                  </View>
                ) : (
                  <Text style={styles.noDataText}>ОГРН не указан</Text>
                )}
                {store.documents?.length > 0 ? (
                  <View style={styles.docsGrid}>
                    {store.documents.map((doc: string, i: number) => (
                      <Image key={i} source={{ uri: doc }} style={styles.docImage} />
                    ))}
                  </View>
                ) : (
                  <Text style={styles.noDataText}>Документы не загружены</Text>
                )}
              </View>

              {/* Owner info */}
              {owner && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>Владелец</Text>
                  <View style={styles.infoRow}>
                    <Ionicons name="person-outline" size={18} color="#6B7280" />
                    <Text style={styles.infoText}>{owner.name}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Ionicons name="mail-outline" size={18} color="#6B7280" />
                    <Text style={styles.infoText}>{owner.email}</Text>
                  </View>
                </View>
              )}

              {/* Stats */}
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Статистика</Text>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{detail?.products_count || 0}</Text>
                    <Text style={styles.statLabel}>Товаров</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{store.views_count || 0}</Text>
                    <Text style={styles.statLabel}>Просмотров</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{store.rating?.toFixed(1) || '0'}</Text>
                    <Text style={styles.statLabel}>Рейтинг</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{store.reviews_count || 0}</Text>
                    <Text style={styles.statLabel}>Отзывов</Text>
                  </View>
                </View>
              </View>

              {/* Moderator Comment */}
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Комментарий модератора</Text>
                <TextInput
                  style={styles.commentInput}
                  value={commentText}
                  onChangeText={setCommentText}
                  placeholder="Внутренний комментарий..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                />
                <TouchableOpacity
                  style={styles.saveCommentBtn}
                  onPress={handleSaveComment}
                  disabled={commentSaving}
                >
                  {commentSaving ? (
                    <ActivityIndicator size="small" color="#4F46E5" />
                  ) : (
                    <Text style={styles.saveCommentText}>Сохранить комментарий</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* History */}
              {history.length > 0 && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>История изменений</Text>
                  {history.map((h: any, i: number) => (
                    <View key={i} style={styles.historyItem}>
                      <View style={[styles.historyDot, { backgroundColor: getActionColor(h.action) }]} />
                      <View style={styles.historyContent}>
                        <Text style={styles.historyAction}>
                          <Text style={{ color: getActionColor(h.action), fontWeight: '700' }}>
                            {getActionLabel(h.action)}
                          </Text>
                          {' · '}{h.by_user_name || 'Admin'}
                        </Text>
                        {h.comment && (
                          <Text style={styles.historyComment}>{h.comment}</Text>
                        )}
                        <Text style={styles.historyDate}>{formatDate(h.created_at)}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* Moderation info */}
              {store.moderated_at && (
                <View style={styles.detailSection}>
                  <Text style={styles.moderatedInfo}>
                    Модерация: {detail?.moderator_name || 'Admin'} · {formatDate(store.moderated_at)}
                  </Text>
                </View>
              )}

              <View style={{ height: 24 }} />
            </ScrollView>
          ) : null}

          {/* Action buttons */}
          {store && store.status !== 'verified' && (
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.actionBtnReject}
                onPress={() => setShowRejectModal(true)}
                disabled={actionLoading}
              >
                <Ionicons name="close-circle" size={18} color="#EF4444" />
                <Text style={styles.actionBtnRejectText}>Отклонить</Text>
              </TouchableOpacity>

              {store.status !== 'blocked' && (
                <TouchableOpacity
                  style={styles.actionBtnBlock}
                  onPress={handleBlock}
                  disabled={actionLoading}
                >
                  <Ionicons name="ban" size={18} color="#7C3AED" />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.actionBtnVerify}
                onPress={handleVerify}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                    <Text style={styles.actionBtnVerifyText}>Одобрить</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </SafeAreaView>

        {/* Reject reason modal */}
        <Modal visible={showRejectModal} transparent animationType="fade">
          <View style={styles.overlay}>
            <View style={styles.rejectDialog}>
              <Text style={styles.rejectDialogTitle}>Причина отклонения</Text>
              <TextInput
                style={styles.rejectInput}
                value={rejectReason}
                onChangeText={setRejectReason}
                placeholder="Опишите причину..."
                placeholderTextColor="#9CA3AF"
                multiline
                autoFocus
              />
              <View style={styles.rejectActions}>
                <TouchableOpacity
                  style={styles.rejectCancel}
                  onPress={() => { setShowRejectModal(false); setRejectReason(''); }}
                >
                  <Text style={styles.rejectCancelText}>Отмена</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.rejectConfirm, !rejectReason.trim() && { opacity: 0.5 }]}
                  onPress={handleReject}
                  disabled={actionLoading || !rejectReason.trim()}
                >
                  {actionLoading ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Text style={styles.rejectConfirmText}>Отклонить</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </Modal>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Модерация магазинов</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Filter tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterTab, filter === f.key && styles.filterTabActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterTabText, filter === f.key && styles.filterTabTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : (
        <FlatList
          data={stores}
          renderItem={renderStore}
          keyExtractor={(item) => item.store_id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStores(); }} colors={['#4F46E5']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="checkmark-done-circle-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>
                {filter === 'pending' ? 'Нет заявок на модерацию' : 'Нет магазинов'}
              </Text>
              <Text style={styles.emptyText}>Все магазины обработаны</Text>
            </View>
          }
        />
      )}

      {renderDetailModal()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#1F2937', textAlign: 'center' },
  filterScroll: { maxHeight: 56, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  filterRow: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  filterTab: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  filterTabActive: { backgroundColor: '#4F46E5' },
  filterTabText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  filterTabTextActive: { color: '#FFF' },
  listContent: { padding: 16 },

  // Store Card
  storeCard: {
    backgroundColor: '#FFF', borderRadius: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2, overflow: 'hidden',
  },
  cardTop: { flexDirection: 'row', padding: 14, gap: 12, alignItems: 'flex-start' },
  storeAvatar: {
    width: 48, height: 48, borderRadius: 12, backgroundColor: '#EEF2FF',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  storeMainInfo: { flex: 1 },
  storeName: { fontSize: 15, fontWeight: '600', color: '#1F2937' },
  storeAddress: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  storePhone: { fontSize: 13, color: '#4F46E5', marginTop: 2 },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 12, gap: 4,
  },
  statusText: { fontSize: 11, fontWeight: '600' },
  cardBottom: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingBottom: 12,
  },
  dateText: { fontSize: 12, color: '#9CA3AF' },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 64 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#4B5563', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', marginTop: 4 },

  // Modal
  modalContainer: { flex: 1, backgroundColor: '#FFF' },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#1F2937' },
  modalScroll: { flex: 1 },
  detailSection: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  detailStoreName: { fontSize: 22, fontWeight: '700', color: '#1F2937' },
  detailDescription: { fontSize: 14, color: '#6B7280', marginTop: 8, lineHeight: 20 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937', marginBottom: 10 },

  // Rejection banner
  rejectionBanner: {
    flexDirection: 'row', gap: 10, margin: 16, padding: 14,
    backgroundColor: '#FEF2F2', borderRadius: 12, borderWidth: 1, borderColor: '#FECACA',
  },
  rejectionLabel: { fontSize: 12, fontWeight: '600', color: '#EF4444' },
  rejectionText: { fontSize: 14, color: '#7F1D1D', marginTop: 2, lineHeight: 20 },

  // Info rows
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  infoText: { fontSize: 14, color: '#374151', flex: 1 },
  coordsText: { fontSize: 12, color: '#9CA3AF', fontFamily: 'monospace', marginTop: 4 },

  // Map links
  mapLinks: { flexDirection: 'row', gap: 8, marginTop: 12 },
  mapBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#EF4444', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
  },
  mapBtn2GIS: { backgroundColor: '#22C55E' },
  mapBtnText: { color: '#FFF', fontSize: 13, fontWeight: '600' },

  // Working hours
  hourRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  dayLabel: { fontSize: 13, fontWeight: '600', color: '#6B7280', width: 28 },
  hourValue: { fontSize: 14, color: '#1F2937', fontWeight: '500' },
  hourClosed: { color: '#D1D5DB', fontStyle: 'italic' },

  // Tags
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#EEF2FF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
  },
  tagDelivery: { backgroundColor: '#D1FAE5' },
  tagText: { fontSize: 13, color: '#4F46E5', fontWeight: '500' },

  // Documents
  docRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  docLabel: { fontSize: 14, fontWeight: '600', color: '#6B7280', width: 50 },
  docValue: { fontSize: 14, color: '#1F2937', fontFamily: 'monospace' },
  noDataText: { fontSize: 13, color: '#D1D5DB', fontStyle: 'italic', marginBottom: 6 },
  docsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  docImage: { width: 100, height: 100, borderRadius: 10, backgroundColor: '#F3F4F6' },

  // Stats
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  statLabel: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },

  // Comment
  commentInput: {
    backgroundColor: '#F9FAFB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: '#1F2937', borderWidth: 1, borderColor: '#E5E7EB',
    minHeight: 80, textAlignVertical: 'top',
  },
  saveCommentBtn: {
    alignSelf: 'flex-start', marginTop: 8,
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: '#EEF2FF',
  },
  saveCommentText: { fontSize: 13, fontWeight: '600', color: '#4F46E5' },

  // History
  historyItem: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  historyDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  historyContent: { flex: 1 },
  historyAction: { fontSize: 14, color: '#374151' },
  historyComment: { fontSize: 13, color: '#6B7280', marginTop: 2, fontStyle: 'italic' },
  historyDate: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },

  moderatedInfo: { fontSize: 12, color: '#9CA3AF', textAlign: 'center' },

  // Footer
  modalFooter: {
    flexDirection: 'row', padding: 16, gap: 8, borderTopWidth: 1, borderTopColor: '#E5E7EB',
  },
  actionBtnReject: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, borderRadius: 12, backgroundColor: '#FEF2F2',
  },
  actionBtnRejectText: { fontSize: 14, fontWeight: '600', color: '#EF4444' },
  actionBtnBlock: {
    width: 48, alignItems: 'center', justifyContent: 'center',
    borderRadius: 12, backgroundColor: '#EDE9FE',
  },
  actionBtnVerify: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981',
  },
  actionBtnVerifyText: { fontSize: 14, fontWeight: '600', color: '#FFF' },

  // Reject dialog
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24,
  },
  rejectDialog: {
    backgroundColor: '#FFF', borderRadius: 20, padding: 24,
  },
  rejectDialogTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginBottom: 16 },
  rejectInput: {
    backgroundColor: '#F9FAFB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: '#1F2937', borderWidth: 1, borderColor: '#E5E7EB',
    minHeight: 100, textAlignVertical: 'top',
  },
  rejectActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  rejectCancel: {
    flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center',
  },
  rejectCancelText: { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  rejectConfirm: {
    flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#EF4444', alignItems: 'center',
  },
  rejectConfirmText: { fontSize: 14, fontWeight: '600', color: '#FFF' },
});
