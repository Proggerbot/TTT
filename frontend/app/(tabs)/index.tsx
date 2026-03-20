import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  FlatList,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { ProductCard } from '../../src/components/ProductCard';
import { StoreCard } from '../../src/components/StoreCard';
import { categoriesAPI, productsAPI, storesAPI, promotionsAPI } from '../../src/utils/api';
import { Category, Product, NearbyStore } from '../../src/types';
import { useAuthStore } from '../../src/store/authStore';

const CATEGORY_COLORS: Record<string, { bg: string; icon: string }> = {
  car: { bg: '#DBEAFE', icon: '#2563EB' },
  hammer: { bg: '#FEF3C7', icon: '#D97706' },
  paw: { bg: '#D1FAE5', icon: '#059669' },
  bed: { bg: '#EDE9FE', icon: '#7C3AED' },
  gift: { bg: '#FCE7F3', icon: '#DB2777' },
  tv: { bg: '#E0E7FF', icon: '#4338CA' },
  shirt: { bg: '#FFF7ED', icon: '#EA580C' },
  cart: { bg: '#F0FDF4', icon: '#16A34A' },
  football: { bg: '#FEF2F2', icon: '#DC2626' },
  flower: { bg: '#FDF2F8', icon: '#BE185D' },
  default: { bg: '#F3F4F6', icon: '#6B7280' },
};

