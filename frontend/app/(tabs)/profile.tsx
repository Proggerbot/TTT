import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore, SavedAccount } from '../../src/store/authStore';
import { storesAPI, subscriptionsAPI, notificationsAPI } from '../../src/utils/api';
import { Store, Subscription, Notification as NotificationType } from '../../src/types';

const MAX_ACCOUNTS = 3;

export default function ProfileScreen() {
  const router = useRouter();
  const { 
    user, isAuthenticated, isLoading: authLoading, 
    logout, savedAccounts, switchAccount, removeAccount, loadSavedAccounts 
  } = useAuthStore();
  const [store, setStore] = useState<Store | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [notifications, setNotifications] = useState<NotificationType[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [showAccountPicker, setShowAccountPicker] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      await loadSavedAccounts();
      if (user?.role === 'store') {
        const storeRes = await storesAPI.getMy();
        setStore(storeRes.data);
      }
      const [subsRes, notifsRes] = await Promise.all([
        subscriptionsAPI.getAll(),
        notificationsAPI.getAll({ unread_only: false, limit: 10 }),
      ]);
      setSubscriptions(subsRes.data);
      setNotifications(notifsRes.data);
      setUnreadCount(notifsRes.data.filter((n: NotificationType) => !n.read).length);
    } catch (error) {
      console.error('Error loading profile data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    if (!authLoading) {
      loadData();
    }
  }, [loadData, authLoading]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleLogout = () => {
    Alert.alert('Выход', 'Вы уверены, что хотите выйти из этого аккаунта?', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Выйти', style: 'destructive', onPress: logout },
    ]);
  };

  const handleSwitchAccount = async (account: SavedAccount) => {
    if (account.user_id === user?.user_id) return;
    
    setSwitching(true);
    setShowAccountPicker(false);
    try {
      await switchAccount(account.user_id);
      // Reset local state to reload
      setStore(null);
      setSubscriptions([]);
      setNotifications([]);
      setUnreadCount(0);
      setLoading(true);
      // Data will reload via useEffect
    } catch (error: any) {
      Alert.alert('Ошибка', error.message || 'Не удалось переключить аккаунт');
    } finally {
      setSwitching(false);
    }
  };

  const handleRemoveAccount = (account: SavedAccount) => {
    if (account.user_id === user?.user_id) {
      Alert.alert('Ошибка', 'Нельзя удалить активный аккаунт. Сначала переключитесь на другой.');
      return;
    }
    
    Alert.alert(
      'Удалить аккаунт',
      `Удалить ${account.name} (${account.email}) из списка быстрого доступа?`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => removeAccount(account.user_id),
        },
      ]
    );
  };

  const handleAddAccount = () => {
    if (savedAccounts.length >= MAX_ACCOUNTS) {
      Alert.alert('Лимит', `Максимум ${MAX_ACCOUNTS} аккаунта. Удалите один из существующих.`);
      return;
    }
    setShowAccountPicker(false);
    router.push('/login');
  };

  const otherAccounts = savedAccounts.filter(a => a.user_id !== user?.user_id);
  const canAddMore = savedAccounts.length < MAX_ACCOUNTS;

  if (authLoading || switching) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          {switching && <Text style={styles.switchingText}>Переключение аккаунта...</Text>}
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>Профиль</Text>
        </View>
        <View style={styles.authPrompt}>
          <Ionicons name="person-circle-outline" size={80} color="#D1D5DB" />
          <Text style={styles.authTitle}>Войдите в аккаунт</Text>
          <Text style={styles.authText}>
            Чтобы сохранять избранное, подписываться на товары и оставлять отзывы
          </Text>
          <TouchableOpacity style={styles.loginButton} onPress={() => router.push('/login')}>
            <Text style={styles.loginButtonText}>Войти</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.registerButton} onPress={() => router.push('/register')}>
            <Text style={styles.registerButtonText}>Зарегистрироваться</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Account Switcher Component
  const AccountSwitcher = () => (
    <View style={styles.accountSwitcher}>
      {/* Current Account */}
      <TouchableOpacity
        style={styles.currentAccount}
        onPress={() => setShowAccountPicker(!showAccountPicker)}
        activeOpacity={0.7}
      >
        <View style={styles.accountRow}>
          {user?.picture ? (
            <Image source={{ uri: user.picture }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={28} color="#9CA3AF" />
            </View>
          )}
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
            {user?.role === 'store' && (
              <View style={styles.roleBadge}>
                <Ionicons name="storefront" size={12} color="#4F46E5" />
                <Text style={styles.roleText}>Магазин</Text>
              </View>
            )}
          </View>
          <View style={styles.switcherArrow}>
            <Ionicons 
              name={showAccountPicker ? 'chevron-up' : 'chevron-down'} 
              size={20} 
              color="#6B7280" 
            />
            {savedAccounts.length > 1 && (
              <View style={styles.accountCountBadge}>
                <Text style={styles.accountCountText}>{savedAccounts.length}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>

      {/* Dropdown with other accounts */}
      {showAccountPicker && (
        <View style={styles.accountDropdown}>
          {otherAccounts.map((account) => (
            <View key={account.user_id} style={styles.otherAccountRow}>
              <TouchableOpacity
                style={styles.otherAccountInfo}
                onPress={() => handleSwitchAccount(account)}
                activeOpacity={0.6}
              >
                {account.picture ? (
                  <Image source={{ uri: account.picture }} style={styles.smallAvatar} />
                ) : (
                  <View style={styles.smallAvatarPlaceholder}>
                    <Ionicons name="person" size={18} color="#9CA3AF" />
                  </View>
                )}
                <View style={styles.otherAccountDetails}>
                  <Text style={styles.otherAccountName}>{account.name}</Text>
                  <Text style={styles.otherAccountEmail}>{account.email}</Text>
                </View>
                {account.role === 'store' && (
                  <View style={styles.miniRoleBadge}>
                    <Ionicons name="storefront" size={10} color="#4F46E5" />
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.removeAccountButton}
                onPress={() => handleRemoveAccount(account)}
              >
                <Ionicons name="close-circle" size={22} color="#D1D5DB" />
              </TouchableOpacity>
            </View>
          ))}

          {/* Add Account Button */}
          {canAddMore && (
            <TouchableOpacity 
              style={styles.addAccountButton} 
              onPress={handleAddAccount}
            >
              <View style={styles.addAccountIcon}>
                <Ionicons name="add" size={20} color="#4F46E5" />
              </View>
              <Text style={styles.addAccountText}>
                Добавить аккаунт ({savedAccounts.length}/{MAX_ACCOUNTS})
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );

  // Store Panel
  if (user?.role === 'store' && store) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#4F46E5']} />
          }
        >
          <AccountSwitcher />

          {/* Verification Banner for Store Owner */}
          {(!user?.email_verified || !user?.phone_verified) && (
            <TouchableOpacity
              style={styles.verificationBanner}
              onPress={() => router.push('/verify')}
              activeOpacity={0.8}
            >
              <View style={styles.verificationIcon}>
                <Ionicons name="shield-checkmark" size={24} color="#F59E0B" />
              </View>
              <View style={styles.verificationInfo}>
                <Text style={styles.verificationTitle}>Подтвердите аккаунт</Text>
                <Text style={styles.verificationText}>
                  {!user?.email_verified && !user?.phone_verified 
                    ? 'Email и телефон не подтверждены'
                    : !user?.email_verified 
                      ? 'Email не подтверждён'
                      : 'Телефон не подтверждён'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#F59E0B" />
            </TouchableOpacity>
          )}

          <View style={styles.storeHeader}>
            <View style={styles.storeInfoBlock}>
              <Ionicons name="storefront" size={48} color="#4F46E5" />
              <View style={styles.storeDetails}>
                <Text style={styles.storeName}>{store.name}</Text>
                <View style={styles.statusBadge}>
                  <View style={[
                    styles.statusDot,
                    { backgroundColor: store.status === 'verified' ? '#10B981' : store.status === 'pending' ? '#F59E0B' : '#EF4444' }
                  ]} />
                  <Text style={styles.statusText}>
                    {store.status === 'verified' ? 'Верифицирован' : store.status === 'pending' ? 'На модерации' : 'Заблокирован'}
                  </Text>
                </View>
              </View>
            </View>
            
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{store.views_count}</Text>
                <Text style={styles.statLabel}>Просмотры</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{store.calls_count}</Text>
                <Text style={styles.statLabel}>Звонки</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{store.rating.toFixed(1)}</Text>
                <Text style={styles.statLabel}>Рейтинг</Text>
              </View>
            </View>
          </View>

          <View style={styles.menuSection}>
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/store-panel/products')}>
              <Ionicons name="cube" size={24} color="#4F46E5" />
              <Text style={styles.menuText}>Мои товары</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/store-panel/add-product')}>
              <Ionicons name="add-circle" size={24} color="#10B981" />
              <Text style={styles.menuText}>Добавить товар</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/store-panel/promotions')}>
              <Ionicons name="pricetag" size={24} color="#F59E0B" />
              <Text style={styles.menuText}>Акции</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/store-panel/profile')}>
              <Ionicons name="settings" size={24} color="#6B7280" />
              <Text style={styles.menuText}>Настройки магазина</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            <Text style={styles.logoutText}>Выйти</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Buyer Profile
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#4F46E5']} />
        }
      >
        <AccountSwitcher />

        {/* Verification Banner */}
        {(!user?.email_verified || !user?.phone_verified) && (
          <TouchableOpacity
            style={styles.verificationBanner}
            onPress={() => router.push('/verify')}
            activeOpacity={0.8}
          >
            <View style={styles.verificationIcon}>
              <Ionicons name="shield-checkmark" size={24} color="#F59E0B" />
            </View>
            <View style={styles.verificationInfo}>
              <Text style={styles.verificationTitle}>Подтвердите аккаунт</Text>
              <Text style={styles.verificationText}>
                {!user?.email_verified && !user?.phone_verified 
                  ? 'Email и телефон не подтверждены'
                  : !user?.email_verified 
                    ? 'Email не подтверждён'
                    : 'Телефон не подтверждён'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#F59E0B" />
          </TouchableOpacity>
        )}

        {/* Menu */}
        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/profile/subscriptions')}>
            <Ionicons name="notifications" size={24} color="#4F46E5" />
            <Text style={styles.menuText}>Подписки на товары</Text>
            {subscriptions.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{subscriptions.length}</Text>
              </View>
            )}
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/profile/favorite-stores')}>
            <Ionicons name="heart" size={24} color="#EF4444" />
            <Text style={styles.menuText}>Избранные магазины</Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/profile/history')}>
            <Ionicons name="time" size={24} color="#6B7280" />
            <Text style={styles.menuText}>История поиска</Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/profile/reviews')}>
            <Ionicons name="star" size={24} color="#F59E0B" />
            <Text style={styles.menuText}>Мои отзывы</Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/profile/notifications')}>
            <Ionicons name="mail" size={24} color="#10B981" />
            <Text style={styles.menuText}>Уведомления</Text>
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount}</Text>
              </View>
            )}
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/profile/settings')}>
            <Ionicons name="settings" size={24} color="#6B7280" />
            <Text style={styles.menuText}>Настройки профиля</Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Admin Link */}
        {user?.role === 'admin' && (
          <View style={styles.menuSection}>
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/admin')}>
              <Ionicons name="shield-checkmark" size={24} color="#EF4444" />
              <Text style={styles.menuText}>Админ-панель</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          <Text style={styles.logoutText}>Выйти</Text>
        </TouchableOpacity>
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
    gap: 12,
  },
  switchingText: {
    fontSize: 14,
    color: '#6B7280',
  },
  header: {
    padding: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  // Auth Prompt
  authPrompt: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  authTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
  },
  authText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  loginButton: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 24,
  },
  loginButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  registerButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    marginTop: 12,
  },
  registerButtonText: {
    color: '#4F46E5',
    fontSize: 16,
    fontWeight: '600',
  },
  // Account Switcher
  accountSwitcher: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  currentAccount: {
    padding: 16,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    marginLeft: 14,
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  userEmail: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 4,
    gap: 4,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4F46E5',
  },
  switcherArrow: {
    alignItems: 'center',
    gap: 4,
  },
  accountCountBadge: {
    backgroundColor: '#4F46E5',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountCountText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  // Account Dropdown
  accountDropdown: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingVertical: 8,
  },
  otherAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  otherAccountInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  smallAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  smallAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otherAccountDetails: {
    marginLeft: 12,
    flex: 1,
  },
  otherAccountName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1F2937',
  },
  otherAccountEmail: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 1,
  },
  miniRoleBadge: {
    backgroundColor: '#EEF2FF',
    borderRadius: 6,
    padding: 4,
    marginRight: 8,
  },
  removeAccountButton: {
    padding: 6,
  },
  addAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  addAccountIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addAccountText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#4F46E5',
  },
  // Store
  storeHeader: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  storeInfoBlock: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storeDetails: {
    marginLeft: 16,
    flex: 1,
  },
  storeName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 13,
    color: '#6B7280',
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  // Menu
  menuSection: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuText: {
    flex: 1,
    fontSize: 15,
    color: '#1F2937',
    marginLeft: 12,
  },
  badge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 8,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#FFF',
    borderRadius: 16,
    gap: 8,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#EF4444',
  },
  // Verification Banner
  verificationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  verificationIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verificationInfo: {
    flex: 1,
    marginLeft: 12,
  },
  verificationTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#92400E',
  },
  verificationText: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
  },
});
