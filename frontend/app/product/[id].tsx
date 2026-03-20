import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { productsAPI, favoritesAPI, storesAPI, reportsAPI } from '../../src/utils/api';
import { Product, ProductInStore } from '../../src/types';
import { useAuthStore } from '../../src/store/authStore';

const formatDistance = (km: number | null | undefined): string | null => {
  if (km === null || km === undefined) return null;
  if (km < 1) return `${Math.round(km * 1000)} м`;
  if (km < 10) return `${km.toFixed(1)} км`;
  return `${Math.round(km)} км`;
};

export default function ProductDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, isAuthenticated } = useAuthStore();
  
  const [product, setProduct] = useState<Product | null>(null);
  const [stores, setStores] = useState<ProductInStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  const getLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({});
        return {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        };
      }
    } catch (error) {
      console.log('Location error:', error);
    }
    return null;
  }, []);

  const loadProduct = useCallback(async () => {
    if (!id) return;
    try {
      // Get location first
      const loc = await getLocation();
      if (loc) setUserLocation(loc);
      
      const params: any = {};
      if (loc) {
        params.user_lat = loc.lat;
        params.user_lng = loc.lng;
      }
      
      const response = await productsAPI.getById(id, params);
      setProduct(response.data.product);
      setStores(response.data.stores);
    } catch (error) {
      console.error('Error loading product:', error);
      Alert.alert('Ошибка', 'Не удалось загрузить товар');
    } finally {
      setLoading(false);
    }
  }, [id, getLocation]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!product) return;
    
    try {
      if (isFavorite) {
        await favoritesAPI.remove('product', product.product_id);
      } else {
        await favoritesAPI.add({ item_id: product.product_id, item_type: 'product' });
      }
      setIsFavorite(!isFavorite);
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  const handleCall = async (storeId: string, phone: string) => {
    try {
      await storesAPI.recordCall(storeId);
      Linking.openURL(`tel:${phone}`);
    } catch (error) {
      console.error('Error recording call:', error);
    }
  };

  const handleNavigate = (address: { lat?: number; lng?: number; street: string; city: string }) => {
    // Yandex Maps: route from user location to store
    if (userLocation && address.lat && address.lng) {
      const url = `https://yandex.ru/maps/?rtext=${userLocation.lat},${userLocation.lng}~${address.lat},${address.lng}&rtt=auto`;
      Linking.openURL(url);
    } else if (address.lat && address.lng) {
      const url = `https://yandex.ru/maps/?pt=${address.lng},${address.lat}&z=16&l=map`;
      Linking.openURL(url);
    } else {
      const query = encodeURIComponent(`${address.street}, ${address.city}`);
      Linking.openURL(`https://yandex.ru/maps/?text=${query}`);
    }
  };

  const handleReportUnavailable = async (storeId: string) => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!product) return;
    
    Alert.alert(
      'Народный контроль',
      'Товар отсутствует в этом магазине?',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Да, отсутствует',
          onPress: async () => {
            try {
              await reportsAPI.reportAvailability({
                product_id: product.product_id,
                store_id: storeId,
                is_available: false,
              });
              Alert.alert('Спасибо!', 'Ваш отчёт принят');
            } catch (error) {
              console.error('Error reporting:', error);
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in_stock': return '#10B981';
      case 'low_stock': return '#F59E0B';
      case 'on_order': return '#3B82F6';
      case 'coming_soon': return '#8B5CF6';
      default: return '#EF4444';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'in_stock': return 'В наличии';
      case 'low_stock': return 'Мало';
      case 'on_order': return 'Под заказ';
      case 'coming_soon': return 'Скоро';
      default: return 'Нет в наличии';
    }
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

  if (!product) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#D1D5DB" />
          <Text style={styles.errorText}>Товар не найден</Text>
          <TouchableOpacity style={styles.backButtonLarge} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Назад</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <TouchableOpacity onPress={handleToggleFavorite} style={styles.headerButton}>
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={24}
            color={isFavorite ? '#EF4444' : '#1F2937'}
          />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Product Image */}
        <View style={styles.imageContainer}>
          {product.photos && product.photos.length > 0 ? (
            <Image source={{ uri: product.photos[0] }} style={styles.image} resizeMode="cover" />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="image-outline" size={64} color="#D1D5DB" />
            </View>
          )}
          {product.is_promoted && (
            <View style={styles.promotionBadge}>
              <Ionicons name="flame" size={14} color="#FFF" />
              <Text style={styles.promotionText}>Акция</Text>
            </View>
          )}
        </View>

        {/* Product Info */}
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{product.name}</Text>
          
          {product.brand && (
            <Text style={styles.productBrand}>{product.brand}</Text>
          )}

          <View style={styles.priceRow}>
            <Text style={styles.price}>
              {stores.length > 1
                ? `${Math.min(...stores.map(s => s.price)).toLocaleString('ru-RU')} — ${Math.max(...stores.map(s => s.price)).toLocaleString('ru-RU')} ₽`
                : `${product.price.toLocaleString('ru-RU')} ₽`}
            </Text>
            {product.old_price && (
              <Text style={styles.oldPrice}>{product.old_price.toLocaleString('ru-RU')} ₽</Text>
            )}
          </View>

          {product.description && (
            <Text style={styles.description}>{product.description}</Text>
          )}
        </View>

        {/* Stores List */}
        <View style={styles.storesSection}>
          <View style={styles.storesSectionHeader}>
            <Text style={styles.sectionTitle}>
              Где купить ({stores.length})
            </Text>
            {userLocation && stores.length > 0 && (
              <View style={styles.sortedByDistance}>
                <Ionicons name="location" size={14} color="#4F46E5" />
                <Text style={styles.sortedByDistanceText}>По близости</Text>
              </View>
            )}
          </View>

          {stores.map((store, index) => (
            <TouchableOpacity
              key={`${store.store_id}_${index}`}
              style={styles.storeCard}
              onPress={() => router.push(`/store/${store.store_id}`)}
              activeOpacity={0.8}
            >
              <View style={styles.storeHeader}>
                <View style={styles.storeInfo}>
                  <Text style={styles.storeName}>{store.store_name}</Text>
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={styles.rating}>{store.store_rating.toFixed(1)}</Text>
                  </View>
                </View>
                <View style={styles.storePriceContainer}>
                  <Text style={styles.storePrice}>{store.price.toLocaleString('ru-RU')} ₽</Text>
                  {store.distance != null && (
                    <View style={styles.distanceBadge}>
                      <Ionicons name="location" size={12} color="#4F46E5" />
                      <Text style={styles.distanceText}>{formatDistance(store.distance)}</Text>
                    </View>
                  )}
                </View>
              </View>

              <View style={styles.storeAddress}>
                <Ionicons name="location-outline" size={16} color="#6B7280" />
                <Text style={styles.addressText}>
                  {store.store_address.street}, {store.store_address.city}
                </Text>
              </View>

              <View style={styles.statusRow}>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(store.status) + '20' }]}>
                  <View style={[styles.statusDot, { backgroundColor: getStatusColor(store.status) }]} />
                  <Text style={[styles.statusText, { color: getStatusColor(store.status) }]}>
                    {store.quantity_text || getStatusText(store.status)}
                  </Text>
                </View>
                {store.has_delivery && (
                  <View style={styles.deliveryBadge}>
                    <Ionicons name="bicycle-outline" size={14} color="#4F46E5" />
                    <Text style={styles.deliveryText}>Доставка</Text>
                  </View>
                )}
              </View>

              <View style={styles.storeActions}>
                <TouchableOpacity
                  style={styles.callButton}
                  onPress={() => handleCall(store.store_id, store.store_phone)}
                >
                  <Ionicons name="call" size={18} color="#FFF" />
                  <Text style={styles.callButtonText}>Позвонить</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.routeButton}
                  onPress={() => handleNavigate(store.store_address)}
                >
                  <Ionicons name="navigate" size={18} color="#4F46E5" />
                  <Text style={styles.routeButtonText}>Маршрут</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.reportButton}
                  onPress={() => handleReportUnavailable(store.store_id)}
                >
                  <Ionicons name="flag-outline" size={18} color="#6B7280" />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}

          {stores.length === 0 && (
            <View style={styles.noStores}>
              <Ionicons name="storefront-outline" size={48} color="#D1D5DB" />
              <Text style={styles.noStoresText}>Товар пока не продаётся</Text>
            </View>
          )}
        </View>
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
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 18,
    color: '#6B7280',
    marginTop: 16,
  },
  backButtonLarge: {
    marginTop: 24,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  scrollView: {
    flex: 1,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#FFF',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  promotionBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  promotionText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
  },
  productInfo: {
    backgroundColor: '#FFF',
    padding: 20,
    marginTop: -20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  productName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
  },
  productBrand: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 12,
    gap: 12,
  },
  price: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  oldPrice: {
    fontSize: 16,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 22,
    marginTop: 16,
  },
  storesSection: {
    padding: 16,
    paddingTop: 8,
  },
  storesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  sortedByDistance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sortedByDistanceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4F46E5',
  },
  storeCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  storeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  storeInfo: {
    flex: 1,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  rating: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
  },
  storePriceContainer: {
    alignItems: 'flex-end',
    gap: 4,
  },
  storePrice: {
    fontSize: 20,
    fontWeight: '700',
    color: '#4F46E5',
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 3,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4F46E5',
  },
  storeAddress: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  addressText: {
    fontSize: 13,
    color: '#6B7280',
    flex: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    gap: 4,
  },
  deliveryText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '500',
  },
  storeActions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  callButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  callButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  routeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  routeButtonText: {
    color: '#4F46E5',
    fontSize: 14,
    fontWeight: '600',
  },
  reportButton: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
  },
  noStores: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  noStoresText: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 12,
  },
});
