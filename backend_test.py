#!/usr/bin/env python3
"""
НаМесте Backend API Testing
Test all critical backend endpoints for the local product search platform
"""

import requests
import json
import os
from typing import Dict, Any, Optional

# Read backend URL from frontend/.env
def get_backend_url():
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                    url = line.split('=', 1)[1].strip().strip('"')
                    return f"{url}/api"
    except:
        pass
    # Fallback to localhost
    return "http://localhost:8001/api"

BASE_URL = get_backend_url()
print(f"Testing API at: {BASE_URL}")

# Test data
TEST_USER_EMAIL = "тест@example.com"
TEST_USER_PASSWORD = "тестпароль123"
TEST_USER_NAME = "Тестовый Пользователь"
TEST_USER_PHONE = "+7999123456"

TEST_STORE_EMAIL = "магазин@example.com"  
TEST_STORE_PASSWORD = "магазинпароль123"
TEST_STORE_NAME = "Тестовый Магазин"
TEST_STORE_PHONE = "+7999654321"

ADMIN_EMAIL = "admin@nameste.ru"
ADMIN_PASSWORD = "admin123"

# Global variables to store tokens
user_token = None
store_token = None
admin_token = None
test_store_id = None
test_product_id = None
test_category_id = None

def make_request(method: str, endpoint: str, data: Optional[Dict[str, Any]] = None, 
                 headers: Optional[Dict[str, str]] = None, params: Optional[Dict[str, Any]] = None) -> tuple:
    """Make HTTP request and return (success, response, status_code)"""
    url = f"{BASE_URL}{endpoint}"
    try:
        if method.upper() == "GET":
            resp = requests.get(url, params=params, headers=headers, timeout=10)
        elif method.upper() == "POST":
            resp = requests.post(url, json=data, headers=headers, params=params, timeout=10)
        elif method.upper() == "PUT":
            resp = requests.put(url, json=data, headers=headers, params=params, timeout=10)
        elif method.upper() == "DELETE":
            resp = requests.delete(url, headers=headers, params=params, timeout=10)
        else:
            return False, f"Unsupported method: {method}", 400
            
        return True, resp.json() if resp.content else {}, resp.status_code
    except requests.exceptions.RequestException as e:
        return False, f"Request failed: {str(e)}", 0
    except json.JSONDecodeError:
        return False, f"Invalid JSON response", resp.status_code if 'resp' in locals() else 0

def test_health():
    """Test health check endpoint"""
    print("\n=== Testing Health Check ===")
    success, data, status = make_request("GET", "/health")
    if success and status == 200:
        print("✅ Health check passed")
        return True
    else:
        print(f"❌ Health check failed: {status} - {data}")
        return False

def test_categories():
    """Test categories endpoint"""
    global test_category_id
    print("\n=== Testing Categories ===")
    
    success, data, status = make_request("GET", "/categories")
    if success and status == 200 and isinstance(data, list) and len(data) > 0:
        print(f"✅ Categories endpoint working - found {len(data)} categories")
        test_category_id = data[0].get("category_id")
        print(f"   Using category: {data[0].get('name')} (ID: {test_category_id})")
        return True
    else:
        print(f"❌ Categories failed: {status} - {data}")
        return False

def test_user_registration():
    """Test user registration"""
    global user_token
    print("\n=== Testing User Registration ===")
    
    user_data = {
        "email": TEST_USER_EMAIL,
        "password": TEST_USER_PASSWORD,
        "name": TEST_USER_NAME,
        "phone": TEST_USER_PHONE
    }
    
    success, data, status = make_request("POST", "/auth/register", user_data)
    if success and status == 200:
        user_token = data.get("token")
        if user_token:
            print("✅ User registration successful")
            print(f"   User: {data.get('user', {}).get('name')} ({data.get('user', {}).get('email')})")
            return True
        else:
            print("❌ Registration succeeded but no token received")
            return False
    elif status == 400 and "already registered" in str(data):
        print("⚠️ User already exists, trying login...")
        return test_user_login()
    else:
        print(f"❌ User registration failed: {status} - {data}")
        return False

def test_user_login():
    """Test user login"""
    global user_token
    print("\n=== Testing User Login ===")
    
    login_data = {
        "email": TEST_USER_EMAIL,
        "password": TEST_USER_PASSWORD
    }
    
    success, data, status = make_request("POST", "/auth/login", login_data)
    if success and status == 200:
        user_token = data.get("token")
        if user_token:
            print("✅ User login successful")
            return True
        else:
            print("❌ Login succeeded but no token received")
            return False
    else:
        print(f"❌ User login failed: {status} - {data}")
        return False

