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
import { SearchBar } from '../../src/components/SearchBar';
import { ProductCard } from '../../src/components/ProductCard';
import { CategoryIcon } from '../../src/components/CategoryIcon';
import { categoriesAPI, productsAPI } from '../../src/utils/api';
import { Category, Product } from '../../src/types';
import { useAuthStore } from '../../src/store/authStore';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [trending, setTrending] = useState<{ query: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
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
                if (user?.role === 'store') {
                  router.push('/profile');
                } else {
                  router.push('/store-register');
                }
              }}
            >
              <Ionicons name="storefront-outline" size={18} color="#4F46E5" />
              <Text style={styles.storeButtonText}>Я — магазин</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar */}
          <TouchableOpacity
            style={styles.searchContainer}
            onPress={() => router.push('/search')}
            activeOpacity={0.8}
          >
            <SearchBar placeholder="Введите название товара..." />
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
            <Text style={styles.sectionTitle}>Недавно добавленные</Text>
            <FlatList
              data={recentProducts}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.product_id}
              contentContainerStyle={styles.productsRow}
              renderItem={({ item }) => (
                <View style={styles.productCardContainer}>
                  <ProductCard product={item} onPress={() => handleProductPress(item)} />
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
  header: {
    padding: 16,
    paddingTop: 8,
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
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
    paddingHorizontal: 16,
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
