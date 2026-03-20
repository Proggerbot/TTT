import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product, SearchResult } from '../types';

interface Props {
  product: Product | SearchResult;
  onPress: () => void;
  showStoreInfo?: boolean;
  showDistance?: boolean;
  showEditButton?: boolean;
  onEdit?: () => void;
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
  showStoreInfo = false,
  showDistance = false,
  showEditButton = false,
  onEdit,
}) => {
  const isSearchResult = 'store_name' in product;
  const photo = isSearchResult ? (product as SearchResult).photo : (product as Product).photos?.[0];
  const price = isSearchResult ? (product as SearchResult).price : (product as Product).price;
  const oldPrice = isSearchResult ? (product as SearchResult).old_price : (product as Product).old_price;
  const storeName = isSearchResult ? (product as SearchResult).store_name : undefined;
  const storeCity = isSearchResult ? (product as SearchResult).store_city : undefined;
  const storeStreet = isSearchResult ? (product as SearchResult).store_address_street : undefined;
  const distance = isSearchResult ? (product as SearchResult).distance : undefined;
  const hasDelivery = isSearchResult ? (product as SearchResult).has_delivery : false;
  const distanceStr = formatDistance(distance);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      {/* Image */}
      <View style={styles.imageContainer}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="image-outline" size={28} color="#D1D5DB" />
          </View>
        )}
        {oldPrice && (
          <View style={styles.saleBadge}>
            <Text style={styles.saleText}>
              -{Math.round((1 - price / oldPrice) * 100)}%
            </Text>
          </View>
        )}
        {showDistance && distanceStr && (
          <View style={styles.distanceBadge}>
            <Ionicons name="location" size={10} color="#FFF" />
            <Text style={styles.distanceText}>{distanceStr}</Text>
          </View>
        )}
        {hasDelivery && (
          <View style={styles.deliveryBadge}>
            <Ionicons name="bicycle" size={10} color="#FFF" />
          </View>
        )}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
        
        <View style={styles.priceRow}>
          <Text style={styles.price}>{price?.toLocaleString('ru-RU')} ₽</Text>
          {oldPrice && (
            <Text style={styles.oldPrice}>{oldPrice.toLocaleString('ru-RU')}</Text>
          )}
        </View>

        {/* Store info - shown for search results */}
        {showStoreInfo && storeName && (
          <View style={styles.storeRow}>
            <Ionicons name="storefront-outline" size={12} color="#6B7280" />
            <Text style={styles.storeText} numberOfLines={1}>{storeName}</Text>
          </View>
        )}

        {showStoreInfo && storeStreet && (
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={12} color="#9CA3AF" />
            <Text style={styles.addressText} numberOfLines={1}>
              {storeStreet}{storeCity ? `, ${storeCity}` : ''}
            </Text>
          </View>
        )}

        {showEditButton && (
          <TouchableOpacity style={styles.editButton} onPress={onEdit}>
            <Ionicons name="create-outline" size={14} color="#4F46E5" />
            <Text style={styles.editText}>Изменить</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#F3F4F6',
    position: 'relative',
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
  },
  saleBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#EF4444',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  saleText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  distanceBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(79, 70, 229, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 3,
  },
  distanceText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600',
  },
  deliveryBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
  },
  info: {
    padding: 10,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
    lineHeight: 18,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 6,
    gap: 6,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },
  oldPrice: {
    fontSize: 12,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 4,
  },
  storeText: {
    fontSize: 12,
    color: '#6B7280',
    flex: 1,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 4,
  },
  addressText: {
    fontSize: 11,
    color: '#9CA3AF',
    flex: 1,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  editText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '500',
  },
});