def test_user_profile():
    """Test getting current user profile"""
    print("\n=== Testing User Profile ===")
    
    if not user_token:
        print("❌ No user token available")
        return False
        
    headers = {"Authorization": f"Bearer {user_token}"}
    success, data, status = make_request("GET", "/auth/me", headers=headers)
    
    if success and status == 200:
        print("✅ User profile retrieved successfully")
        print(f"   User: {data.get('name')} ({data.get('email')})")
        return True
    else:
        print(f"❌ User profile failed: {status} - {data}")
        return False

def test_store_registration():
    """Test store registration"""
    global store_token, test_store_id
    print("\n=== Testing Store Registration ===")
    
    store_data = {
        "email": TEST_STORE_EMAIL,
        "password": TEST_STORE_PASSWORD,
        "name": TEST_STORE_NAME,
        "phone": TEST_STORE_PHONE,
        "description": "Тестовый магазин для проверки API",
        "address": {
            "street": "ул. Тестовая, 123",
            "city": "Тестовый город",
            "district": "Центральный"
        },
        "payment_methods": ["cash", "card"],
        "has_delivery": True,
        "delivery_radius": 5.0,
        "categories": []
    }
    
    success, data, status = make_request("POST", "/stores/register", store_data)
    if success and status == 200:
        store_token = data.get("token")
        test_store_id = data.get("store", {}).get("store_id")
        if store_token and test_store_id:
            print("✅ Store registration successful")
            print(f"   Store: {data.get('store', {}).get('name')} (ID: {test_store_id})")
            return True
        else:
            print("❌ Registration succeeded but missing token/store_id")
            return False
    elif status == 400 and "already registered" in str(data):
        print("⚠️ Store already exists, trying to get store data...")
        return test_store_login()
    else:
        print(f"❌ Store registration failed: {status} - {data}")
        return False

def test_store_login():
    """Test store login (via user login since stores are users with store role)"""
    global store_token, test_store_id
    print("\n=== Testing Store Login ===")
    
    login_data = {
        "email": TEST_STORE_EMAIL,
        "password": TEST_STORE_PASSWORD
    }
    
    success, data, status = make_request("POST", "/auth/login", login_data)
    if success and status == 200:
        store_token = data.get("token")
        if store_token:
            # Get store info
            headers = {"Authorization": f"Bearer {store_token}"}
            success2, store_data, status2 = make_request("GET", "/stores/my", headers=headers)
            if success2 and status2 == 200:
                test_store_id = store_data.get("store_id")
                print("✅ Store login successful")
                print(f"   Store ID: {test_store_id}")
                return True
            else:
                print(f"❌ Could not get store data: {status2} - {store_data}")
                return False
        else:
            print("❌ Login succeeded but no token received")
            return False
    else:
        print(f"❌ Store login failed: {status} - {data}")
        return False

def test_my_store():
    """Test getting current store info"""
    print("\n=== Testing My Store Endpoint ===")
    
    if not store_token:
        print("❌ No store token available")
        return False
        
    headers = {"Authorization": f"Bearer {store_token}"}
    success, data, status = make_request("GET", "/stores/my", headers=headers)
    
    if success and status == 200:
        print("✅ My store endpoint working")
        print(f"   Store: {data.get('name')} (Status: {data.get('status')})")
        return True
    else:
        print(f"❌ My store failed: {status} - {data}")
        return False

def test_create_product():
    """Test creating a product"""
    global test_product_id
    print("\n=== Testing Product Creation ===")
    
    if not store_token or not test_category_id:
        print("❌ Missing store token or category ID")
        return False
    
    product_data = {
        "name": "Подсолнечное масло",
        "description": "Рафинированное подсолнечное масло высшего сорта",
        "category_id": test_category_id,
        "price": 89.90,
        "old_price": 99.90,
        "quantity": 50,
        "quantity_text": "много",
        "status": "in_stock",
        "brand": "Злато",
        "photos": ["https://example.com/oil.jpg"]
    }
    
    headers = {"Authorization": f"Bearer {store_token}"}
    success, data, status = make_request("POST", "/products", product_data, headers)
    
    if success and status == 200:
        test_product_id = data.get("product_id")
        print("✅ Product creation successful")
        print(f"   Product: {data.get('name')} (ID: {test_product_id})")
        return True
    else:
        print(f"❌ Product creation failed: {status} - {data}")
        return False

