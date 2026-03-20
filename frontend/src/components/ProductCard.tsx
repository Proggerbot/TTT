import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product, SearchResult } from '../types';

interface Props {
  product: Product | SearchResult;
  onPress: () => void;
  showStoresCount?: boolean;
  showEditButton?: boolean;
  onEdit?: () => void;
  showDistance?: boolean;
}

const formatDistance = (km: number | null | undefined): string | null => {
  if (km === null || km === undefined) return null;
  if (km < 1) return `${Math.round(km * 1000)} м`;
  if (km < 10) return `${km.toFixed(1)} км`;
  return `${Math.round(km)} км`;
};

export const ProductCard: React.FC<Props> = ({ 
  product, 
  onPress, 
  showStoresCount = false,
  showEditButton = false,
  onEdit,
  showDistance = false,
}) => {
  const isSearchResult = 'stores_count' in product;
  const photo = isSearchResult ? product.photo : product.photos?.[0];
  const price = isSearchResult ? product.min_price : product.price;
  const maxPrice = isSearchResult ? product.max_price : undefined;
  const storesCount = isSearchResult ? product.stores_count : undefined;
  const minDistance = isSearchResult ? (product as SearchResult).min_distance : undefined;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in_stock': return '#10B981';
      case 'low_stock': return '#F59E0B';
      case 'on_order': return '#3B82F6';
      case 'coming_soon': return '#8B5CF6';
      default: return '#EF4444';
    }
  };

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.imageContainer}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.image} />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="image-outline" size={40} color="#D1D5DB" />
          </View>
        )}
        {!isSearchResult && (product as Product).is_promoted && (
          <View style={styles.promotionBadge}>
            <Ionicons name="flame" size={12} color="#FFF" />
            <Text style={styles.promotionText}>Акция</Text>
          </View>
        )}
        {showEditButton && onEdit && (
          <TouchableOpacity 
            style={styles.editButton} 
            onPress={(e) => {
              e.stopPropagation?.();
              onEdit();
            }}
          >
            <Ionicons name="create" size={16} color="#FFF" />
          </TouchableOpacity>
        )}
      </View>
      
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
        
        {product.brand && (
          <Text style={styles.brand}>{product.brand}</Text>
        )}
        
        <View style={styles.priceRow}>
          <Text style={styles.price}>
            {price.toLocaleString('ru-RU')} ₽
            {maxPrice && maxPrice !== price && (
              <Text style={styles.priceRange}> — {maxPrice.toLocaleString('ru-RU')} ₽</Text>
            )}
          </Text>
        </View>
        
        {!isSearchResult && (product as Product).old_price && (
          <Text style={styles.oldPrice}>
            {(product as Product).old_price?.toLocaleString('ru-RU')} ₽
          </Text>
        )}
        
        {showStoresCount && storesCount && (
          <View style={styles.storesRow}>
            <Ionicons name="storefront-outline" size={14} color="#6B7280" />
            <Text style={styles.storesText}>в {storesCount} магазинах</Text>
          </View>
        )}

        {showDistance && minDistance != null && (
          <View style={styles.distanceRow}>
            <Ionicons name="location" size={14} color="#4F46E5" />
            <Text style={styles.distanceText}>{formatDistance(minDistance)}</Text>
          </View>
        )}
        
        {!isSearchResult && (
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: getStatusColor((product as Product).status) }]} />
            <Text style={styles.statusText}>
              {(product as Product).quantity_text || getStatusText((product as Product).status)}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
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

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 12,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#F9FAFB',
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  placeholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  promotionBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  promotionText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600',
  },
  editButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#4F46E5',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  info: {
    padding: 12,
  },
  name: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
    marginBottom: 4,
    lineHeight: 20,
  },
  brand: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },
  priceRange: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  oldPrice: {
    fontSize: 12,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
    marginTop: 2,
  },
  storesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  storesText: {
    fontSize: 12,
    color: '#6B7280',
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4F46E5',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    color: '#6B7280',
  },
});
