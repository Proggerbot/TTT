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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminAPI } from '../../src/utils/api';
import { Store } from '../../src/types';

export default function ModerationScreen() {
  const router = useRouter();
  const [stores, setStores] = useState<Store[]>([]);
  const [filter, setFilter] = useState<'pending' | 'all' | 'blocked'>('pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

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

  const handleVerify = (store: Store) => {
    Alert.alert('Верифицировать?', `Подтвердить магазин "${store.name}"?`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Подтвердить',
        onPress: async () => {
          setActionLoading(store.store_id);
          try {
            await adminAPI.verifyStore(store.store_id);
            setStores(prev => prev.map(s =>
              s.store_id === store.store_id ? { ...s, status: 'verified' as any } : s
            ));
          } catch (error) {
            Alert.alert('Ошибка', 'Не удалось верифицировать');
          } finally {
            setActionLoading(null);
          }
        },
      },
    ]);
  };

  const handleBlock = (store: Store) => {
    Alert.alert('Заблокировать?', `Заблокировать магазин "${store.name}"?`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Заблокировать',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(store.store_id);
          try {
            await adminAPI.blockStore(store.store_id);
            setStores(prev => prev.map(s =>
              s.store_id === store.store_id ? { ...s, status: 'blocked' as any } : s
            ));
          } catch (error) {
            Alert.alert('Ошибка', 'Не удалось заблокировать');
          } finally {
            setActionLoading(null);
          }
        },
      },
    ]);
  };

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'verified': return { label: 'Активен', color: '#10B981', bg: '#D1FAE5' };
      case 'pending': return { label: 'На модерации', color: '#F59E0B', bg: '#FEF3C7' };
      case 'blocked': return { label: 'Заблокирован', color: '#EF4444', bg: '#FEE2E2' };
      default: return { label: status, color: '#6B7280', bg: '#F3F4F6' };
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  };

  const renderStore = ({ item }: { item: Store }) => {
    const statusInfo = getStatusInfo(item.status);
    const isLoading = actionLoading === item.store_id;
    const photo = item.photos?.[0];

    return (
      <View style={styles.storeCard}>
        <TouchableOpacity
          style={styles.storeMain}
          onPress={() => router.push(`/store/${item.store_id}`)}
        >
          <View style={styles.storeAvatar}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.storeAvatarImage} />
            ) : (
              <Ionicons name="storefront" size={24} color="#C4B5FD" />
            )}
          </View>
          <View style={styles.storeInfo}>
            <View style={styles.storeNameRow}>
              <Text style={styles.storeName} numberOfLines={1}>{item.name}</Text>
              <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
                <Text style={[styles.statusText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
              </View>
            </View>
            <Text style={styles.storeAddress} numberOfLines={1}>
              {item.address.street}, {item.address.city}
            </Text>
            <Text style={styles.storePhone}>{item.phone}</Text>
            <Text style={styles.storeDate}>Регистрация: {formatDate(item.created_at)}</Text>
          </View>
        </TouchableOpacity>

        {/* Actions */}
        <View style={styles.actions}>
          {isLoading ? (
            <ActivityIndicator color="#4F46E5" />
          ) : (
            <>
              {item.status !== 'verified' && (
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={() => handleVerify(item)}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                  <Text style={styles.verifyBtnText}>Одобрить</Text>
                </TouchableOpacity>
              )}
              {item.status !== 'blocked' && (
                <TouchableOpacity
                  style={styles.blockBtn}
                  onPress={() => handleBlock(item)}
                >
                  <Ionicons name="ban" size={18} color="#EF4444" />
                  <Text style={styles.blockBtnText}>Заблокировать</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>
    );
  };

  const filters = [
    { key: 'pending' as const, label: 'На модерации', icon: 'time-outline' as const },
    { key: 'all' as const, label: 'Все', icon: 'list-outline' as const },
    { key: 'blocked' as const, label: 'Заблокированные', icon: 'ban-outline' as const },
  ];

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
      <View style={styles.filterRow}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterTab, filter === f.key && styles.filterTabActive]}
            onPress={() => setFilter(f.key)}
          >
            <Ionicons name={f.icon} size={16} color={filter === f.key ? '#FFF' : '#6B7280'} />
            <Text style={[styles.filterTabText, filter === f.key && styles.filterTabTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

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
                {filter === 'pending' ? 'Нет магазинов на модерации' : 'Нет магазинов'}
              </Text>
              <Text style={styles.emptyText}>Все магазины обработаны</Text>
            </View>
          }
        />
      )}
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
  // Filters
  filterRow: {
    flexDirection: 'row', backgroundColor: '#FFF', paddingHorizontal: 16, paddingVertical: 12, gap: 8,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  filterTab: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, backgroundColor: '#F3F4F6', gap: 6,
  },
  filterTabActive: { backgroundColor: '#4F46E5' },
  filterTabText: { fontSize: 13, fontWeight: '500', color: '#6B7280' },
  filterTabTextActive: { color: '#FFF' },
  listContent: { padding: 16 },
  // Store Card
  storeCard: {
    backgroundColor: '#FFF', borderRadius: 16, overflow: 'hidden', marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  storeMain: { flexDirection: 'row', padding: 16, gap: 12 },
  storeAvatar: {
    width: 56, height: 56, borderRadius: 14, backgroundColor: '#EEF2FF',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  storeAvatarImage: { width: '100%', height: '100%' },
  storeInfo: { flex: 1 },
  storeNameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  storeName: { fontSize: 15, fontWeight: '600', color: '#1F2937', flex: 1 },
  storeAddress: { fontSize: 13, color: '#6B7280', marginTop: 4 },
  storePhone: { fontSize: 13, color: '#4F46E5', marginTop: 2 },
  storeDate: { fontSize: 11, color: '#9CA3AF', marginTop: 4 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '600' },
  // Actions
  actions: {
    flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 16,
    justifyContent: 'flex-end',
  },
  verifyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#10B981', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12,
  },
  verifyBtnText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  blockBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FEE2E2', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12,
  },
  blockBtnText: { color: '#EF4444', fontSize: 13, fontWeight: '600' },
  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 64 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#4B5563', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', marginTop: 4 },
});
