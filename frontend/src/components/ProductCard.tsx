import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product, SearchResult } from '../types';

interface Props {
  product: Product | SearchResult;
  onPress: () => void;
  showStoreInfo?: boolean;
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
  showEditButton = false,
  onEdit,
}) => {
  const isSearchResult = 'store_name' in product && 'store_id' in product && 'store_city' in product;
  const photo = isSearchResult ? (product as SearchResult).photo : (product as Product).photos?.[0];
  const price = isSearchResult ? (product as SearchResult).price : (product as Product).price;
  const oldPrice = isSearchResult ? (product as SearchResult).old_price : (product as Product).old_price;
  const storeName = isSearchResult ? (product as SearchResult).store_name : (product as Product).store_name;
  const storeCity = isSearchResult ? (product as SearchResult).store_city : undefined;
  const storeStreet = isSearchResult ? (product as SearchResult).store_address_street : undefined;
  const distance = isSearchResult ? (product as SearchResult).distance : (product as Product).distance;
  const hasDelivery = isSearchResult ? (product as SearchResult).has_delivery : false;
  const distanceStr = formatDistance(distance);
  const discount = oldPrice ? Math.round((1 - price / oldPrice) * 100) : 0;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      {/* Image */}
      <View style={styles.imageContainer}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="image-outline" size={32} color="#D1D5DB" />
          </View>
        )}
        
        {/* Badges */}
        {oldPrice ? (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>-{discount}%</Text>
          </View>
        ) : null}
        
        {distanceStr ? (
          <View style={styles.distanceBadge}>
            <Ionicons name="location" size={10} color="#FFF" />
            <Text style={styles.distanceText}>{distanceStr}</Text>
          </View>
        ) : null}
        
        {hasDelivery ? (
          <View style={styles.deliveryBadge}>
            <Ionicons name="bicycle" size={11} color="#FFF" />
          </View>
        ) : null}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>

        <View style={styles.priceBlock}>
          <Text style={styles.price}>{price?.toLocaleString('ru-RU')} ₽</Text>
          {oldPrice ? (
            <Text style={styles.oldPrice}>{oldPrice.toLocaleString('ru-RU')} ₽</Text>
          ) : null}
        </View>

        {/* Store info for search results */}
        {showStoreInfo && storeName ? (
          <View style={styles.storeInfoBlock}>
            <View style={styles.storeRow}>
              <Ionicons name="storefront-outline" size={12} color="#6B7280" />
              <Text style={styles.storeText} numberOfLines={1}>{storeName}</Text>
            </View>
            {storeStreet ? (
              <View style={styles.addressRow}>
                <Ionicons name="location-outline" size={11} color="#9CA3AF" />
                <Text style={styles.addressText} numberOfLines={1}>
                  {storeStreet}{storeCity ? `, ${storeCity}` : ''}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {showEditButton ? (
          <TouchableOpacity style={styles.editButton} onPress={onEdit}>
            <Ionicons name="create-outline" size={14} color="#4F46E5" />
            <Text style={styles.editText}>Изменить</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#F8F9FA',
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
    backgroundColor: '#F3F4F6',
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  discountText: {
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
    backgroundColor: 'rgba(79, 70, 229, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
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
    backgroundColor: 'rgba(16, 185, 129, 0.9)',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 10,
  },
  info: {
    padding: 12,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
    lineHeight: 18,
    minHeight: 36,
  },
  priceBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 6,
    gap: 6,
  },
  price: {
    fontSize: 17,
    fontWeight: '800',
    color: '#1F2937',
  },
  oldPrice: {
    fontSize: 12,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  storeInfoBlock: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  storeText: {
    fontSize: 12,
    color: '#6B7280',
    flex: 1,
    fontWeight: '500',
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