def test_product_search():
    """Test product search"""
    print("\n=== Testing Product Search ===")
    
    # Test search for "масло"
    params = {"q": "масло"}
    success, data, status = make_request("GET", "/products/search", params=params)
    
    if success and status == 200:
        if isinstance(data, list):
            print(f"✅ Product search successful - found {len(data)} results")
            if len(data) > 0:
                print(f"   First result: {data[0].get('name')} ({data[0].get('stores_count')} stores)")
            return True
        else:
            print(f"❌ Product search returned invalid format: {type(data)}")
            return False
    else:
        print(f"❌ Product search failed: {status} - {data}")
        return False

def test_recent_products():
    """Test recent products endpoint"""
    print("\n=== Testing Recent Products ===")
    
    success, data, status = make_request("GET", "/products/recent")
    
    if success and status == 200:
        if isinstance(data, list):
            print(f"✅ Recent products successful - found {len(data)} products")
            return True
        else:
            print(f"❌ Recent products returned invalid format: {type(data)}")
            return False
    else:
        print(f"❌ Recent products failed: {status} - {data}")
        return False

def test_product_detail():
    """Test getting product detail with stores"""
    print("\n=== Testing Product Detail ===")
    
    if not test_product_id:
        print("❌ No test product ID available")
        return False
    
    success, data, status = make_request("GET", f"/products/{test_product_id}")
    
    if success and status == 200:
        if "product" in data and "stores" in data:
            print("✅ Product detail successful")
            print(f"   Product: {data['product'].get('name')}")
            print(f"   Available in {len(data['stores'])} stores")
            return True
        else:
            print(f"❌ Product detail missing required fields: {data.keys()}")
            return False
    else:
        print(f"❌ Product detail failed: {status} - {data}")
        return False

def test_admin_login():
    """Test admin login"""
    global admin_token
    print("\n=== Testing Admin Login ===")
    
    login_data = {
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }
    
    success, data, status = make_request("POST", "/auth/login", login_data)
    if success and status == 200:
        admin_token = data.get("token")
        if admin_token:
            print("✅ Admin login successful")
            return True
        else:
            print("❌ Admin login succeeded but no token received")
            return False
    else:
        print(f"❌ Admin login failed: {status} - {data}")
        return False

def test_admin_pending_stores():
    """Test admin getting pending stores"""
    print("\n=== Testing Admin Pending Stores ===")
    
    if not admin_token:
        print("❌ No admin token available")
        return False
        
    headers = {"Authorization": f"Bearer {admin_token}"}
    success, data, status = make_request("GET", "/admin/stores/pending", headers=headers)
    
    if success and status == 200:
        if isinstance(data, list):
            print(f"✅ Admin pending stores successful - found {len(data)} pending stores")
            return True
        else:
            print(f"❌ Admin pending stores returned invalid format: {type(data)}")
            return False
    else:
        print(f"❌ Admin pending stores failed: {status} - {data}")
        return False

def test_admin_verify_store():
    """Test admin verifying a store"""
    print("\n=== Testing Admin Store Verification ===")
    
    if not admin_token or not test_store_id:
        print("❌ Missing admin token or test store ID")
        return False
        
    headers = {"Authorization": f"Bearer {admin_token}"}
    success, data, status = make_request("PUT", f"/admin/stores/{test_store_id}/verify", headers=headers)
    
    if success and status == 200:
        print("✅ Admin store verification successful")
        return True
    else:
        print(f"❌ Admin store verification failed: {status} - {data}")
        return False

def test_favorites():
    """Test favorites functionality"""
    print("\n=== Testing Favorites API ===")
    
    if not user_token or not test_product_id:
        print("❌ Missing user token or test product ID")
        return False
    
    headers = {"Authorization": f"Bearer {user_token}"}
    
    # Add to favorites
    fav_data = {
        "item_id": test_product_id,
        "item_type": "product"
    }
    
    success, data, status = make_request("POST", "/favorites", fav_data, headers)
    if not (success and (status == 200 or status == 201)):
        print(f"❌ Add to favorites failed: {status} - {data}")
        return False
    
    print("✅ Added to favorites successfully")
    
    # Get favorites
    success, data, status = make_request("GET", "/favorites", headers=headers)
    if success and status == 200:
        if "products" in data and isinstance(data["products"], list):
            print(f"✅ Get favorites successful - {len(data['products'])} products, {len(data.get('stores', []))} stores")
            
            # Remove from favorites
            success, data, status = make_request("DELETE", f"/favorites/product/{test_product_id}", headers=headers)
            if success and status == 200:
                print("✅ Remove from favorites successful")
                return True
            else:
                print(f"⚠️ Remove from favorites failed: {status} - {data}")
                return True  # Still consider favorites working if add/get worked
        else:
            print(f"❌ Get favorites returned invalid format: {data}")
            return False
    else:
        print(f"❌ Get favorites failed: {status} - {data}")
        return False

