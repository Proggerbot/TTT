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
  TextInput,
  Linking,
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
  
  // City picker
  const [userCity, setUserCity] = useState<string>('');
  const [searchCity, setSearchCity] = useState<string>('');
  const [showCityPicker, setShowCityPicker] = useState(false);
  const [cityInput, setCityInput] = useState('');
  
  // Filters
  const [sortBy, setSortBy] = useState('distance');
  const [radius, setRadius] = useState<string | null>(null);
  const [hasDelivery, setHasDelivery] = useState(false);
  const [isOpenNow, setIsOpenNow] = useState(false);
  const [acceptsCard, setAcceptsCard] = useState(false);
  const [acceptsCash, setAcceptsCash] = useState(false);
  
  const activeFiltersCount = [
    radius,
    hasDelivery,
    isOpenNow,
    acceptsCard,
    acceptsCash,
    categoryId,
    searchCity && searchCity !== userCity ? searchCity : null,
  ].filter(Boolean).length;

  useEffect(() => {
    loadCategories();
    requestLocationPermission();
  }, []);

  useEffect(() => {
    if (!hasSearched && (params.q || params.category_id)) {
      handleSearch(params.q || '', params.category_id);
      setHasSearched(true);
    }
  }, [userLocation, hasSearched]);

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
        
        // Reverse geocode to get city name
        const [address] = await Location.reverseGeocodeAsync({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
        if (address?.city) {
          setUserCity(address.city);
          setSearchCity(address.city);
        } else if (address?.subregion) {
          setUserCity(address.subregion);
          setSearchCity(address.subregion);
        }
      }
    } catch (error) {
      console.log('Location error:', error);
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
    if (!searchQuery.trim() && !effectiveCatId) return;
    
    setLoading(true);
    try {
      const searchParams: any = {
        category_id: effectiveCatId || undefined,
        city: searchCity || undefined,
        has_delivery: hasDelivery || undefined,
        is_open_now: isOpenNow || undefined,
        accepts_card: acceptsCard || undefined,
        accepts_cash: acceptsCash || undefined,
        radius: radius || undefined,
        sort_by: sortBy,
      };
      
      if (searchQuery.trim()) {
        searchParams.q = searchQuery;
      }
      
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
  }, [categoryId, sortBy, hasDelivery, isOpenNow, acceptsCard, acceptsCash, radius, userLocation, searchCity]);

  const handleSubmit = (text: string) => {
    setQuery(text);
    handleSearch(text);
  };

  const handleCityChange = (newCity: string) => {
    setSearchCity(newCity);
    setShowCityPicker(false);
    // Re-search with new city
    setTimeout(() => handleSearch(query), 100);
  };

  const resetToMyCity = () => {
    setSearchCity(userCity);
    setShowCityPicker(false);
    setTimeout(() => handleSearch(query), 100);
  };

  const clearCategory = () => {
    setCategoryId('');
    setCategoryName('');
    if (query) handleSearch(query, undefined);
    else setResults([]);
  };

  const clearAllFilters = () => {
    setSortBy('distance');
    setRadius(null);
    setHasDelivery(false);
    setIsOpenNow(false);
    setAcceptsCard(false);
    setAcceptsCash(false);
    setCategoryId('');
    setCategoryName('');
    setSearchCity(userCity);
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
        showStoreInfo={true}
        showDistance={!!userLocation}
      />
    </View>
  );

  const sortOptions = [
    { value: 'distance', label: 'По расстоянию', icon: 'location' },
    { value: 'price', label: 'Сначала дешёвые', icon: 'arrow-up' },
    { value: 'price_desc', label: 'Сначала дорогие', icon: 'arrow-down' },
    { value: 'rating', label: 'По рейтингу', icon: 'star' },
  ];

  const radiusOptions = [
    { value: '500m', label: '500 м' },
    { value: '1km', label: '1 км' },
    { value: '3km', label: '3 км' },
    { value: '5km', label: '5 км' },
    { value: '10km', label: '10 км' },
    { value: 'city', label: 'Весь город' },
  ];

  const getResultsTitle = () => {
    const parts = [];
    if (categoryName) parts.push(categoryName);
    if (searchCity) parts.push(searchCity);
    return `${parts.length > 0 ? parts.join(' · ') + ': ' : ''}${results.length} товаров`;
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

      {/* City Selector */}
      <TouchableOpacity 
        style={styles.citySelector} 
        onPress={() => {
          setCityInput(searchCity);
          setShowCityPicker(true);
        }}
      >
        <Ionicons name="location" size={16} color="#4F46E5" />
        <Text style={styles.cityText}>{searchCity || 'Выберите город'}</Text>
        <Ionicons name="chevron-down" size={16} color="#6B7280" />
      </TouchableOpacity>

      {/* Active Filters Row */}
      {(categoryName || hasDelivery || isOpenNow || radius) && (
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
              <Ionicons name="locate" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>{radiusOptions.find(r => r.value === radius)?.label}</Text>
            </View>
          )}
          {hasDelivery && (
            <View style={styles.filterChip}>
              <Ionicons name="bicycle" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>Доставка</Text>
            </View>
          )}
          {isOpenNow && (
            <View style={styles.filterChip}>
              <Ionicons name="time" size={14} color="#4F46E5" />
              <Text style={styles.filterChipText}>Открыто</Text>
            </View>
          )}
          {activeFiltersCount > 1 && (
            <TouchableOpacity style={styles.clearAllButton} onPress={clearAllFilters}>
              <Text style={styles.clearAllText}>Сбросить</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Sort indicator */}
      {sortBy === 'distance' && userLocation && results.length > 0 && (
        <View style={styles.sortIndicator}>
          <Ionicons name="location" size={14} color="#4F46E5" />
          <Text style={styles.sortIndicatorText}>По расстоянию от вас</Text>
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
          keyExtractor={(item, index) => `${item.product_id}_${item.store_id}_${index}`}
          numColumns={2}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Text style={styles.resultsCount}>{getResultsTitle()}</Text>
          }
        />
      ) : (hasSearched || query || categoryId) ? (
        <View style={styles.emptyState}>
          <Ionicons name="search-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Ничего не найдено</Text>
          <Text style={styles.emptyText}>
            {searchCity 
              ? `В городе «${searchCity}» нет подходящих товаров`
              : 'Попробуйте изменить запрос или фильтры'}
          </Text>
        </View>
      ) : (
        <View style={styles.emptyState}>
          <Ionicons name="search" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Найдите товар</Text>
          <Text style={styles.emptyText}>Введите название или выберите категорию</Text>
        </View>
      )}

      {/* City Picker Modal */}
      <Modal visible={showCityPicker} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Город поиска</Text>
            <TouchableOpacity onPress={() => setShowCityPicker(false)}>
              <Ionicons name="close" size={24} color="#1F2937" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.cityInputContainer}>
            <Ionicons name="search" size={20} color="#9CA3AF" />
            <TextInput
              style={styles.cityInputField}
              value={cityInput}
              onChangeText={setCityInput}
              placeholder="Введите название города"
              placeholderTextColor="#9CA3AF"
              autoFocus
            />
            {cityInput ? (
              <TouchableOpacity onPress={() => setCityInput('')}>
                <Ionicons name="close-circle" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            ) : null}
          </View>

          {userCity && (
            <TouchableOpacity 
              style={styles.myCityButton} 
              onPress={resetToMyCity}
            >
              <Ionicons name="navigate" size={20} color="#4F46E5" />
              <View style={styles.myCityInfo}>
                <Text style={styles.myCityLabel}>Моё местоположение</Text>
                <Text style={styles.myCityName}>{userCity}</Text>
              </View>
            </TouchableOpacity>
          )}

          <TouchableOpacity 
            style={styles.clearCityButton} 
            onPress={() => handleCityChange('')}
          >
            <Ionicons name="globe" size={20} color="#6B7280" />
            <Text style={styles.clearCityText}>Все города</Text>
          </TouchableOpacity>

          {cityInput.trim().length >= 2 && (
            <TouchableOpacity
              style={styles.cityApplyButton}
              onPress={() => handleCityChange(cityInput.trim())}
            >
              <Text style={styles.cityApplyText}>Искать в «{cityInput.trim()}»</Text>
            </TouchableOpacity>
          )}
        </SafeAreaView>
      </Modal>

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
            {/* Sort */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>Сортировка</Text>
              <View style={styles.filterOptions}>
                {sortOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.sortOption, sortBy === option.value && styles.sortOptionActive]}
                    onPress={() => setSortBy(option.value)}
                  >
                    <Ionicons 
                      name={option.icon as any} 
                      size={18} 
                      color={sortBy === option.value ? '#4F46E5' : '#6B7280'} 
                    />
                    <Text style={[styles.sortOptionText, sortBy === option.value && styles.sortOptionTextActive]}>
                      {option.label}
                    </Text>
                    {sortBy === option.value && <Ionicons name="checkmark-circle" size={20} color="#4F46E5" />}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Radius */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>Радиус поиска</Text>
              {!userLocation && (
                <Text style={styles.locationHint}>Включите геолокацию</Text>
              )}
              <View style={styles.radiusGrid}>
                {radiusOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.radiusOption,
                      radius === option.value && styles.radiusOptionActive,
                      !userLocation && styles.radiusOptionDisabled,
                    ]}
                    onPress={() => userLocation && setRadius(radius === option.value ? null : option.value)}
                    disabled={!userLocation}
                  >
                    <Text style={[
                      styles.radiusOptionText, 
                      radius === option.value && styles.radiusOptionTextActive
                    ]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Category */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>Категория</Text>
              <View style={styles.categoriesGrid}>
                {categories.map((cat) => (
                  <TouchableOpacity
                    key={cat.category_id}
                    style={[styles.categoryOption, categoryId === cat.category_id && styles.categoryOptionActive]}
                    onPress={() => {
                      setCategoryId(cat.category_id === categoryId ? '' : cat.category_id);
                      setCategoryName(cat.category_id === categoryId ? '' : cat.name);
                    }}
                  >
                    <Text style={[styles.categoryOptionText, categoryId === cat.category_id && styles.categoryOptionTextActive]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Store Filters */}
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>Магазин</Text>
              <TouchableOpacity style={styles.checkboxOption} onPress={() => setIsOpenNow(!isOpenNow)}>
                <Ionicons name={isOpenNow ? 'checkbox' : 'square-outline'} size={24} color={isOpenNow ? '#4F46E5' : '#9CA3AF'} />
                <Text style={styles.checkboxLabel}>Открыто сейчас</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.checkboxOption} onPress={() => setHasDelivery(!hasDelivery)}>
                <Ionicons name={hasDelivery ? 'checkbox' : 'square-outline'} size={24} color={hasDelivery ? '#4F46E5' : '#9CA3AF'} />
                <Text style={styles.checkboxLabel}>Есть доставка</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.checkboxOption} onPress={() => setAcceptsCard(!acceptsCard)}>
                <Ionicons name={acceptsCard ? 'checkbox' : 'square-outline'} size={24} color={acceptsCard ? '#4F46E5' : '#9CA3AF'} />
                <Text style={styles.checkboxLabel}>Оплата картой</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.checkboxOption} onPress={() => setAcceptsCash(!acceptsCash)}>
                <Ionicons name={acceptsCash ? 'checkbox' : 'square-outline'} size={24} color={acceptsCash ? '#4F46E5' : '#9CA3AF'} />
                <Text style={styles.checkboxLabel}>Оплата наличными</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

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
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 8, gap: 12 },
  backButton: { padding: 4 },
  searchWrapper: { flex: 1 },
  filterButton: { padding: 4, position: 'relative' },
  filterBadge: { position: 'absolute', top: -4, right: -4, backgroundColor: '#EF4444', borderRadius: 10, width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  filterBadgeText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  // City Selector
  citySelector: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#EEF2FF', borderRadius: 12, gap: 8 },
  cityText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#4F46E5' },
  // Filters Row
  filtersRow: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  filterChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEF2FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6, marginRight: 8 },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#4F46E5' },
  clearAllButton: { paddingHorizontal: 12, paddingVertical: 6 },
  clearAllText: { fontSize: 13, color: '#EF4444', fontWeight: '600' },
  sortIndicator: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 6 },
  sortIndicatorText: { fontSize: 12, color: '#4F46E5', fontWeight: '500' },
  // Loading & Results
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: '#6B7280' },
  listContent: { padding: 12 },
  row: { justifyContent: 'space-between' },
  productItem: { width: '48%' },
  productItemRight: { marginLeft: '4%' },
  resultsCount: { fontSize: 14, color: '#6B7280', marginBottom: 12, paddingHorizontal: 4 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#4B5563', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 4 },
  // City Picker Modal
  cityInputContainer: { flexDirection: 'row', alignItems: 'center', margin: 16, backgroundColor: '#F3F4F6', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  cityInputField: { flex: 1, fontSize: 16, color: '#1F2937' },
  myCityButton: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, padding: 16, backgroundColor: '#EEF2FF', borderRadius: 12, gap: 12 },
  myCityInfo: { flex: 1 },
  myCityLabel: { fontSize: 12, color: '#6B7280' },
  myCityName: { fontSize: 16, fontWeight: '600', color: '#4F46E5' },
  clearCityButton: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12, padding: 16, backgroundColor: '#F3F4F6', borderRadius: 12, gap: 12 },
  clearCityText: { fontSize: 15, color: '#6B7280', fontWeight: '500' },
  cityApplyButton: { marginHorizontal: 16, marginTop: 24, backgroundColor: '#4F46E5', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  cityApplyText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  // Filter Modal
  modalContainer: { flex: 1, backgroundColor: '#FFF' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  modalScroll: { flex: 1 },
  filterSection: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  filterTitle: { fontSize: 16, fontWeight: '600', color: '#1F2937', marginBottom: 16 },
  filterOptions: { gap: 8 },
  sortOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#F9FAFB', gap: 12 },
  sortOptionActive: { backgroundColor: '#EEF2FF' },
  sortOptionText: { flex: 1, fontSize: 15, color: '#6B7280' },
  sortOptionTextActive: { color: '#4F46E5', fontWeight: '600' },
  radiusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  radiusOption: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, borderWidth: 2, borderColor: '#E5E7EB', backgroundColor: '#FFF' },
  radiusOptionActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  radiusOptionDisabled: { opacity: 0.5 },
  radiusOptionText: { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  radiusOptionTextActive: { color: '#FFF' },
  locationHint: { fontSize: 13, color: '#F59E0B', marginBottom: 12, fontStyle: 'italic' },
  categoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryOption: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB' },
  categoryOptionActive: { backgroundColor: '#EEF2FF', borderColor: '#4F46E5' },
  categoryOptionText: { fontSize: 14, color: '#6B7280' },
  categoryOptionTextActive: { color: '#4F46E5', fontWeight: '600' },
  checkboxOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  checkboxLabel: { fontSize: 15, color: '#1F2937', fontWeight: '500' },
  modalActions: { flexDirection: 'row', padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  clearButton: { flex: 1, paddingVertical: 16, borderRadius: 12, borderWidth: 2, borderColor: '#E5E7EB', alignItems: 'center' },
  clearButtonText: { fontSize: 16, fontWeight: '600', color: '#6B7280' },
  applyButton: { flex: 2, backgroundColor: '#4F46E5', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  applyButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
