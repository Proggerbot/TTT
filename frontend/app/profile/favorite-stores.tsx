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
import { favoritesAPI } from '../../src/utils/api';
import { Store } from '../../src/types';

export default function FavoriteStoresScreen() {
  const router = useRouter();
  const [stores, setStores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await favoritesAPI.getAll();
      // Handle both array and object response formats
      const data = Array.isArray(res.data) ? res.data : [];
      const storeFavs = data.filter((f: any) => f.item_type === 'store' && f.item);
      setStores(storeFavs);
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRemove = (fav: any) => {
    Alert.alert('Удалить', `Убрать «${fav.item?.name}» из избранного?`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await favoritesAPI.remove('store', fav.item_id);
            setStores(prev => prev.filter(s => s.item_id !== fav.item_id));
          } catch (e) {
            Alert.alert('Ошибка', 'Не удалось удалить');
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: any }) => {
    const store = item.item;
    if (!store) return null;
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/store/${store.store_id}`)}
        activeOpacity={0.8}
      >
        <View style={styles.storeIconContainer}>
          {store.photos?.[0] ? (
            <Image source={{ uri: store.photos[0] }} style={styles.storeImage} />
          ) : (
            <View style={styles.storeIconPlaceholder}>
              <Ionicons name="storefront" size={28} color="#9CA3AF" />
            </View>
          )}
        </View>
        <View style={styles.storeInfo}>
          <Text style={styles.storeName}>{store.name}</Text>
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={14} color="#6B7280" />
            <Text style={styles.addressText} numberOfLines={1}>
              {store.address?.street}, {store.address?.city}
            </Text>
          </View>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={styles.ratingText}>{(store.rating || 0).toFixed(1)}</Text>
            {store.has_delivery && (
              <View style={styles.deliveryTag}>
                <Ionicons name="bicycle" size={12} color="#4F46E5" />
                <Text style={styles.deliveryText}>Доставка</Text>
              </View>
            )}
          </View>
        </View>
        <TouchableOpacity style={styles.heartBtn} onPress={() => handleRemove(item)}>
          <Ionicons name="heart" size={22} color="#EF4444" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator size="large" color="#4F46E5" /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.title}>Избранные магазины</Text>
        <View style={{ width: 44 }} />
      </View>

      {stores.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Нет избранных</Text>
          <Text style={styles.emptyText}>Добавьте магазины в избранное, нажав ❤️ на странице магазина</Text>
        </View>
      ) : (
        <FlatList
          data={stores}
          renderItem={renderItem}
          keyExtractor={item => item.favorite_id || item.item_id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} colors={['#4F46E5']} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  list: { padding: 16 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 16, padding: 14, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  storeIconContainer: { width: 60, height: 60, borderRadius: 12, overflow: 'hidden' },
  storeImage: { width: 60, height: 60 },
  storeIconPlaceholder: { width: 60, height: 60, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  storeInfo: { flex: 1, marginLeft: 14 },
  storeName: { fontSize: 15, fontWeight: '600', color: '#1F2937' },
  addressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 },
  addressText: { fontSize: 12, color: '#6B7280', flex: 1 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 },
  ratingText: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  deliveryTag: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, gap: 4, marginLeft: 4 },
  deliveryText: { fontSize: 11, color: '#4F46E5', fontWeight: '500' },
  heartBtn: { padding: 8 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#4B5563', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8, lineHeight: 20 },
});
