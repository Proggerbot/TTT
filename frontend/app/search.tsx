import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../src/components/SearchBar';
import { ProductCard } from '../src/components/ProductCard';
import { productsAPI, categoriesAPI } from '../src/utils/api';
import { SearchResult, Category } from '../src/types';

export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; category_id?: string; category_name?: string }>();
  
  const [query, setQuery] = useState(params.q || '');
  const [categoryId, setCategoryId] = useState(params.category_id || '');
  const [categoryName, setCategoryName] = useState(params.category_name || '');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  
  // Filters
  const [sortBy, setSortBy] = useState('price');
  const [minPrice, setMinPrice] = useState<number | undefined>();
  const [maxPrice, setMaxPrice] = useState<number | undefined>();
  const [hasDelivery, setHasDelivery] = useState<boolean | undefined>();

  useEffect(() => {
    loadCategories();
    if (params.q || params.category_id) {
      handleSearch(params.q || '', params.category_id);
    }
  }, []);

  const loadCategories = async () => {
    try {
      const response = await categoriesAPI.getAll();
      setCategories(response.data);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const handleSearch = useCallback(async (searchQuery: string, catId?: string) => {
    if (!searchQuery.trim() && !catId) return;
    
    setLoading(true);
    try {
      const response = await productsAPI.search({
        q: searchQuery || categoryName || 'товар',
        category_id: catId || categoryId || undefined,
        min_price: minPrice,
        max_price: maxPrice,
        has_delivery: hasDelivery,
        sort_by: sortBy,
      });
      setResults(response.data);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, [categoryId, categoryName, sortBy, minPrice, maxPrice, hasDelivery]);

  const handleSubmit = (text: string) => {
    setQuery(text);
    handleSearch(text);
  };

  const handleCategorySelect = (category: Category) => {
    setCategoryId(category.category_id);
    setCategoryName(category.name);
    setShowFilters(false);
    handleSearch(query, category.category_id);
  };

  const clearCategory = () => {
    setCategoryId('');
    setCategoryName('');
    if (query) {
      handleSearch(query, undefined);
    }
  };

  const handleProductPress = (product: SearchResult) => {
    router.push(`/product/${product.product_id}`);
  };

  const renderProduct = ({ item, index }: { item: SearchResult; index: number }) => (
    <View style={[styles.productItem, index % 2 === 1 && styles.productItemRight]}>
      <ProductCard
        product={item}
        onPress={() => handleProductPress(item)}
        showStoresCount={true}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <View style={styles.searchWrapper}>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            onSubmit={handleSubmit}
            autoFocus={!params.q && !params.category_id}
          />
        </View>
        <TouchableOpacity onPress={() => setShowFilters(true)} style={styles.filterButton}>
          <Ionicons name="options" size={24} color="#4F46E5" />
        </TouchableOpacity>
      </View>

      {/* Category Badge */}
      {categoryName && (
        <View style={styles.categoryBadgeContainer}>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryBadgeText}>{categoryName}</Text>
            <TouchableOpacity onPress={clearCategory}>
              <Ionicons name="close-circle" size={18} color="#4F46E5" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Results */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : results.length > 0 ? (
        <FlatList
          data={results}
          renderItem={renderProduct}
          keyExtractor={(item) => item.product_id}
          numColumns={2}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Text style={styles.resultsCount}>
              Найдено: {results.length} товаров
            </Text>
          }
        />
      ) : query || categoryId ? (
        <View style={styles.emptyState}>
          <Ionicons name="search-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Ничего не найдено</Text>
          <Text style={styles.emptyText}>
            Попробуйте изменить запрос
          </Text>
        </View>
      ) : (
        <View style={styles.emptyState}>
          <Ionicons name="search" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Найдите товар</Text>
          <Text style={styles.emptyText}>
            Введите название или выберите категорию
          </Text>
        </View>
      )}

      {/* Filters Modal */}
      <Modal visible={showFilters} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Фильтры</Text>
            <TouchableOpacity onPress={() => setShowFilters(false)}>
              <Ionicons name="close" size={24} color="#1F2937" />
            </TouchableOpacity>
          </View>

          <View style={styles.filterSection}>
            <Text style={styles.filterTitle}>Сортировка</Text>
            <View style={styles.filterOptions}>
              {[
                { value: 'price', label: 'По цене' },
                { value: 'popularity', label: 'По популярности' },
              ].map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.filterOption, sortBy === option.value && styles.filterOptionActive]}
                  onPress={() => setSortBy(option.value)}
                >
                  <Text style={[styles.filterOptionText, sortBy === option.value && styles.filterOptionTextActive]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.filterSection}>
            <Text style={styles.filterTitle}>Категория</Text>
            <View style={styles.categoriesGrid}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.category_id}
                  style={[styles.categoryOption, categoryId === cat.category_id && styles.categoryOptionActive]}
                  onPress={() => handleCategorySelect(cat)}
                >
                  <Text style={[styles.categoryOptionText, categoryId === cat.category_id && styles.categoryOptionTextActive]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.filterSection}>
            <Text style={styles.filterTitle}>Доставка</Text>
            <TouchableOpacity
              style={[styles.filterOption, hasDelivery && styles.filterOptionActive]}
              onPress={() => setHasDelivery(hasDelivery ? undefined : true)}
            >
              <Ionicons
                name={hasDelivery ? 'checkbox' : 'square-outline'}
                size={20}
                color={hasDelivery ? '#4F46E5' : '#6B7280'}
              />
              <Text style={[styles.filterOptionText, hasDelivery && styles.filterOptionTextActive]}>
                Только с доставкой
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.applyButton}
            onPress={() => {
              setShowFilters(false);
              handleSearch(query);
            }}
          >
            <Text style={styles.applyButtonText}>Применить</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingTop: 8,
    gap: 12,
  },
  backButton: {
    padding: 4,
  },
  searchWrapper: {
    flex: 1,
  },
  filterButton: {
    padding: 4,
  },
  categoryBadgeContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 8,
  },
  categoryBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4F46E5',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 12,
  },
  row: {
    justifyContent: 'space-between',
  },
  productItem: {
    width: '48%',
  },
  productItemRight: {
    marginLeft: '4%',
  },
  resultsCount: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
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
  modalContainer: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  filterSection: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  filterTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
  },
  filterOptionActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#4F46E5',
  },
  filterOptionText: {
    fontSize: 14,
    color: '#6B7280',
  },
  filterOptionTextActive: {
    color: '#4F46E5',
    fontWeight: '600',
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  categoryOptionActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#4F46E5',
  },
  categoryOptionText: {
    fontSize: 14,
    color: '#6B7280',
  },
  categoryOptionTextActive: {
    color: '#4F46E5',
    fontWeight: '600',
  },
  applyButton: {
    margin: 16,
    backgroundColor: '#4F46E5',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