const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
  car: 'car',
  hammer: 'hammer',
  paw: 'paw',
  bed: 'bed',
  gift: 'gift',
  tv: 'tv',
  shirt: 'shirt',
  cart: 'cart',
  football: 'football',
  flower: 'flower',
  default: 'cube',
};

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const { width: windowWidth } = useWindowDimensions();
  const categoryCellWidth = Math.floor((Math.min(windowWidth, 500) - 32) / 5);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [promotedProducts, setPromotedProducts] = useState<any[]>([]);
  const [nearbyStoresData, setNearbyStoresData] = useState<NearbyStore[]>([]);
  const [trending, setTrending] = useState<{ query: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [catsRes, recentRes, trendingRes] = await Promise.all([
        categoriesAPI.getAll(),
        productsAPI.getRecent(10),
        productsAPI.getTrending(),
      ]);
      setCategories(catsRes.data);
      setRecentProducts(recentRes.data);
      setTrending(trendingRes.data.slice(0, 6));

      // Try to load promotions
      try {
        const promosRes = await promotionsAPI.getActive();
        setPromotedProducts(promosRes.data.slice(0, 6));
      } catch (_) {}
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const getLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationName('Местоположение не определено');
        return;
      }
      const location = await Location.getCurrentPositionAsync({});
      setUserLocation({
        lat: location.coords.latitude,
        lng: location.coords.longitude,
      });
      const [address] = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      if (address) {
        const parts = [];
        if (address.district) parts.push(address.district);
        else if (address.subregion) parts.push(address.subregion);
        if (address.city) parts.push(address.city);
        setLocationName(parts.join(', ') || address.city || 'Местоположение определено');
      }
      try {
        const nearbyRes = await storesAPI.getNearby({
          user_lat: location.coords.latitude,
          user_lng: location.coords.longitude,
          limit: 10,
        });
        setNearbyStoresData(nearbyRes.data);
      } catch (err) {
        console.log('Error loading nearby stores:', err);
      }
    } catch (error) {
      console.log('Location error:', error);
      setLocationName('Не удалось определить');
    }
  }, []);

  useEffect(() => {
    loadData();
    getLocation();
  }, [loadData, getLocation]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
    getLocation();
  };

  const handleSearch = (query: string) => {
    router.push({ pathname: '/search', params: { q: query } });
  };

  const handleCategoryPress = (category: Category) => {
    router.push({ pathname: '/search', params: { category_id: category.category_id, category_name: category.name } });
  };

  const handleProductPress = (product: Product) => {
    router.push(`/product/${product.product_id}`);
  };

  const isStoreOwner = user?.role === 'store';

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
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#4F46E5']} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Location Bar */}
        <TouchableOpacity style={styles.locationBar} onPress={getLocation}>
          <View style={styles.locationIcon}>
            <Ionicons name="location" size={16} color="#4F46E5" />
          </View>
          <Text style={styles.locationText} numberOfLines={1}>
            {locationName || 'Определение...'}
          </Text>
          <Ionicons name="chevron-down" size={16} color="#9CA3AF" />
        </TouchableOpacity>

        {/* Hero Section */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.logo}>НаМесте</Text>
              <Text style={styles.tagline}>Найди товар рядом</Text>
            </View>
            <TouchableOpacity
              style={styles.storeButton}
              onPress={() => {
                if (isStoreOwner) router.push('/(tabs)/profile');
                else router.push('/store-register');
              }}
            >
              <Ionicons name="storefront-outline" size={16} color="#FFF" />
              <Text style={styles.storeButtonText}>
                {isStoreOwner ? 'Мой магазин' : 'Я — магазин'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Search */}
          <TouchableOpacity
            style={styles.searchBar}
            onPress={() => router.push('/search')}
            activeOpacity={0.8}
          >
            <Ionicons name="search" size={20} color="#9CA3AF" />
            <Text style={styles.searchPlaceholder}>Что ищете?</Text>
            <View style={styles.searchHint}>
              <Ionicons name="mic-outline" size={18} color="#9CA3AF" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Categories Grid */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Категории</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/categories')}>
              <Text style={styles.seeAll}>Все</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.categoriesGrid}>
            {categories.slice(0, 10).map((category) => {
              const colors = CATEGORY_COLORS[category.icon] || CATEGORY_COLORS.default;
              const icon = iconMap[category.icon] || iconMap.default;
              return (
                <TouchableOpacity
                  key={category.category_id}
                  style={[styles.categoryCell, { width: categoryCellWidth }]}
                  onPress={() => handleCategoryPress(category)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.categoryIconBox, { backgroundColor: colors.bg }]}>
                    <Ionicons name={icon} size={22} color={colors.icon} />
                  </View>
                  <Text style={styles.categoryLabel} numberOfLines={1}>{category.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Trending Searches */}
        {trending.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitlePadded}>Сейчас ищут</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendingScroll}>
              {trending.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.trendingChip}
                  onPress={() => handleSearch(item.query)}
                >
                  <Ionicons name="trending-up" size={14} color="#4F46E5" />
                  <Text style={styles.trendingText}>{item.query}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Promotions */}
        {promotedProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="flame" size={18} color="#EF4444" />
                <Text style={styles.sectionTitle}>Акции</Text>
              </View>
            </View>
            <FlatList
              data={promotedProducts}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item, idx) => item.product?.product_id || String(idx)}
              contentContainerStyle={styles.horizontalList}
              renderItem={({ item }) => (
                <View style={styles.promoCardWrap}>
                  {item.product && (
                    <ProductCard
                      product={item.product}
                      onPress={() => router.push(`/product/${item.product.product_id}`)}
                    />
                  )}
                </View>
              )}
            />
          </View>
        )}

        {/* Recent Products */}
        {recentProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Новые товары</Text>
              <TouchableOpacity onPress={() => router.push('/search')}>
                <Text style={styles.seeAll}>Все</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={recentProducts}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.product_id}
              contentContainerStyle={styles.horizontalList}
              renderItem={({ item }) => (
                <View style={styles.productCardWrap}>
                  <ProductCard
                    product={item}
                    onPress={() => handleProductPress(item)}
                    showEditButton={isStoreOwner && item.store_id === user?.user_id}
                    onEdit={() => router.push({ pathname: '/store-panel/edit-product', params: { id: item.product_id } })}
                  />
                </View>
              )}
            />
          </View>
        )}

        {/* Nearby Stores */}
        {nearbyStoresData.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="location" size={18} color="#4F46E5" />
                <Text style={styles.sectionTitle}>Магазины рядом</Text>
              </View>
            </View>
            {nearbyStoresData.slice(0, 5).map((item) => (
              <View key={item.store.store_id} style={styles.nearbyStoreWrap}>
                <StoreCard
                  store={item.store}
                  onPress={() => router.push(`/store/${item.store.store_id}`)}
                  distance={item.distance}
                />
              </View>
            ))}
          </View>
        )}

        {/* Empty State */}
        {recentProducts.length === 0 && categories.length > 0 && (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="cube-outline" size={40} color="#9CA3AF" />
            </View>
            <Text style={styles.emptyTitle}>Товары появятся здесь</Text>
            <Text style={styles.emptyText}>Когда магазины добавят свои товары</Text>
            {!isAuthenticated && (
              <TouchableOpacity
                style={styles.emptyAction}
                onPress={() => router.push('/store-register')}
              >
                <Text style={styles.emptyActionText}>Добавить свой магазин</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={{ height: 16 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB', maxWidth: 500, alignSelf: 'center' as const, width: '100%' },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 16 },

  // Location Bar
  locationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  locationIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationText: { flex: 1, fontSize: 13, fontWeight: '500', color: '#6B7280' },

  // Hero
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  logo: { fontSize: 30, fontWeight: '800', color: '#4F46E5', letterSpacing: -0.5 },
  tagline: { fontSize: 14, color: '#6B7280', marginTop: 2 },
  storeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  storeButtonText: { fontSize: 13, fontWeight: '600', color: '#FFF' },

  // Search
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 52,
    gap: 12,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#EEF2FF',
  },
  searchPlaceholder: { flex: 1, fontSize: 16, color: '#9CA3AF' },
  searchHint: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Sections
  section: { marginTop: 24 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  sectionTitlePadded: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  seeAll: { fontSize: 14, fontWeight: '600', color: '#4F46E5' },

  // Categories Grid
  categoriesGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    paddingHorizontal: 16,
    justifyContent: 'flex-start' as const,
  },
  categoryCell: {
    alignItems: 'center' as const,
    paddingVertical: 10,
  },
  categoryIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#4B5563',
    marginTop: 6,
    textAlign: 'center',
  },

  // Trending
  trendingScroll: { paddingHorizontal: 16, gap: 8 },
  trendingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  trendingText: { fontSize: 13, fontWeight: '500', color: '#374151' },

  // Horizontal Lists
  horizontalList: { paddingHorizontal: 12 },
  productCardWrap: { width: 170, marginHorizontal: 4 },
  promoCardWrap: { width: 170, marginHorizontal: 4 },
  nearbyStoreWrap: { paddingHorizontal: 16, marginBottom: 0 },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: '#4B5563' },
  emptyText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 4 },
  emptyAction: {
    marginTop: 20,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyActionText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
});
