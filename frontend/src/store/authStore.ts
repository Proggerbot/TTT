import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { authAPI } from '../utils/api';

const SAVED_ACCOUNTS_KEY = 'saved_accounts';
const ACTIVE_ACCOUNT_KEY = 'active_account_id';

export interface SavedAccount {
  user_id: string;
  email: string;
  name: string;
  token: string;
  picture?: string;
  role?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  savedAccounts: SavedAccount[];
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; name: string; phone?: string }) => Promise<void>;
  googleLogin: (sessionId: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  updateProfile: (data: any) => Promise<void>;
  setUser: (user: User | null) => void;
  switchAccount: (accountId: string) => Promise<void>;
  removeAccount: (accountId: string) => Promise<void>;
  loadSavedAccounts: () => Promise<void>;
}

async function getSavedAccounts(): Promise<SavedAccount[]> {
  try {
    const data = await AsyncStorage.getItem(SAVED_ACCOUNTS_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

async function setSavedAccounts(accounts: SavedAccount[]): Promise<void> {
  await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
}

async function saveAccountToList(user: User, token: string): Promise<SavedAccount[]> {
  const accounts = await getSavedAccounts();
  
  // Check if already saved (update token if so)
  const existingIndex = accounts.findIndex(a => a.user_id === user.user_id);
  
  const account: SavedAccount = {
    user_id: user.user_id,
    email: user.email,
    name: user.name,
    token,
    picture: user.picture,
    role: user.role,
  };
  
  if (existingIndex >= 0) {
    accounts[existingIndex] = account;
  } else {
    // Limit to 3 accounts
    if (accounts.length >= 3) {
      throw new Error('Максимум 3 аккаунта. Удалите один из существующих.');
    }
    accounts.push(account);
  }
  
  await setSavedAccounts(accounts);
  await AsyncStorage.setItem(ACTIVE_ACCOUNT_KEY, user.user_id);
  return accounts;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
  savedAccounts: [],

  loadSavedAccounts: async () => {
    const accounts = await getSavedAccounts();
    set({ savedAccounts: accounts });
  },

  login: async (email: string, password: string) => {
    try {
      const response = await authAPI.login({ email, password });
      const { user, token } = response.data;
      
      await AsyncStorage.setItem('auth_token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));
      
      // Save to multi-account list
      const accounts = await saveAccountToList(user, token);
      
      set({ user, token, isAuthenticated: true, savedAccounts: accounts });
    } catch (error: any) {
      const msg = error.message || error.response?.data?.detail || 'Login failed';
      throw new Error(msg);
    }
  },

  register: async (data) => {
    try {
      const response = await authAPI.register(data);
      const { user, token } = response.data;
      
      await AsyncStorage.setItem('auth_token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));
      
      // Save to multi-account list
      const accounts = await saveAccountToList(user, token);
      
      set({ user, token, isAuthenticated: true, savedAccounts: accounts });
    } catch (error: any) {
      const msg = error.message || error.response?.data?.detail || 'Registration failed';
      throw new Error(msg);
    }
  },

  googleLogin: async (sessionId: string) => {
    try {
      const response = await authAPI.googleSession(sessionId);
      const { user, token } = response.data;
      
      await AsyncStorage.setItem('auth_token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));
      
      // Save to multi-account list
      const accounts = await saveAccountToList(user, token);
      
      set({ user, token, isAuthenticated: true, savedAccounts: accounts });
    } catch (error: any) {
      const msg = error.message || error.response?.data?.detail || 'Google login failed';
      throw new Error(msg);
    }
  },

  logout: async () => {
    try {
      await authAPI.logout();
    } catch (e) {
      // Ignore logout errors
    }
    
    const currentUser = get().user;
    
    // Remove from saved accounts
    if (currentUser) {
      const accounts = await getSavedAccounts();
      const filtered = accounts.filter(a => a.user_id !== currentUser.user_id);
      await setSavedAccounts(filtered);
      set({ savedAccounts: filtered });
    }
    
    await AsyncStorage.removeItem('auth_token');
    await AsyncStorage.removeItem('user');
    await AsyncStorage.removeItem(ACTIVE_ACCOUNT_KEY);
    
    // If there are other saved accounts, switch to the first one
    const remaining = get().savedAccounts;
    if (remaining.length > 0) {
      await get().switchAccount(remaining[0].user_id);
      return;
    }
    
    set({ user: null, token: null, isAuthenticated: false });
  },

  checkAuth: async () => {
    set({ isLoading: true });
    try {
      // Load saved accounts
      const accounts = await getSavedAccounts();
      set({ savedAccounts: accounts });
      
      const token = await AsyncStorage.getItem('auth_token');
      if (token) {
        const response = await authAPI.me();
        const user = response.data;
        
        // Update saved account with fresh data
        const existingIndex = accounts.findIndex(a => a.user_id === user.user_id);
        if (existingIndex >= 0) {
          accounts[existingIndex] = {
            ...accounts[existingIndex],
            name: user.name,
            email: user.email,
            picture: user.picture,
            role: user.role,
            token,
          };
          await setSavedAccounts(accounts);
          set({ savedAccounts: accounts });
        }
        
        set({ user, token, isAuthenticated: true });
      } else {
        set({ user: null, token: null, isAuthenticated: false });
      }
    } catch (error) {
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user');
      set({ user: null, token: null, isAuthenticated: false });
    } finally {
      set({ isLoading: false });
    }
  },

  switchAccount: async (accountId: string) => {
    const accounts = await getSavedAccounts();
    const target = accounts.find(a => a.user_id === accountId);
    
    if (!target) {
      throw new Error('Аккаунт не найден');
    }
    
    // Update current account's token in saved list before switching
    const currentUser = get().user;
    const currentToken = get().token;
    if (currentUser && currentToken) {
      const idx = accounts.findIndex(a => a.user_id === currentUser.user_id);
      if (idx >= 0) {
        accounts[idx].token = currentToken;
        accounts[idx].name = currentUser.name;
        accounts[idx].email = currentUser.email;
        accounts[idx].picture = currentUser.picture;
        accounts[idx].role = currentUser.role;
      }
      await setSavedAccounts(accounts);
    }
    
    // Set new active token
    await AsyncStorage.setItem('auth_token', target.token);
    await AsyncStorage.setItem(ACTIVE_ACCOUNT_KEY, accountId);
    
    set({ isLoading: true });
    
    try {
      // Verify the token is still valid
      const response = await authAPI.me();
      const user = response.data;
      
      await AsyncStorage.setItem('user', JSON.stringify(user));
      
      // Update saved account
      const targetIdx = accounts.findIndex(a => a.user_id === accountId);
      if (targetIdx >= 0) {
        accounts[targetIdx] = {
          ...accounts[targetIdx],
          name: user.name,
          email: user.email,
          picture: user.picture,
          role: user.role,
        };
        await setSavedAccounts(accounts);
      }
      
      set({ user, token: target.token, isAuthenticated: true, savedAccounts: accounts, isLoading: false });
    } catch (error) {
      // Token expired, remove this account
      const filtered = accounts.filter(a => a.user_id !== accountId);
      await setSavedAccounts(filtered);
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user');
      set({ user: null, token: null, isAuthenticated: false, savedAccounts: filtered, isLoading: false });
      throw new Error('Сессия истекла. Войдите заново.');
    }
  },

  removeAccount: async (accountId: string) => {
    const accounts = await getSavedAccounts();
    const currentUser = get().user;
    
    const filtered = accounts.filter(a => a.user_id !== accountId);
    await setSavedAccounts(filtered);
    set({ savedAccounts: filtered });
    
    // If removing the active account, switch or logout
    if (currentUser && currentUser.user_id === accountId) {
      if (filtered.length > 0) {
        await get().switchAccount(filtered[0].user_id);
      } else {
        await AsyncStorage.removeItem('auth_token');
        await AsyncStorage.removeItem('user');
        set({ user: null, token: null, isAuthenticated: false });
      }
    }
  },

  updateProfile: async (data) => {
    try {
      const response = await authAPI.updateProfile(data);
      const user = response.data;
      await AsyncStorage.setItem('user', JSON.stringify(user));
      
      // Update saved account
      const accounts = await getSavedAccounts();
      const idx = accounts.findIndex(a => a.user_id === user.user_id);
      if (idx >= 0) {
        accounts[idx].name = user.name;
        accounts[idx].email = user.email;
        accounts[idx].picture = user.picture;
        accounts[idx].role = user.role;
        await setSavedAccounts(accounts);
        set({ savedAccounts: accounts });
      }
      
      set({ user });
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Update failed');
    }
  },

  setUser: (user) => set({ user, isAuthenticated: !!user }),
}));
