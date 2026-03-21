// User types
export interface User {
  user_id: string;
  email: string;
  name: string;
  phone?: string;
  city?: string;
  district?: string;
  picture?: string;
  role: 'guest' | 'buyer' | 'store' | 'admin';
  email_verified?: boolean;
  phone_verified?: boolean;
  created_at: string;
}

// Category types
export interface Category {
  category_id: string;
  name: string;
  icon: string;
  slug: string;
  parent_id?: string;
  synonyms: string[];
}

// Store types
export interface StoreAddress {
  street: string;
  city: string;
  district?: string;
  postal_code?: string;
  lat?: number;
  lng?: number;
}

export interface WorkingHours {
  monday?: string;
  tuesday?: string;
  wednesday?: string;
  thursday?: string;
  friday?: string;
  saturday?: string;
  sunday?: string;
}

export interface Store {
  store_id: string;
  owner_id: string;
  name: string;
  description?: string;
  address: StoreAddress;
  phone: string;
  email?: string;
  website?: string;
  working_hours?: WorkingHours;
  payment_methods: string[];
  has_delivery: boolean;
  delivery_radius?: number;
  categories: string[];
  photos: string[];
  status: 'pending' | 'verified' | 'blocked';
  rating: number;
  reviews_count: number;
  views_count: number;
  calls_count: number;
  created_at: string;
}

// Product types
export type ProductStatus = 'in_stock' | 'low_stock' | 'on_order' | 'coming_soon' | 'out_of_stock';

export interface Product {
  product_id: string;
  store_id: string;
  store_name?: string;
  name: string;
  description?: string;
  category_id: string;
  price: number;
  old_price?: number;
  quantity?: number;
  quantity_text?: string;
  status: ProductStatus;
  sku?: string;
  barcode?: string;
  brand?: string;
  manufacturer?: string;
  characteristics?: Record<string, any>;
  photos: string[];
  video_url?: string;
  expiry_date?: string;
  views_count: number;
  likes_count: number;
  created_at: string;
  is_promoted: boolean;
  promotion_type?: string;
  distance?: number | null;
}

export interface SearchResult {
  product_id: string;
  name: string;
  description?: string;
  category_id: string;
  price: number;
  old_price?: number;
  photo?: string;
  brand?: string;
  // Store info
  store_id: string;
  store_name: string;
  store_city?: string;
  store_address_street?: string;
  store_rating: number;
  store_phone?: string;
  has_delivery: boolean;
  // Distance and status
  distance?: number | null;
  status?: string;
  quantity_text?: string;
}

export interface NearbyStore {
  store: Store;
  distance: number | null;
  products_count: number;
}

export interface ProductInStore {
  store_id: string;
  store_name: string;
  store_address: StoreAddress;
  store_phone: string;
  store_rating: number;
  price: number;
  status: ProductStatus;
  quantity_text?: string;
  distance?: number;
  updated_at?: string;
  has_delivery: boolean;
  is_open_now: boolean;
}

// Review types
export interface Review {
  review_id: string;
  user_id: string;
  user_name: string;
  store_id: string;
  rating: number;
  text?: string;
  photos: string[];
  created_at: string;
  is_verified_purchase: boolean;
}

// Subscription types
export interface Subscription {
  subscription_id: string;
  user_id: string;
  product_name: string;
  category_id?: string;
  max_price?: number;
  created_at: string;
}

// Notification types
export interface Notification {
  notification_id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  data?: Record<string, any>;
  created_at: string;
}

// Promotion types
export interface Promotion {
  promotion_id: string;
  store_id: string;
  product_id: string;
  promotion_type: string;
  description?: string;
  start_date: string;
  end_date: string;
}