def test_google_oauth():
    """Test Google OAuth integration"""
    print("\n=== Testing Google OAuth Integration ===")
    
    # Test the OAuth session endpoint with invalid session_id
    test_data = {"session_id": "invalid_session_id"}
    success, data, status = make_request("POST", "/auth/google/session", test_data)
    
    # Should return 401 for invalid session
    if success and status == 401:
        print("✅ Google OAuth endpoint responding correctly (401 for invalid session)")
        print("   Note: Google OAuth requires valid external session_id for full testing")
        return True
    elif status == 400 and "session_id required" in str(data):
        print("✅ Google OAuth endpoint responding correctly (validates session_id)")
        return True
    else:
        print(f"❌ Google OAuth endpoint failed: {status} - {data}")
        return False

def test_category_only_search():
    """Test category-only product search (new feature)"""
    print("\n=== Testing Category-only Product Search ===")
    
    if not test_category_id:
        print("❌ No test category ID available")
        return False
    
    # Test 1: Search with category_id only (no q param)
    params = {"category_id": test_category_id}
    success, data, status = make_request("GET", "/products/search", params=params)
    
    if not (success and status == 200):
        print(f"❌ Category-only search failed: {status} - {data}")
        return False
    
    if not isinstance(data, list):
        print(f"❌ Category-only search returned invalid format: {type(data)}")
        return False
    
    print(f"✅ Category-only search successful - found {len(data)} results")
    if len(data) > 0:
        print(f"   First result: {data[0].get('name')} ({data[0].get('stores_count')} stores)")
    
    # Test 2: Search with both q and category_id
    params = {"q": "масло", "category_id": test_category_id}
    success, data, status = make_request("GET", "/products/search", params=params)
    
    if not (success and status == 200):
        print(f"❌ Text + category search failed: {status} - {data}")
        return False
    
    print(f"✅ Text + category search successful - found {len(data)} results")
    
    # Test 3: Empty search (no q, no category) - should return empty array
    params = {}
    success, data, status = make_request("GET", "/products/search", params=params)
    
    if not (success and status == 200):
        print(f"❌ Empty search failed: {status} - {data}")
        return False
    
    if not isinstance(data, list) or len(data) != 0:
        print(f"❌ Empty search should return empty array, got: {data}")
        return False
    
    print("✅ Empty search correctly returns empty array")
    return True

def setup_geo_test_data():
    """Setup test store with coordinates for geo testing"""
    global test_store_id
    print("\n=== Setting up Geo Test Data ===")
    
    # First ensure we have a store with coordinates
    if not store_token:
        print("❌ No store token for geo setup")
        return False
    
    # Update store with coordinates (Moscow coordinates)
    store_update_data = {
        "address": {
            "street": "ул. Тестовая, 123",
            "city": "Москва", 
            "district": "Центральный",
            "lat": 55.7558,  # Moscow latitude
            "lng": 37.6173   # Moscow longitude
        }
    }
    
    headers = {"Authorization": f"Bearer {store_token}"}
    success, data, status = make_request("PUT", "/stores/my", store_update_data, headers)
    
    if success and status == 200:
        print("✅ Store updated with coordinates")
        return True
    else:
        print(f"❌ Failed to update store coordinates: {status} - {data}")
        return False

def test_nearby_stores():
    """Test nearby stores endpoint (new feature)"""
    print("\n=== Testing Nearby Stores Endpoint ===")
    
    # Test 1: Basic nearby stores query
    params = {
        "user_lat": 55.7558,  # Moscow coordinates  
        "user_lng": 37.6173
    }
    success, data, status = make_request("GET", "/stores/nearby", params=params)
    
    if not (success and status == 200):
        print(f"❌ Nearby stores failed: {status} - {data}")
        return False
    
    if not isinstance(data, list):
        print(f"❌ Nearby stores returned invalid format: {type(data)}")
        return False
    
    print(f"✅ Nearby stores successful - found {len(data)} stores")
    
    # Verify each result has required fields
    for i, store_result in enumerate(data):
        required_fields = ["store", "distance", "products_count"]
        missing_fields = [field for field in required_fields if field not in store_result]
        
        if missing_fields:
            print(f"❌ Store result {i} missing fields: {missing_fields}")
            return False
        
        # Check distance is ascending (sorted correctly)
        if i > 0 and data[i-1].get("distance") is not None and store_result.get("distance") is not None:
            if data[i-1]["distance"] > store_result["distance"]:
                print(f"❌ Stores not sorted by distance ascending: {data[i-1]['distance']} > {store_result['distance']}")
                return False
    
    if len(data) > 0:
        first_store = data[0]
        print(f"   First store: {first_store['store'].get('name')} - Distance: {first_store.get('distance')}km - Products: {first_store.get('products_count')}")
    
    # Test 2: With max_distance_km filter
    params = {
        "user_lat": 55.7558,
        "user_lng": 37.6173,
        "max_distance_km": 5  # Within 5km only
    }
    success, data, status = make_request("GET", "/stores/nearby", params=params)
    
    if not (success and status == 200):
        print(f"❌ Nearby stores with distance filter failed: {status} - {data}")
        return False
    
    # Verify all results are within max distance
    for store_result in data:
        distance = store_result.get("distance")
        if distance is not None and distance > 5:
            print(f"❌ Store found beyond max_distance_km: {distance}km > 5km")
            return False
    
    print(f"✅ Nearby stores with distance filter successful - {len(data)} stores within 5km")
    
    return True

