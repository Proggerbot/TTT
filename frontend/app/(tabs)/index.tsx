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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { SearchBar } from '../../src/components/SearchBar';
import { ProductCard } from '../../src/components/ProductCard';
import { StoreCard } from '../../src/components/StoreCard';
import { CategoryIcon } from '../../src/components/CategoryIcon';
import { categoriesAPI, productsAPI, storesAPI } from '../../src/utils/api';
import { Category, Product, Store, NearbyStore } from '../../src/types';
import { useAuthStore } from '../../src/store/authStore';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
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
      setTrending(trendingRes.data.slice(0, 8));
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

      // Get address from coordinates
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

      // Fetch nearby stores once location is available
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
        {/* Location Header */}
        <TouchableOpacity style={styles.locationHeader} onPress={getLocation}>
          <Ionicons name="location" size={18} color="#4F46E5" />
          <Text style={styles.locationText} numberOfLines={1}>
            {locationName || 'Определение местоположения...'}
          </Text>
          <Ionicons name="chevron-down" size={16} color="#6B7280" />
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.logo}>НаМесте</Text>
              <Text style={styles.tagline}>Найди товар рядом</Text>
            </View>
            <TouchableOpacity
              style={styles.storeButton}
              onPress={() => {
                if (isStoreOwner) {
                  router.push('/profile');
                } else {
                  router.push('/store-register');
                }
              }}
            >
              <Ionicons name="storefront-outline" size={18} color="#4F46E5" />
              <Text style={styles.storeButtonText}>{isStoreOwner ? 'Мой магазин' : 'Я — магазин'}</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar - Entire block is clickable */}
          <TouchableOpacity
            style={styles.searchContainer}
            onPress={() => router.push('/search')}
            activeOpacity={0.8}
          >
            <View style={styles.searchBarWrapper}>
              <Ionicons name="search" size={20} color="#9CA3AF" />
              <Text style={styles.searchPlaceholder}>Введите название товара...</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Categories */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Категории</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesRow}>
            {categories.map((category) => (
              <TouchableOpacity
                key={category.category_id}
                style={styles.categoryItem}
                onPress={() => handleCategoryPress(category)}
              >
                <CategoryIcon icon={category.icon} size={24} />
                <Text style={styles.categoryName}>{category.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Trending Searches */}
        {trending.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Сейчас ищут</Text>
            <View style={styles.trendingContainer}>
              {trending.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.trendingItem}
                  onPress={() => handleSearch(item.query)}
                >
                  <Ionicons name="trending-up" size={14} color="#6B7280" />
                  <Text style={styles.trendingText}>{item.query}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Recent Products */}
        {recentProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Недавно добавленные</Text>
              <TouchableOpacity onPress={() => router.push('/search')}>
                <Text style={styles.seeAllText}>Все</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={recentProducts}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.product_id}
              contentContainerStyle={styles.productsRow}
              renderItem={({ item }) => (
                <View style={styles.productCardContainer}>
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
            <FlatList
              data={nearbyStoresData}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.store.store_id}
              contentContainerStyle={styles.productsRow}
              renderItem={({ item }) => (
                <View style={styles.nearbyStoreCard}>
                  <StoreCard
                    store={item.store}
                    onPress={() => router.push(`/store/${item.store.store_id}`)}
                    distance={item.distance}
                  />
                </View>
              )}
            />
          </View>
        )}

        {/* Empty State */}
        {recentProducts.length === 0 && categories.length > 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="cube-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Товары появятся здесь</Text>
            <Text style={styles.emptyText}>
              Когда магазины добавят свои товары
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#EEF2FF',
    gap: 8,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#4B5563',
  },
  header: {
    padding: 16,
    paddingTop: 12,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  logo: {
    fontSize: 28,
    fontWeight: '800',
    color: '#4F46E5',
  },
  tagline: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  storeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  storeButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4F46E5',
  },
  searchContainer: {
    marginTop: 8,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    gap: 12,
  },
  searchPlaceholder: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4F46E5',
  },
  categoriesRow: {
    paddingHorizontal: 12,
    gap: 12,
  },
  categoryItem: {
    alignItems: 'center',
    width: 80,
  },
  categoryName: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 8,
    textAlign: 'center',
  },
  trendingContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 8,
  },
  trendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  trendingText: {
    fontSize: 13,
    color: '#4B5563',
  },
  productsRow: {
    paddingHorizontal: 12,
  },
  productCardContainer: {
    width: 180,
    marginHorizontal: 4,
  },
  nearbyStoreCard: {
    width: 260,
    marginHorizontal: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4B5563',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 4,
  },
});
