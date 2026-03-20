import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminAPI } from '../../src/utils/api';

interface DashboardData {
  metrics: {
    stores: { total: number; verified: number; pending: number; blocked: number };
    users: { total: number; active_24h: number };
    products: { total: number };
    searches: { today: number };
  };
  charts: {
    store_registrations: { date: string; day: string; count: number }[];
    search_queries: { date: string; day: string; count: number }[];
  };
  recent_stores: { store_id: string; name: string; status: string; city: string; created_at: string }[];
  recent_reports: { report_id: string; product_name: string; store_name: string; is_available: boolean; created_at: string }[];
  recent_reviews: { review_id: string; store_name: string; rating: number; comment: string; user_name: string; created_at: string }[];
}

// Simple bar chart component
const BarChart = ({ data, color, label }: { data: { date: string; count: number }[]; color: string; label: string }) => {
  const maxVal = Math.max(...data.map(d => d.count), 1);
  
  return (
    <View style={chartStyles.container}>
      <Text style={chartStyles.label}>{label}</Text>
      <View style={chartStyles.barsRow}>
        {data.map((item, i) => (
          <View key={i} style={chartStyles.barColumn}>
            <Text style={chartStyles.barValue}>{item.count}</Text>
            <View style={chartStyles.barTrack}>
              <View
                style={[
                  chartStyles.barFill,
                  {
                    height: `${Math.max((item.count / maxVal) * 100, 4)}%`,
                    backgroundColor: color,
                  },
                ]}
              />
            </View>
            <Text style={chartStyles.barLabel}>{item.date}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const chartStyles = StyleSheet.create({
  container: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 16 },
  label: { fontSize: 15, fontWeight: '600', color: '#1F2937', marginBottom: 16 },
  barsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 140 },
  barColumn: { flex: 1, alignItems: 'center', gap: 4 },
  barValue: { fontSize: 11, fontWeight: '600', color: '#6B7280' },
  barTrack: { width: 28, height: 100, backgroundColor: '#F3F4F6', borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: 8 },
  barLabel: { fontSize: 10, color: '#9CA3AF', fontWeight: '500' },
});

export default function AdminDashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await adminAPI.getDashboard();
      setData(res.data);
    } catch (error: any) {
      console.error('Dashboard error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'только что';
    if (mins < 60) return `${mins} мин назад`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} ч назад`;
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'verified': return '#10B981';
      case 'pending': return '#F59E0B';
      case 'blocked': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'verified': return 'Активен';
      case 'pending': return 'На модерации';
      case 'blocked': return 'Заблокирован';
      default: return status;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Загрузка дашборда...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!data) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={64} color="#EF4444" />
          <Text style={styles.errorText}>Ошибка загрузки. Только для администраторов.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadData}>
            <Text style={styles.retryText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const m = data.metrics;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Админ-панель</Text>
        <TouchableOpacity onPress={loadData} style={styles.refreshBtn}>
          <Ionicons name="refresh" size={22} color="#4F46E5" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} colors={['#4F46E5']} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Metric Cards */}
        <View style={styles.metricsGrid}>
          {/* Stores */}
          <View style={[styles.metricCard, { borderLeftColor: '#4F46E5' }]}>
            <View style={styles.metricHeader}>
              <Ionicons name="storefront" size={22} color="#4F46E5" />
              <Text style={styles.metricValue}>{m.stores.total}</Text>
            </View>
            <Text style={styles.metricLabel}>Всего магазинов</Text>
            <View style={styles.metricDetails}>
              <View style={styles.metricDetailRow}>
                <View style={[styles.detailDot, { backgroundColor: '#10B981' }]} />
                <Text style={styles.detailText}>Активных: {m.stores.verified}</Text>
              </View>
              <View style={styles.metricDetailRow}>
                <View style={[styles.detailDot, { backgroundColor: '#F59E0B' }]} />
                <Text style={styles.detailText}>На модерации: {m.stores.pending}</Text>
              </View>
              <View style={styles.metricDetailRow}>
                <View style={[styles.detailDot, { backgroundColor: '#EF4444' }]} />
                <Text style={styles.detailText}>Заблокировано: {m.stores.blocked}</Text>
              </View>
            </View>
          </View>

          {/* Users */}
          <View style={[styles.metricCard, { borderLeftColor: '#10B981' }]}>
            <View style={styles.metricHeader}>
              <Ionicons name="people" size={22} color="#10B981" />
              <Text style={styles.metricValue}>{m.users.total}</Text>
            </View>
            <Text style={styles.metricLabel}>Всего пользователей</Text>
            <View style={styles.metricDetails}>
              <View style={styles.metricDetailRow}>
                <Ionicons name="pulse" size={14} color="#10B981" />
                <Text style={styles.detailText}>Активных за 24ч: {m.users.active_24h}</Text>
              </View>
            </View>
          </View>

          {/* Products */}
          <View style={[styles.metricCard, { borderLeftColor: '#F59E0B' }]}>
            <View style={styles.metricHeader}>
              <Ionicons name="cube" size={22} color="#F59E0B" />
              <Text style={styles.metricValue}>{m.products.total}</Text>
            </View>
            <Text style={styles.metricLabel}>Товаров в системе</Text>
          </View>

          {/* Searches */}
          <View style={[styles.metricCard, { borderLeftColor: '#8B5CF6' }]}>
            <View style={styles.metricHeader}>
              <Ionicons name="search" size={22} color="#8B5CF6" />
              <Text style={styles.metricValue}>{m.searches.today}</Text>
            </View>
            <Text style={styles.metricLabel}>Поисков за сегодня</Text>
          </View>
        </View>

        {/* Charts */}
        <BarChart
          data={data.charts.store_registrations}
          color="#4F46E5"
          label="Регистрации магазинов (7 дней)"
        />
        <BarChart
          data={data.charts.search_queries}
          color="#8B5CF6"
          label="Поисковые запросы (7 дней)"
        />

        {/* Recent Stores */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="storefront-outline" size={20} color="#4F46E5" />
            <Text style={styles.sectionTitle}>Последние магазины</Text>
          </View>
          {data.recent_stores.length === 0 ? (
            <Text style={styles.emptyText}>Нет данных</Text>
          ) : (
            data.recent_stores.map((store, i) => (
              <TouchableOpacity
                key={store.store_id || i}
                style={styles.listItem}
                onPress={() => router.push(`/store/${store.store_id}`)}
              >
                <View style={styles.listItemMain}>
                  <Text style={styles.listItemTitle} numberOfLines={1}>{store.name}</Text>
                  <Text style={styles.listItemSub}>
                    {store.city} · {formatDate(store.created_at)}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(store.status) + '20' }]}>
                  <View style={[styles.statusDot, { backgroundColor: getStatusColor(store.status) }]} />
                  <Text style={[styles.statusText, { color: getStatusColor(store.status) }]}>
                    {getStatusLabel(store.status)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Recent Reports */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="flag-outline" size={20} color="#EF4444" />
            <Text style={styles.sectionTitle}>Последние жалобы</Text>
          </View>
          {data.recent_reports.length === 0 ? (
            <Text style={styles.emptyText}>Нет жалоб</Text>
          ) : (
            data.recent_reports.map((report, i) => (
              <View key={report.report_id || i} style={styles.listItem}>
                <View style={styles.listItemMain}>
                  <Text style={styles.listItemTitle} numberOfLines={1}>
                    {report.product_name}
                  </Text>
                  <Text style={styles.listItemSub}>
                    {report.store_name} · {formatDate(report.created_at)}
                  </Text>
                </View>
                <View style={[styles.reportBadge, { backgroundColor: report.is_available ? '#10B98120' : '#EF444420' }]}>
                  <Ionicons
                    name={report.is_available ? 'checkmark-circle' : 'close-circle'}
                    size={16}
                    color={report.is_available ? '#10B981' : '#EF4444'}
                  />
                </View>
              </View>
            ))
          )}
        </View>

        {/* Recent Reviews */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="chatbubbles-outline" size={20} color="#F59E0B" />
            <Text style={styles.sectionTitle}>Последние отзывы</Text>
          </View>
          {data.recent_reviews.length === 0 ? (
            <Text style={styles.emptyText}>Нет отзывов</Text>
          ) : (
            data.recent_reviews.map((review, i) => (
              <View key={review.review_id || i} style={styles.listItem}>
                <View style={styles.listItemMain}>
                  <Text style={styles.listItemTitle} numberOfLines={1}>
                    {review.store_name}
                  </Text>
                  {review.comment ? (
                    <Text style={styles.listItemSub} numberOfLines={1}>{review.comment}</Text>
                  ) : null}
                  <Text style={styles.listItemMeta}>
                    {review.user_name} · {formatDate(review.created_at)}
                  </Text>
                </View>
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={14} color="#F59E0B" />
                  <Text style={styles.ratingText}>{review.rating}</Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="flash-outline" size={20} color="#4F46E5" />
            <Text style={styles.sectionTitle}>Быстрые действия</Text>
          </View>
          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/admin/moderation')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="shield-checkmark" size={28} color="#F59E0B" />
              </View>
              <Text style={styles.actionLabel}>Модерация</Text>
              {m.stores.pending > 0 && (
                <View style={styles.actionBadge}>
                  <Text style={styles.actionBadgeText}>{m.stores.pending}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/admin/reviews')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="chatbubbles" size={28} color="#F59E0B" />
              </View>
              <Text style={styles.actionLabel}>Отзывы</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: '#6B7280' },
  errorText: { fontSize: 15, color: '#EF4444', textAlign: 'center', paddingHorizontal: 32 },
  retryBtn: { backgroundColor: '#4F46E5', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 16 },
  retryText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  // Header
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  refreshBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  // Metrics
  metricsGrid: { gap: 12, marginBottom: 16 },
  metricCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, borderLeftWidth: 4 },
  metricHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metricValue: { fontSize: 32, fontWeight: '800', color: '#1F2937' },
  metricLabel: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  metricDetails: { marginTop: 12, gap: 6 },
  metricDetailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailDot: { width: 8, height: 8, borderRadius: 4 },
  detailText: { fontSize: 13, color: '#4B5563' },
  // Sections
  section: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  emptyText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', paddingVertical: 20 },
  // List Items
  listItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  listItemMain: { flex: 1 },
  listItemTitle: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  listItemSub: { fontSize: 12, color: '#6B7280', marginTop: 3 },
  listItemMeta: { fontSize: 11, color: '#9CA3AF', marginTop: 3 },
  // Status
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: '600' },
  // Report
  reportBadge: { padding: 8, borderRadius: 12 },
  // Rating
  ratingBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, gap: 4 },
  ratingText: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  // Quick Actions
  actionsGrid: { flexDirection: 'row', gap: 12 },
  actionCard: { flex: 1, backgroundColor: '#F9FAFB', borderRadius: 14, padding: 16, alignItems: 'center', position: 'relative' },
  actionIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  actionLabel: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  actionBadge: { position: 'absolute', top: 8, right: 8, backgroundColor: '#EF4444', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  actionBadgeText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
});