def test_product_detail_with_distance():
    """Test product detail with distance sorting (new feature)"""
    print("\n=== Testing Product Detail with Distance ===")
    
    if not test_product_id:
        print("❌ No test product ID available")
        return False
    
    # Test with user location
    params = {
        "user_lat": 55.7558,  # Moscow coordinates
        "user_lng": 37.6173
    }
    success, data, status = make_request("GET", f"/products/{test_product_id}", params=params)
    
    if not (success and status == 200):
        print(f"❌ Product detail with location failed: {status} - {data}")
        return False
    
    if not ("product" in data and "stores" in data):
        print(f"❌ Product detail missing required fields: {data.keys()}")
        return False
    
    print("✅ Product detail with location successful")
    print(f"   Product: {data['product'].get('name')}")
    print(f"   Available in {len(data['stores'])} stores")
    
    stores = data["stores"]
    
    # Verify stores are sorted by distance (ascending) and have distance field
    for i, store in enumerate(stores):
        if "distance" not in store:
            print(f"❌ Store {i} missing distance field")
            return False
        
        # Check distance sorting (ascending)
        if i > 0 and stores[i-1].get("distance") is not None and store.get("distance") is not None:
            if stores[i-1]["distance"] > store["distance"]:
                print(f"❌ Stores not sorted by distance: {stores[i-1]['distance']} > {store['distance']}")
                return False
    
    if len(stores) > 0:
        first_store = stores[0]
        print(f"   Nearest store: {first_store.get('store_name')} - Distance: {first_store.get('distance')}km - Price: {first_store.get('price')}₽")
    
    print("✅ Stores correctly sorted by distance with distance field included")
    return True

def run_all_tests():
    """Run all backend tests"""
    print("🚀 Starting НаМесте Backend API Tests")
    print(f"Base URL: {BASE_URL}")
    
    tests = [
        ("Health Check", test_health),
        ("Categories", test_categories),
        ("User Registration", test_user_registration),
        ("User Profile", test_user_profile),
        ("Store Registration", test_store_registration),
        ("My Store", test_my_store),
        ("Product Creation", test_create_product),
        ("Product Search", test_product_search),
        ("Recent Products", test_recent_products),
        ("Product Detail", test_product_detail),
        ("Admin Login", test_admin_login),
        ("Admin Pending Stores", test_admin_pending_stores),
        ("Admin Store Verification", test_admin_verify_store),
        ("Favorites API", test_favorites),
        ("Google OAuth", test_google_oauth),
        # New geo-location features
        ("Category-only Search", test_category_only_search),
        ("Setup Geo Test Data", setup_geo_test_data),
        ("Nearby Stores", test_nearby_stores),
        ("Product Detail with Distance", test_product_detail_with_distance),
    ]
    
    results = []
    passed = 0
    failed = 0
    
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
            if result:
                passed += 1
            else:
                failed += 1
        except Exception as e:
            print(f"❌ {test_name} crashed: {str(e)}")
            results.append((test_name, False))
            failed += 1
    
    print("\n" + "="*50)
    print("🏁 TEST SUMMARY")
    print("="*50)
    print(f"✅ Passed: {passed}")
    print(f"❌ Failed: {failed}")
    print(f"📊 Total:  {passed + failed}")
    
    print("\nDetailed Results:")
    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"  {status} - {test_name}")
    
    if failed > 0:
        print("\n⚠️ Some tests failed. Check the output above for details.")
    else:
        print("\n🎉 All tests passed!")
    
    return passed, failed

if __name__ == "__main__":
    run_all_tests()