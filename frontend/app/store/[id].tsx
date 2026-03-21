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
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { storesAPI, favoritesAPI, reviewsAPI } from '../../src/utils/api';
import { Store, Product, Review } from '../../src/types';
import { ProductCard } from '../../src/components/ProductCard';
import { useAuthStore } from '../../src/store/authStore';
import { useLocationStore } from '../../src/store/locationStore';

function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export default function StoreDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAuthenticated } = useAuthStore();
  const { latitude, longitude } = useLocationStore();
  
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [activeTab, setActiveTab] = useState<'products' | 'reviews'>('products');

  const loadStore = useCallback(async () => {
    if (!id) return;
    try {
      const [storeRes, productsRes, reviewsRes] = await Promise.all([
        storesAPI.getById(id),
        storesAPI.getProducts(id, { limit: 50 }),
        reviewsAPI.getForStore(id, { limit: 20 }),
      ]);
      setStore(storeRes.data.store);
      // Inject distance into each product if user location and store location available
      const storeData = storeRes.data.store;
      let productsWithDistance = productsRes.data;
      if (latitude && longitude && storeData?.address?.lat && storeData?.address?.lng) {
        const dist = calculateDistanceKm(latitude, longitude, storeData.address.lat, storeData.address.lng);
        productsWithDistance = productsRes.data.map((p: Product) => ({ ...p, distance: dist }));
      }
      setProducts(productsWithDistance);
      setReviews(reviewsRes.data);
    } catch (error) {
      console.error('Error loading store:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!store) return;
    
    try {
      if (isFavorite) {
        await favoritesAPI.remove('store', store.store_id);
      } else {
        await favoritesAPI.add({ item_id: store.store_id, item_type: 'store' });
      }
      setIsFavorite(!isFavorite);
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  const handleCall = async () => {
    if (!store) return;
    try {
      await storesAPI.recordCall(store.store_id);
      Linking.openURL(`tel:${store.phone}`);
    } catch (error) {
      console.error('Error recording call:', error);
    }
  };

  const handleNavigate = () => {
    if (!store) return;
    if (store.address.lat && store.address.lng) {
      const url = `https://yandex.ru/maps/?pt=${store.address.lng},${store.address.lat}&z=16&l=map`;
      Linking.openURL(url);
    } else {
      const query = encodeURIComponent(`${store.address.street}, ${store.address.city}`);
      Linking.openURL(`https://yandex.ru/maps/?text=${query}`);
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

  if (!store) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#D1D5DB" />
          <Text style={styles.errorText}>Магазин не найден</Text>
          <TouchableOpacity style={styles.backButtonLarge} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Назад</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const renderProduct = ({ item, index }: { item: Product; index: number }) => (
    <View style={[styles.productItem, index % 2 === 1 && styles.productItemRight]}>
      <ProductCard
        product={item}
        onPress={() => router.push(`/product/${item.product_id}`)}
      />
    </View>
  );

  const renderReview = ({ item }: { item: Review }) => (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewerInfo}>
          <View style={styles.reviewerAvatar}>
            <Text style={styles.reviewerInitial}>{item.user_name[0]}</Text>
          </View>
          <View>
            <Text style={styles.reviewerName}>{item.user_name}</Text>
            <View style={styles.ratingStars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons
                  key={star}
                  name={star <= item.rating ? 'star' : 'star-outline'}
                  size={14}
                  color="#F59E0B"
                />
              ))}
            </View>
          </View>
        </View>
        <Text style={styles.reviewDate}>
          {new Date(item.created_at).toLocaleDateString('ru-RU')}
        </Text>
      </View>
      {item.text && <Text style={styles.reviewText}>{item.text}</Text>}
    </View>
  );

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
        {/* Store Header */}
        <View style={styles.storeHeader}>
          {store.photos && store.photos.length > 0 ? (
            <Image source={{ uri: store.photos[0] }} style={styles.storeImage} resizeMode="cover" />
          ) : (
            <View style={styles.storeImagePlaceholder}>
              <Ionicons name="storefront" size={48} color="#D1D5DB" />
            </View>
          )}
          
          <View style={styles.storeInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.storeName}>{store.name}</Text>
              {store.status === 'verified' && (
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              )}
            </View>
            
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={16} color="#F59E0B" />
              <Text style={styles.rating}>{store.rating.toFixed(1)}</Text>
              <Text style={styles.reviewsCount}>({store.reviews_count} отзывов)</Text>
            </View>

            {store.description && (
              <Text style={styles.description}>{store.description}</Text>
            )}
          </View>
        </View>

        {/* Contact Info */}
        <View style={styles.contactSection}>
          <View style={styles.contactItem}>
            <Ionicons name="location-outline" size={20} color="#6B7280" />
            <Text style={styles.contactText}>
              {store.address.street}, {store.address.city}
            </Text>
          </View>
          
          <View style={styles.contactItem}>
            <Ionicons name="call-outline" size={20} color="#6B7280" />
            <Text style={styles.contactText}>{store.phone}</Text>
          </View>

          {store.working_hours && (
            <View style={styles.contactItem}>
              <Ionicons name="time-outline" size={20} color="#6B7280" />
              <Text style={styles.contactText}>
                {store.working_hours.monday || 'Ежедневно'}
              </Text>
            </View>
          )}

          <View style={styles.tagsRow}>
            {store.has_delivery && (
              <View style={styles.tag}>
                <Ionicons name="bicycle-outline" size={14} color="#4F46E5" />
                <Text style={styles.tagText}>Доставка</Text>
              </View>
            )}
            {store.payment_methods.map((method) => (
              <View key={method} style={styles.tag}>
                <Ionicons
                  name={method === 'card' ? 'card-outline' : 'cash-outline'}
                  size={14}
                  color="#4F46E5"
                />
                <Text style={styles.tagText}>
                  {method === 'card' ? 'Карта' : method === 'cash' ? 'Наличные' : 'Перевод'}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.callButton} onPress={handleCall}>
            <Ionicons name="call" size={20} color="#FFF" />
            <Text style={styles.callButtonText}>Позвонить</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.routeButton} onPress={handleNavigate}>
            <Ionicons name="navigate" size={20} color="#4F46E5" />
            <Text style={styles.routeButtonText}>Маршрут</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'products' && styles.activeTab]}
            onPress={() => setActiveTab('products')}
          >
            <Text style={[styles.tabText, activeTab === 'products' && styles.activeTabText]}>
              Товары ({products.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'reviews' && styles.activeTab]}
            onPress={() => setActiveTab('reviews')}
          >
            <Text style={[styles.tabText, activeTab === 'reviews' && styles.activeTabText]}>
              Отзывы ({reviews.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        {activeTab === 'products' ? (
          products.length > 0 ? (
            <View style={styles.productsGrid}>
              {products.map((product, index) => (
                <View key={product.product_id} style={[styles.productItem, index % 2 === 1 && styles.productItemRight]}>
                  <ProductCard
                    product={product}
                    onPress={() => router.push(`/product/${product.product_id}`)}
                  />
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>Товары пока не добавлены</Text>
            </View>
          )
        ) : reviews.length > 0 ? (
          <View style={styles.reviewsList}>
            {reviews.map((review) => (
              <View key={review.review_id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewerInfo}>
                    <View style={styles.reviewerAvatar}>
                      <Text style={styles.reviewerInitial}>{review.user_name[0]}</Text>
                    </View>
                    <View>
                      <Text style={styles.reviewerName}>{review.user_name}</Text>
                      <View style={styles.ratingStars}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Ionicons
                            key={star}
                            name={star <= review.rating ? 'star' : 'star-outline'}
                            size={14}
                            color="#F59E0B"
                          />
                        ))}
                      </View>
                    </View>
                  </View>
                  <Text style={styles.reviewDate}>
                    {new Date(review.created_at).toLocaleDateString('ru-RU')}
                  </Text>
                </View>
                {review.text && <Text style={styles.reviewText}>{review.text}</Text>}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="chatbubble-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyText}>Отзывов пока нет</Text>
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
  storeHeader: {
    backgroundColor: '#FFF',
    padding: 16,
  },
  storeImage: {
    width: '100%',
    height: 200,
    borderRadius: 16,
  },
  storeImagePlaceholder: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeInfo: {
    marginTop: 16,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  rating: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  reviewsCount: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 4,
  },
  description: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 12,
    lineHeight: 20,
  },
  contactSection: {
    backgroundColor: '#FFF',
    padding: 16,
    marginTop: 8,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  contactText: {
    fontSize: 14,
    color: '#4B5563',
    flex: 1,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 8,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  tagText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  callButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  callButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  routeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  routeButtonText: {
    color: '#4F46E5',
    fontSize: 16,
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    padding: 16,
    paddingBottom: 8,
  },
  tab: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginRight: 8,
  },
  activeTab: {
    backgroundColor: '#4F46E5',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  activeTabText: {
    color: '#FFF',
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
  },
  productItem: {
    width: '48%',
  },
  productItemRight: {
    marginLeft: '4%',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 12,
  },
  reviewsList: {
    padding: 16,
    paddingTop: 8,
  },
  reviewCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  reviewerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reviewerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewerInitial: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  ratingStars: {
    flexDirection: 'row',
    marginTop: 2,
  },
  reviewDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  reviewText: {
    fontSize: 14,
    color: '#4B5563',
    marginTop: 12,
    lineHeight: 20,
  },
});
