import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminAPI } from '../../src/utils/api';

interface AdminReview {
  review_id: string;
  store_id: string;
  store_name: string;
  user_id: string;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export default function AdminReviewsScreen() {
  const router = useRouter();
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    try {
      const res = await adminAPI.getReviews({ limit: 50 });
      setReviews(res.data);
    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleDelete = (review: AdminReview) => {
    Alert.alert(
      'Удалить отзыв?',
      `Отзыв от ${review.user_name} для "${review.store_name}"`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(review.review_id);
            try {
              await adminAPI.deleteReview(review.review_id);
              setReviews(prev => prev.filter(r => r.review_id !== review.review_id));
            } catch (error) {
              Alert.alert('Ошибка', 'Не удалось удалить отзыв');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins} мин назад`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} ч назад`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} дн назад`;
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  };

  const renderStars = (rating: number) => {
    return (
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Ionicons
            key={star}
            name={star <= rating ? 'star' : 'star-outline'}
            size={14}
            color={star <= rating ? '#F59E0B' : '#D1D5DB'}
          />
        ))}
      </View>
    );
  };

  const renderReview = ({ item }: { item: AdminReview }) => {
    const isDeleting = deletingId === item.review_id;

    return (
      <View style={styles.reviewCard}>
        <View style={styles.reviewHeader}>
          <View style={styles.reviewUser}>
            <View style={styles.userAvatar}>
              <Text style={styles.userAvatarText}>
                {item.user_name?.charAt(0)?.toUpperCase() || '?'}
              </Text>
            </View>
            <View>
              <Text style={styles.userName}>{item.user_name}</Text>
              <Text style={styles.reviewDate}>{formatDate(item.created_at)}</Text>
            </View>
          </View>
          {renderStars(item.rating)}
        </View>

        <TouchableOpacity
          style={styles.storeLink}
          onPress={() => router.push(`/store/${item.store_id}`)}
        >
          <Ionicons name="storefront-outline" size={14} color="#4F46E5" />
          <Text style={styles.storeLinkText}>{item.store_name}</Text>
          <Ionicons name="chevron-forward" size={14} color="#9CA3AF" />
        </TouchableOpacity>

        {item.comment ? (
          <Text style={styles.reviewComment}>{item.comment}</Text>
        ) : (
          <Text style={styles.noComment}>Без комментария</Text>
        )}

        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDelete(item)}
          disabled={isDeleting}
        >
          {isDeleting ? (
            <ActivityIndicator size="small" color="#EF4444" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={16} color="#EF4444" />
              <Text style={styles.deleteBtnText}>Удалить отзыв</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Отзывы</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{reviews.length}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : (
        <FlatList
          data={reviews}
          renderItem={renderReview}
          keyExtractor={(item) => item.review_id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadReviews(); }} colors={['#4F46E5']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>Нет отзывов</Text>
              <Text style={styles.emptyText}>Здесь будут все отзывы пользователей</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: '#1F2937', textAlign: 'center' },
  countBadge: {
    backgroundColor: '#EEF2FF', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12,
  },
  countText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  listContent: { padding: 16 },
  // Review Card
  reviewCard: {
    backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  reviewHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  reviewUser: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  userAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#EEF2FF',
    alignItems: 'center', justifyContent: 'center',
  },
  userAvatarText: { fontSize: 16, fontWeight: '700', color: '#4F46E5' },
  userName: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  reviewDate: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  starsRow: { flexDirection: 'row', gap: 2 },
  storeLink: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F9FAFB', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 10, marginTop: 12,
  },
  storeLinkText: { flex: 1, fontSize: 13, color: '#4F46E5', fontWeight: '500' },
  reviewComment: { fontSize: 14, color: '#374151', lineHeight: 20, marginTop: 12 },
  noComment: { fontSize: 13, color: '#9CA3AF', fontStyle: 'italic', marginTop: 12 },
  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 14, paddingVertical: 10, backgroundColor: '#FEF2F2', borderRadius: 10,
  },
  deleteBtnText: { color: '#EF4444', fontSize: 13, fontWeight: '600' },
  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 64 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#4B5563', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', marginTop: 4 },
});
