#!/usr/bin/env python3

import requests
import json
import time
import sys
from datetime import datetime, timedelta, timezone

# Backend URL
BASE_URL = "https://geo-store-finder.preview.emergentagent.com/api"

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    BLUE = '\033[94m'
    YELLOW = '\033[93m'
    END = '\033[0m'

def print_step(step_num, description):
    print(f"\n{Colors.BLUE}=== Step {step_num}: {description} ==={Colors.END}")

def print_success(message):
    print(f"{Colors.GREEN}✅ SUCCESS: {message}{Colors.END}")

def print_error(message):
    print(f"{Colors.RED}❌ ERROR: {message}{Colors.END}")

def print_warning(message):
    print(f"{Colors.YELLOW}⚠️ WARNING: {message}{Colors.END}")

def test_store_panel_endpoints():
    """Test the Store Panel backend API endpoints for НаМесте app"""
    
    print(f"{Colors.BLUE}🏪 Testing НаМесте Store Panel Endpoints{Colors.END}")
    print(f"Backend URL: {BASE_URL}")
    
    # Test data with unique timestamp
    import time
    timestamp = str(int(time.time()))
    test_user = {
        "name": "Store Test User", 
        "email": f"store_tester_{timestamp}@test.com",
        "password": "test123456",
        "phone": "+79001234567"
    }
    
    auth_token = None
    store_id = None
    product_id = None
    promotion_id = None
    category_id = None
    
    try:
        # Step 1: Register a user
        print_step(1, "Register a user")
        register_data = {
            "name": test_user["name"],
            "email": test_user["email"],
            "password": test_user["password"],
            "phone": test_user["phone"]
        }
        
        response = requests.post(f"{BASE_URL}/auth/register", json=register_data)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print_success("User registered successfully")
            auth_token = data['token']
        elif response.status_code == 400 and "already registered" in str(response.text):
            print_warning("User already exists, continuing with login...")
            # Try login instead
            login_data = {
                "email": test_user["email"],
                "password": test_user["password"]
            }
            
            login_response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
            if login_response.status_code == 200:
                data = login_response.json()
                print_success("Logged in with existing user")
                auth_token = data['token']
            else:
                print_error(f"Failed to login with existing user: {login_response.text}")
                return False
        else:
            print_error(f"Failed to register user: {response.text}")
            return False
            
        # Step 2: Login if needed
        if not auth_token:
            print_step(2, "Login with the user")
            login_data = {
                "email": test_user["email"],
                "password": test_user["password"]
            }
            
            response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
            if response.status_code == 200:
                data = response.json()
                print_success("User logged in successfully")
                auth_token = data['token']
            else:
                print_error(f"Failed to login: {response.text}")
                return False
        else:
            print_step(2, "Already authenticated from registration")
            print_success("Skipping login step")

        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # Step 3: Get categories for product creation
        print_step(3, "Get categories for product creation")
        response = requests.get(f"{BASE_URL}/categories", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            categories = response.json()
            if categories:
                category_id = categories[0]['category_id']
                print_success(f"Got categories, using: {categories[0]['name']} ({category_id})")
            else:
                print_error("No categories available")
                return False
        else:
            print_error(f"Failed to get categories: {response.text}")
            return False
            
        # Step 4: Register a store
        print_step(4, "Register a store")
        store_data = {
            "name": "Тестовый магазин НаМесте",
            "description": "Описание тестового магазина для проверки Store Panel",
            "phone": "+79001234567",
            "email": f"store_owner_{timestamp}@example.com",  # Different email for store
            "password": test_user["password"],
            "address": {
                "street": "ул. Тверская, 1",
                "city": "Москва",
                "district": "Центральный",
                "postal_code": "101000",
                "lat": 55.7558,
                "lng": 37.6173
            },
            "working_hours": {
                "monday": "09:00-18:00",
                "tuesday": "09:00-18:00", 
                "wednesday": "09:00-18:00",
                "thursday": "09:00-18:00",
                "friday": "09:00-18:00",
                "saturday": "10:00-16:00",
                "sunday": "выходной"
            },
            "payment_methods": ["cash", "card", "transfer"],
            "has_delivery": True,
            "delivery_radius": 10.0,
            "categories": [category_id] if category_id else [],
            "photos": []
        }
        
        response = requests.post(f"{BASE_URL}/stores/register", json=store_data)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print_success("Store registered successfully")
            store_id = data['store']['store_id']
            print(f"Store ID: {store_id}")
            # Update auth token with store user token
            auth_token = data['token']
            headers = {"Authorization": f"Bearer {auth_token}"}
        else:
            print_error(f"Failed to register store: {response.text}")
            return False
            
        # Step 5: Get the store (verify it exists)
        print_step(5, "Get the store to verify it exists")
        response = requests.get(f"{BASE_URL}/stores/my", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            store = response.json()
            print_success("Store retrieved successfully")
            print(f"Store name: {store.get('name')}")
            print(f"Store status: {store.get('status')}")
            store_id = store.get('store_id')
        else:
            print_error(f"Failed to get store: {response.text}")
            return False
            
        # Step 6: Add a product to the store
        print_step(6, "Add a product to the store")
        product_data = {
            "name": "Тестовый продукт",
            "description": "Описание тестового продукта для проверки API",
            "category_id": category_id,
            "price": 1250.0,
            "old_price": 1500.0,
            "quantity": 10,
            "quantity_text": "В наличии",
            "status": "in_stock",
            "brand": "Тестовый бренд",
            "manufacturer": "Тестовый производитель",
            "characteristics": {"цвет": "красный", "размер": "средний"},
            "photos": []
        }
        
        response = requests.post(f"{BASE_URL}/products", json=product_data, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            product = response.json()
            print_success("Product created successfully")
            product_id = product.get('product_id')
            print(f"Product ID: {product_id}")
            print(f"Product name: {product.get('name')}")
            print(f"Product price: {product.get('price')}")
        else:
            print_error(f"Failed to create product: {response.text}")
            return False
            
        # Step 7: Update the product
        print_step(7, "Update the product (change name, price, description)")
        update_data = {
            "name": "Обновленный тестовый продукт",
            "description": "Обновленное описание тестового продукта",
            "price": 1350.0,
            "old_price": 1600.0,
            "status": "low_stock",
            "quantity_text": "Мало в наличии"
        }
        
        response = requests.put(f"{BASE_URL}/products/{product_id}", json=update_data, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            updated_product = response.json()
            print_success("Product updated successfully")
            print(f"Updated name: {updated_product.get('name')}")
            print(f"Updated price: {updated_product.get('price')}")
            print(f"Updated description: {updated_product.get('description')}")
            print(f"Updated status: {updated_product.get('status')}")
        else:
            print_error(f"Failed to update product: {response.text}")
            return False
            
        # Step 8: Verify the updated product
        print_step(8, "Verify the updated product")
        response = requests.get(f"{BASE_URL}/products/{product_id}", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            product = data.get('product', {})  # Extract product from response structure
            print_success("Product retrieved successfully")
            print(f"Name: {product.get('name')}")
            print(f"Price: {product.get('price')}")
            print(f"Description: {product.get('description')}")
            print(f"Status: {product.get('status')}")
            
            # Verify the updates
            if (product.get('name') == "Обновленный тестовый продукт" and 
                product.get('price') == 1350.0 and
                product.get('status') == "low_stock"):
                print_success("Product updates verified correctly")
            else:
                print_error("Product updates not reflected correctly")
                return False
        else:
            print_error(f"Failed to get product: {response.text}")
            return False
            
        # Step 9: Update the store profile
        print_step(9, "Update the store profile (name, description, working hours, delivery settings)")
        store_update_data = {
            "name": "Обновленный тестовый магазин НаМесте",
            "description": "Обновленное описание магазина с новыми возможностями",
            "working_hours": {
                "monday": "08:00-20:00",
                "tuesday": "08:00-20:00",
                "wednesday": "08:00-20:00",
                "thursday": "08:00-20:00",
                "friday": "08:00-20:00",
                "saturday": "09:00-18:00",
                "sunday": "10:00-16:00"
            },
            "has_delivery": True,
            "delivery_radius": 15.0,
            "payment_methods": ["cash", "card", "transfer"]
        }
        
        response = requests.put(f"{BASE_URL}/stores/my", json=store_update_data, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            updated_store = response.json()
            print_success("Store profile updated successfully")
            print(f"Updated name: {updated_store.get('name')}")
            print(f"Updated description: {updated_store.get('description')}")
            print(f"Updated delivery radius: {updated_store.get('delivery_radius')}")
            print(f"Working hours: {updated_store.get('working_hours')}")
        else:
            print_error(f"Failed to update store profile: {response.text}")
            return False
            
        # Step 10: Verify the updated store
        print_step(10, "Verify the updated store")
        response = requests.get(f"{BASE_URL}/stores/my", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            store = response.json()
            print_success("Store retrieved successfully")
            print(f"Name: {store.get('name')}")
            print(f"Description: {store.get('description')}")
            print(f"Delivery radius: {store.get('delivery_radius')}")
            
            # Verify the updates
            if (store.get('name') == "Обновленный тестовый магазин НаМесте" and 
                store.get('delivery_radius') == 15.0):
                print_success("Store updates verified correctly")
            else:
                print_error("Store updates not reflected correctly")
                return False
        else:
            print_error(f"Failed to get store: {response.text}")
            return False
            
        # Step 11: Create a promotion for the product
        print_step(11, "Create a promotion for the product")
        promotion_data = {
            "product_id": product_id,
            "promotion_type": "discount",
            "description": "Скидка 20% на тестовый продукт",
            "start_date": datetime.now(timezone.utc).isoformat(),
            "end_date": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
        }
        
        response = requests.post(f"{BASE_URL}/promotions", json=promotion_data, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            promotion = response.json()
            print_success("Promotion created successfully")
            promotion_id = promotion.get('promotion_id')
            print(f"Promotion ID: {promotion_id}")
            print(f"Promotion type: {promotion.get('promotion_type')}")
            print(f"Description: {promotion.get('description')}")
        else:
            print_error(f"Failed to create promotion: {response.text}")
            return False
            
        # Step 12: Get promotions to verify it was created
        print_step(12, "Get promotions to verify it was created")
        response = requests.get(f"{BASE_URL}/promotions", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            promotions = response.json()
            print_success(f"Promotions retrieved successfully ({len(promotions)} found)")
            
            # Find our promotion
            our_promotion = next((p for p in promotions if p.get('promotion_id') == promotion_id), None)
            if our_promotion:
                print_success("Our promotion found in list")
                print(f"Found promotion: {our_promotion.get('description')}")
            else:
                print_warning("Our promotion not found in active promotions list (might be expected)")
        else:
            print_error(f"Failed to get promotions: {response.text}")
            return False
            
        # Step 13: Delete the promotion
        print_step(13, "Delete the promotion")
        response = requests.delete(f"{BASE_URL}/promotions/{promotion_id}", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print_success("Promotion deleted successfully")
            print(f"Message: {data.get('message')}")
        else:
            print_error(f"Failed to delete promotion: {response.text}")
            return False
            
        # Step 14: Delete the product
        print_step(14, "Delete the product")
        response = requests.delete(f"{BASE_URL}/products/{product_id}", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print_success("Product deleted successfully")
            print(f"Message: {data.get('message')}")
        else:
            print_error(f"Failed to delete product: {response.text}")
            return False
            
        print(f"\n{Colors.GREEN}🎉 ALL STORE PANEL ENDPOINT TESTS PASSED SUCCESSFULLY! 🎉{Colors.END}")
        return True
        
    except requests.exceptions.RequestException as e:
        print_error(f"Network error: {str(e)}")
        return False
    except Exception as e:
        print_error(f"Unexpected error: {str(e)}")
        return False

if __name__ == "__main__":
    success = test_store_panel_endpoints()
    if not success:
        sys.exit(1)
    else:
        sys.exit(0)