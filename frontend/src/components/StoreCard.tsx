import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Store } from '../types';

interface Props {
  store: Store;
  onPress: () => void;
  distance?: number | null;
}

const formatDistance = (km: number | null | undefined): string | null => {
  if (km === null || km === undefined) return null;
  if (km < 1) return `${Math.round(km * 1000)} м`;
  if (km < 10) return `${km.toFixed(1)} км`;
  return `${Math.round(km)} км`;
};

export const StoreCard: React.FC<Props> = ({ store, onPress, distance }) => {
  const photo = store.photos?.[0];
  const distanceStr = formatDistance(distance);

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.imageContainer}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.image} />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="storefront" size={28} color="#C4B5FD" />
          </View>
        )}
        {store.status === 'verified' && (
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={16} color="#10B981" />
          </View>
        )}
      </View>

      <View style={styles.info}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>{store.name}</Text>
          {distanceStr && (
            <View style={styles.distanceBadge}>
              <Text style={styles.distanceText}>{distanceStr}</Text>
            </View>
          )}
        </View>

        <View style={styles.ratingRow}>
          <Ionicons name="star" size={13} color="#F59E0B" />
          <Text style={styles.rating}>{store.rating.toFixed(1)}</Text>
          <Text style={styles.reviews}>({store.reviews_count})</Text>
        </View>

        <View style={styles.addressRow}>
          <Ionicons name="location-outline" size={13} color="#9CA3AF" />
          <Text style={styles.address} numberOfLines={1}>
            {store.address.street}, {store.address.city}
          </Text>
        </View>

        <View style={styles.tagsRow}>
          {store.has_delivery && (
            <View style={styles.tag}>
              <Ionicons name="bicycle-outline" size={11} color="#4F46E5" />
              <Text style={styles.tagText}>Доставка</Text>
            </View>
          )}
          {store.payment_methods.includes('card') && (
            <View style={styles.tag}>
              <Ionicons name="card-outline" size={11} color="#4F46E5" />
              <Text style={styles.tagText}>Карта</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    overflow: 'hidden',
    flexDirection: 'row',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 10,
  },
  imageContainer: {
    width: 96,
    height: 96,
    backgroundColor: '#F3F4F6',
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
    backgroundColor: '#EEF2FF',
  },
  verifiedBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 1,
  },
  info: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
  },
  distanceBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4F46E5',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  rating: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
  },
  reviews: {
    fontSize: 11,
    color: '#9CA3AF',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  address: {
    fontSize: 12,
    color: '#6B7280',
    flex: 1,
  },
  tagsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 3,
  },
  tagText: {
    fontSize: 10,
    color: '#4F46E5',
    fontWeight: '500',
  },
});
