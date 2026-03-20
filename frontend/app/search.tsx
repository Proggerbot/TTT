import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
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
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  
  // Filters
  const [sortBy, setSortBy] = useState('price');
  const [radius, setRadius] = useState<string | null>(null);
  const [hasDelivery, setHasDelivery] = useState(false);
  const [isOpenNow, setIsOpenNow] = useState(false);
  const [acceptsCard, setAcceptsCard] = useState(false);
  const [acceptsCash, setAcceptsCash] = useState(false);
  
  // Active filters count
  const activeFiltersCount = [
    radius,
    hasDelivery,
    isOpenNow,
    acceptsCard,
    acceptsCash,
    categoryId,
  ].filter(Boolean).length;

  useEffect(() => {
    loadCategories();
    requestLocationPermission();
  }, []);

  // Initial search when params are available and location is determined
  useEffect(() => {
    if (!hasSearched && (params.q || params.category_id)) {
      // If we have a category but no query, default sort by distance when location is available
      if (params.category_id && !params.q && userLocation) {
        setSortBy('distance');
      }
      handleSearch(params.q || '', params.category_id);
      setHasSearched(true);
    }
  }, [userLocation, hasSearched]);

  // Fallback: if location takes too long, search anyway after 2s
  useEffect(() => {
    if (!hasSearched && (params.q || params.category_id)) {
      const timeout = setTimeout(() => {
        if (!hasSearched) {
          handleSearch(params.q || '', params.category_id);
          setHasSearched(true);
        }
      }, 2000);
      return () => clearTimeout(timeout);
    }
  }, [hasSearched]);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({});
        setUserLocation({
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        });
      }
    } catch (error) {
      console.log('Location permission denied or error:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await categoriesAPI.getAll();
      setCategories(response.data);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const handleSearch = useCallback(async (searchQuery: string, catId?: string) => {
    const effectiveCatId = catId || categoryId;
    
    // Need either search query or category
    if (!searchQuery.trim() && !effectiveCatId) return;
    
    setLoading(true);
    try {
      const searchParams: any = {
        category_id: effectiveCatId || undefined,
        has_delivery: hasDelivery || undefined,
        is_open_now: isOpenNow || undefined,
        accepts_card: acceptsCard || undefined,
        accepts_cash: acceptsCash || undefined,
        radius: radius || undefined,
        sort_by: sortBy,
      };
      
      // Only pass q if there's actual text query
      if (searchQuery.trim()) {
        searchParams.q = searchQuery;
      }
      
      // Always send user location if available
      if (userLocation) {
        searchParams.user_lat = userLocation.lat;
        searchParams.user_lng = userLocation.lng;
      }
      
      const response = await productsAPI.search(searchParams);
      setResults(response.data);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, [categoryId, sortBy, hasDelivery, isOpenNow, acceptsCard, acceptsCash, radius, userLocation]);

  const handleSubmit = (text: string) => {
    setQuery(text);
    handleSearch(text);
  };

  const handleCategorySelect = (category: Category) => {
    setCategoryId(category.category_id);
    setCategoryName(category.name);
  };

  const clearCategory = () => {
    setCategoryId('');
    setCategoryName('');
    if (query) {
      handleSearch(query, undefined);
    } else {
      setResults([]);
    }
  };

  const clearAllFilters = () => {
    setSortBy('price');
    setRadius(null);
    setHasDelivery(false);
    setIsOpenNow(false);
    setAcceptsCard(false);
    setAcceptsCash(false);
    setCategoryId('');
    setCategoryName('');
  };

  const applyFilters = () => {
    setShowFilters(false);
    handleSearch(query);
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
        showDistance={!!userLocation}
      />
    </View>
  );

  const sortOptions = [
    { value: 'price', label: 'Сначала дешёвые', icon: 'arrow-up' },
    { value: 'price_desc', label: 'Сначала дорогие', icon: 'arrow-down' },
    { value: 'distance', label: 'По расстоянию', icon: 'location' },
    { value: 'popularity', label: 'По популярности', icon: 'trending-up' },
    { value: 'rating', label: 'По рейтингу магазина', icon: 'star' },
  ];

  const radiusOptions = [
    { value: '500m', label: '500 м' },
    { value: '1km', label: '1 км' },
    { value: '3km', label: '3 км' },
    { value: 'city', label: 'Весь город' },
  ];

  // Title for results based on context
  const getResultsTitle = () => {
    if (categoryName && !query) {
      return `${categoryName}: ${results.length} товаров`;
    }
    return `Найдено: ${results.length} товаров`;
  };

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
          {activeFiltersCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFiltersCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Active Filters Row */}
      {(categoryName || hasDelivery || isOpenNow || acceptsCard || acceptsCash || radius) && (
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={styles.filtersRow}
        >
          {categoryName && (
            <View style={styles.filterChip}>
              <Text style={styles.filterChipText}>{categoryName}</Text>
              <TouchableOpacity onPress={clearCategory}>
                <Ionicons name="close-circle" size={16} color="#4F46E5" />
              </TouchableOpacity>
            </View>
          )}
          {radius && (
            <View style={styles.filterChip}>
              <Ionicons name="location" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>{radiusOptions.find(r => r.value === radius)?.label}</Text>
              <TouchableOpacity onPress={() => setRadius(null)}>
                <Ionicons name="close-circle" size={16} color="#4F46E5" />
              </TouchableOpacity>
            </View>
          )}
          {hasDelivery && (
            <View style={styles.filterChip}>
              <Ionicons name="bicycle" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>Доставка</Text>
              <TouchableOpacity onPress={() => setHasDelivery(false)}>
                <Ionicons name="close-circle" size={16} color="#4F46E5" />
              </TouchableOpacity>
            </View>
          )}
          {isOpenNow && (
            <View style={styles.filterChip}>
              <Ionicons name="time" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>Открыто</Text>
              <TouchableOpacity onPress={() => setIsOpenNow(false)}>
                <Ionicons name="close-circle" size={16} color="#4F46E5" />
              </TouchableOpacity>
            </View>
          )}
          {acceptsCard && (
            <View style={styles.filterChip}>
              <Ionicons name="card" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>Карта</Text>
              <TouchableOpacity onPress={() => setAcceptsCard(false)}>
                <Ionicons name="close-circle" size={16} color="#4F46E5" />
              </TouchableOpacity>
            </View>
          )}
          {acceptsCash && (
            <View style={styles.filterChip}>
              <Ionicons name="cash" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>Наличные</Text>
              <TouchableOpacity onPress={() => setAcceptsCash(false)}>
                <Ionicons name="close-circle" size={16} color="#4F46E5" />
              </TouchableOpacity>
            </View>
          )}
          {activeFiltersCount > 1 && (
            <TouchableOpacity style={styles.clearAllButton} onPress={clearAllFilters}>
              <Text style={styles.clearAllText}>Сбросить все</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Sort indicator when sorting by distance */}
      {sortBy === 'distance' && userLocation && results.length > 0 && (
        <View style={styles.sortIndicator}>
          <Ionicons name="location" size={14} color="#4F46E5" />
          <Text style={styles.sortIndicatorText}>Отсортировано по расстоянию</Text>
        </View>
      )}

      {/* Results */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Поиск товаров...</Text>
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
              {getResultsTitle()}
            </Text>
          }
        />
      ) : (hasSearched || query || categoryId) ? (
        <View style={styles.emptyState}>
          <Ionicons name="search-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Ничего не найдено</Text>
          <Text style={styles.emptyText}>
            {categoryName 
              ? `В категории «${categoryName}» пока нет товаров`
              : 'Попробуйте изменить запрос или фильтры'}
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

          <ScrollView style={styles.modalScroll}>
            {/* Sort Section */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>
                <Ionicons name="swap-vertical" size={18} color="#4F46E5" /> Сортировка
              </Text>
              <View style={styles.filterOptions}>
                {sortOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.sortOption, 
                      sortBy === option.value && styles.sortOptionActive,
                      option.value === 'distance' && !userLocation && styles.sortOptionDisabled,
                    ]}
                    onPress={() => {
                      if (option.value === 'distance' && !userLocation) return;
                      setSortBy(option.value);
                    }}
                    disabled={option.value === 'distance' && !userLocation}
                  >
                    <Ionicons 
                      name={option.icon as any} 
                      size={18} 
                      color={sortBy === option.value ? '#4F46E5' : option.value === 'distance' && !userLocation ? '#D1D5DB' : '#6B7280'} 
                    />
                    <Text style={[
                      styles.sortOptionText, 
                      sortBy === option.value && styles.sortOptionTextActive,
                      option.value === 'distance' && !userLocation && styles.sortOptionTextDisabled,
                    ]}>
                      {option.label}
                    </Text>
                    {sortBy === option.value && (
                      <Ionicons name="checkmark-circle" size={20} color="#4F46E5" />
                    )}
                    {option.value === 'distance' && !userLocation && (
                      <Text style={styles.sortOptionHint}>Нет геолокации</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Radius Section */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>
                <Ionicons name="locate" size={18} color="#4F46E5" /> Радиус поиска
              </Text>
              {!userLocation && (
                <Text style={styles.locationHint}>
                  Включите геолокацию для поиска по расстоянию
                </Text>
              )}
              <View style={styles.radiusOptions}>
                {radiusOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.radiusOption,
                      radius === option.value && styles.radiusOptionActive,
                      !userLocation && styles.radiusOptionDisabled
                    ]}
                    onPress={() => userLocation && setRadius(radius === option.value ? null : option.value)}
                    disabled={!userLocation}
                  >
                    <Text style={[
                      styles.radiusOptionText, 
                      radius === option.value && styles.radiusOptionTextActive,
                      !userLocation && styles.radiusOptionTextDisabled
                    ]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Category Section */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>
                <Ionicons name="grid" size={18} color="#4F46E5" /> Категория
              </Text>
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

            {/* Store Filters Section */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>
                <Ionicons name="storefront" size={18} color="#4F46E5" /> Фильтры магазинов
              </Text>
              
              <TouchableOpacity
                style={styles.checkboxOption}
                onPress={() => setIsOpenNow(!isOpenNow)}
              >
                <Ionicons
                  name={isOpenNow ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={isOpenNow ? '#4F46E5' : '#9CA3AF'}
                />
                <View style={styles.checkboxContent}>
                  <Text style={styles.checkboxLabel}>Только открыто сейчас</Text>
                  <Text style={styles.checkboxHint}>Показать только работающие магазины</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.checkboxOption}
                onPress={() => setHasDelivery(!hasDelivery)}
              >
                <Ionicons
                  name={hasDelivery ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={hasDelivery ? '#4F46E5' : '#9CA3AF'}
                />
                <View style={styles.checkboxContent}>
                  <Text style={styles.checkboxLabel}>Есть доставка</Text>
                  <Text style={styles.checkboxHint}>Магазины с доставкой товаров</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Payment Methods Section */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>
                <Ionicons name="wallet" size={18} color="#4F46E5" /> Способ оплаты
              </Text>
              
              <TouchableOpacity
                style={styles.checkboxOption}
                onPress={() => setAcceptsCard(!acceptsCard)}
              >
                <Ionicons
                  name={acceptsCard ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={acceptsCard ? '#4F46E5' : '#9CA3AF'}
                />
                <View style={styles.checkboxContent}>
                  <Ionicons name="card" size={20} color="#6B7280" />
                  <Text style={styles.checkboxLabel}>Оплата картой</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.checkboxOption}
                onPress={() => setAcceptsCash(!acceptsCash)}
              >
                <Ionicons
                  name={acceptsCash ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={acceptsCash ? '#4F46E5' : '#9CA3AF'}
                />
                <View style={styles.checkboxContent}>
                  <Ionicons name="cash" size={20} color="#6B7280" />
                  <Text style={styles.checkboxLabel}>Оплата наличными</Text>
                </View>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.clearButton} onPress={clearAllFilters}>
              <Text style={styles.clearButtonText}>Сбросить</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyButton} onPress={applyFilters}>
              <Text style={styles.applyButtonText}>Применить</Text>
            </TouchableOpacity>
          </View>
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
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  filtersRow: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    marginRight: 8,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4F46E5',
  },
  clearAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  clearAllText: {
    fontSize: 13,
    color: '#EF4444',
    fontWeight: '600',
  },
  sortIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 6,
  },
  sortIndicatorText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#6B7280',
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
  modalScroll: {
    flex: 1,
  },
  filterSection: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  filterOptions: {
    gap: 8,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    gap: 12,
  },
  sortOptionActive: {
    backgroundColor: '#EEF2FF',
  },
  sortOptionDisabled: {
    opacity: 0.5,
  },
  sortOptionText: {
    flex: 1,
    fontSize: 15,
    color: '#6B7280',
  },
  sortOptionTextActive: {
    color: '#4F46E5',
    fontWeight: '600',
  },
  sortOptionTextDisabled: {
    color: '#D1D5DB',
  },
  sortOptionHint: {
    fontSize: 11,
    color: '#F59E0B',
    fontStyle: 'italic',
  },
  radiusOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  radiusOption: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFF',
  },
  radiusOptionActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  radiusOptionDisabled: {
    opacity: 0.5,
  },
  radiusOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  radiusOptionTextActive: {
    color: '#FFF',
  },
  radiusOptionTextDisabled: {
    color: '#9CA3AF',
  },
  locationHint: {
    fontSize: 13,
    color: '#F59E0B',
    marginBottom: 12,
    fontStyle: 'italic',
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
  checkboxOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  checkboxContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkboxLabel: {
    fontSize: 15,
    color: '#1F2937',
    fontWeight: '500',
  },
  checkboxHint: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 2,
  },
  modalActions: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  clearButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  clearButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  applyButton: {
    flex: 2,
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
