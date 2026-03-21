#!/usr/bin/env python3
"""
Enhanced Admin Moderation Endpoints Testing
Testing the enhanced moderation endpoints for the admin panel
"""

import requests
import json
import sys
from datetime import datetime

# Backend URL from frontend .env
BASE_URL = "https://geo-store-finder.preview.emergentagent.com/api"

# Admin credentials
ADMIN_EMAIL = "admin@nameste.ru"
ADMIN_PASSWORD = "admin123"

def print_test_header(test_name):
    print(f"\n{'='*60}")
    print(f"🧪 {test_name}")
    print(f"{'='*60}")

def print_success(message):
    print(f"✅ {message}")

def print_error(message):
    print(f"❌ {message}")

def print_info(message):
    print(f"ℹ️  {message}")

def make_request(method, endpoint, headers=None, json_data=None, params=None):
    """Make HTTP request with error handling"""
    url = f"{BASE_URL}{endpoint}"
    try:
        if method.upper() == "GET":
            response = requests.get(url, headers=headers, params=params, timeout=30)
        elif method.upper() == "POST":
            response = requests.post(url, headers=headers, json=json_data, params=params, timeout=30)
        elif method.upper() == "PUT":
            response = requests.put(url, headers=headers, json=json_data, params=params, timeout=30)
        elif method.upper() == "DELETE":
            response = requests.delete(url, headers=headers, timeout=30)
        else:
            raise ValueError(f"Unsupported method: {method}")
        
        print(f"📡 {method} {endpoint} -> {response.status_code}")
        
        if response.status_code >= 400:
            print(f"❌ Error Response: {response.text}")
        
        return response
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return None

def test_admin_login():
    """Test 1: Admin login to get token"""
    print_test_header("Test 1: Admin Login")
    
    login_data = {
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    }
    
    response = make_request("POST", "/auth/login", json_data=login_data)
    
    if not response or response.status_code != 200:
        print_error("Admin login failed")
        return None
    
    try:
        data = response.json()
        token = data.get("token")  # Changed from "access_token" to "token"
        if token:
            print_success(f"Admin login successful, token received")
            return token
        else:
            print_error("No token in response")
            return None
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return None

def test_get_all_stores(token):
    """Test 2: GET /api/admin/stores - Should return all stores"""
    print_test_header("Test 2: Get All Stores")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request("GET", "/admin/stores", headers=headers)
    
    if not response or response.status_code != 200:
        print_error("Failed to get stores")
        return None
    
    try:
        stores = response.json()
        print_success(f"Retrieved {len(stores)} stores")
        
        if stores:
            # Print first store info for debugging
            first_store = stores[0]
            print_info(f"First store: {first_store.get('name', 'N/A')} (ID: {first_store.get('store_id', 'N/A')}, Status: {first_store.get('status', 'N/A')})")
            return first_store.get('store_id')
        else:
            print_error("No stores found")
            return None
            
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return None

def test_get_store_detail(token, store_id):
    """Test 3: GET /api/admin/stores/{store_id}/detail - Should return detailed store info"""
    print_test_header("Test 3: Get Store Detail")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request("GET", f"/admin/stores/{store_id}/detail", headers=headers)
    
    if not response or response.status_code != 200:
        print_error("Failed to get store detail")
        return False
    
    try:
        detail = response.json()
        
        # Validate expected fields
        required_fields = ["store", "owner", "products_count", "history"]
        missing_fields = []
        
        for field in required_fields:
            if field not in detail:
                missing_fields.append(field)
        
        if missing_fields:
            print_error(f"Missing required fields: {missing_fields}")
            return False
        
        # Check store data
        store = detail["store"]
        owner = detail["owner"]
        
        print_success("Store detail retrieved successfully")
        print_info(f"Store: {store.get('name', 'N/A')} (Status: {store.get('status', 'N/A')})")
        print_info(f"Owner: {owner.get('name', 'N/A')} ({owner.get('email', 'N/A')})")
        print_info(f"Products count: {detail['products_count']}")
        print_info(f"History entries: {len(detail['history'])}")
        
        # Check if moderator_name is present when store is moderated
        if store.get('moderated_by'):
            if 'moderator_name' in detail:
                print_info(f"Moderator: {detail['moderator_name']}")
            else:
                print_error("moderator_name field missing for moderated store")
                return False
        
        return True
        
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def test_add_moderator_comment(token, store_id):
    """Test 4: PUT /api/admin/stores/{store_id}/comment - Should add moderator comment"""
    print_test_header("Test 4: Add Moderator Comment")
    
    headers = {"Authorization": f"Bearer {token}"}
    comment = "Тестовый комментарий модератора"
    params = {"comment": comment}
    
    response = make_request("PUT", f"/admin/stores/{store_id}/comment", headers=headers, params=params)
    
    if not response or response.status_code != 200:
        print_error("Failed to add moderator comment")
        return False
    
    try:
        result = response.json()
        if result.get("message") == "Comment added":
            print_success("Moderator comment added successfully")
            return True
        else:
            print_error(f"Unexpected response: {result}")
            return False
            
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def test_get_store_history(token, store_id):
    """Test 5: GET /api/admin/stores/{store_id}/history - Should return history with comment action"""
    print_test_header("Test 5: Get Store History (After Comment)")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request("GET", f"/admin/stores/{store_id}/history", headers=headers)
    
    if not response or response.status_code != 200:
        print_error("Failed to get store history")
        return False
    
    try:
        history = response.json()
        print_success(f"Retrieved {len(history)} history entries")
        
        # Check if comment action is in history
        comment_found = False
        for entry in history:
            print_info(f"History: {entry.get('action', 'N/A')} by {entry.get('by_user_name', 'N/A')} - {entry.get('comment', 'N/A')}")
            if entry.get('action') == 'comment':
                comment_found = True
                # Validate required fields
                required_fields = ["by_user_name", "action", "comment", "created_at"]
                missing_fields = [field for field in required_fields if field not in entry]
                if missing_fields:
                    print_error(f"Missing fields in history entry: {missing_fields}")
                    return False
        
        if comment_found:
            print_success("Comment action found in history")
            return True
        else:
            print_error("Comment action not found in history")
            return False
            
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def test_reject_store(token, store_id):
    """Test 6: PUT /api/admin/stores/{store_id}/reject - Should reject the store"""
    print_test_header("Test 6: Reject Store")
    
    headers = {"Authorization": f"Bearer {token}"}
    reason = "Неверный адрес"
    params = {"reason": reason}
    
    response = make_request("PUT", f"/admin/stores/{store_id}/reject", headers=headers, params=params)
    
    if not response or response.status_code != 200:
        print_error("Failed to reject store")
        return False
    
    try:
        result = response.json()
        if result.get("message") == "Store rejected":
            print_success("Store rejected successfully")
            return True
        else:
            print_error(f"Unexpected response: {result}")
            return False
            
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def test_store_detail_after_rejection(token, store_id):
    """Test 7: GET /api/admin/stores/{store_id}/detail - Should show rejection_reason field"""
    print_test_header("Test 7: Get Store Detail (After Rejection)")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request("GET", f"/admin/stores/{store_id}/detail", headers=headers)
    
    if not response or response.status_code != 200:
        print_error("Failed to get store detail after rejection")
        return False
    
    try:
        detail = response.json()
        store = detail["store"]
        
        # Check if status is rejected
        if store.get("status") != "rejected":
            print_error(f"Store status is {store.get('status')}, expected 'rejected'")
            return False
        
        # Check if rejection_reason is present
        if "rejection_reason" not in store:
            print_error("rejection_reason field missing")
            return False
        
        print_success(f"Store status: {store['status']}")
        print_success(f"Rejection reason: {store['rejection_reason']}")
        return True
        
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def test_verify_store(token, store_id):
    """Test 8: PUT /api/admin/stores/{store_id}/verify - Should verify the store"""
    print_test_header("Test 8: Verify Store")
    
    headers = {"Authorization": f"Bearer {token}"}
    comment = "Проверен после исправлений"
    params = {"comment": comment}
    
    response = make_request("PUT", f"/admin/stores/{store_id}/verify", headers=headers, params=params)
    
    if not response or response.status_code != 200:
        print_error("Failed to verify store")
        return False
    
    try:
        result = response.json()
        if result.get("message") == "Store verified":
            print_success("Store verified successfully")
            return True
        else:
            print_error(f"Unexpected response: {result}")
            return False
            
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def test_final_store_history(token, store_id):
    """Test 9: GET /api/admin/stores/{store_id}/history - Should show all actions"""
    print_test_header("Test 9: Get Final Store History")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request("GET", f"/admin/stores/{store_id}/history", headers=headers)
    
    if not response or response.status_code != 200:
        print_error("Failed to get final store history")
        return False
    
    try:
        history = response.json()
        print_success(f"Retrieved {len(history)} history entries")
        
        # Check for expected actions
        expected_actions = ["comment", "rejected", "verified"]
        found_actions = []
        
        for entry in history:
            action = entry.get('action')
            if action in expected_actions:
                found_actions.append(action)
            print_info(f"History: {action} by {entry.get('by_user_name', 'N/A')} at {entry.get('created_at', 'N/A')}")
            if entry.get('comment'):
                print_info(f"  Comment: {entry['comment']}")
        
        # Check if all expected actions are present
        missing_actions = [action for action in expected_actions if action not in found_actions]
        if missing_actions:
            print_error(f"Missing actions in history: {missing_actions}")
            return False
        
        print_success("All expected actions found in history: comment, rejected, verified")
        return True
        
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def test_final_store_detail(token, store_id):
    """Test 10: Final validation - Check store detail shows moderation info"""
    print_test_header("Test 10: Final Store Detail Validation")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request("GET", f"/admin/stores/{store_id}/detail", headers=headers)
    
    if not response or response.status_code != 200:
        print_error("Failed to get final store detail")
        return False
    
    try:
        detail = response.json()
        store = detail["store"]
        
        # Validate final state
        if store.get("status") != "verified":
            print_error(f"Final store status is {store.get('status')}, expected 'verified'")
            return False
        
        # Check moderation fields
        moderation_fields = ["moderated_by", "moderated_at"]
        missing_fields = [field for field in moderation_fields if field not in store]
        if missing_fields:
            print_error(f"Missing moderation fields: {missing_fields}")
            return False
        
        # Check moderator_name in response
        if "moderator_name" not in detail:
            print_error("moderator_name field missing in detail response")
            return False
        
        print_success(f"Final store status: {store['status']}")
        print_success(f"Moderated by: {detail['moderator_name']}")
        print_success(f"Moderated at: {store['moderated_at']}")
        
        return True
        
    except json.JSONDecodeError:
        print_error("Invalid JSON response")
        return False

def main():
    """Run all enhanced moderation endpoint tests"""
    print("🚀 Starting Enhanced Admin Moderation Endpoints Testing")
    print(f"Backend URL: {BASE_URL}")
    
    # Test results tracking
    test_results = []
    
    # Test 1: Admin login
    token = test_admin_login()
    test_results.append(("Admin Login", token is not None))
    
    if not token:
        print_error("Cannot proceed without admin token")
        return False
    
    # Test 2: Get all stores
    store_id = test_get_all_stores(token)
    test_results.append(("Get All Stores", store_id is not None))
    
    if not store_id:
        print_error("Cannot proceed without store ID")
        return False
    
    # Test 3: Get store detail
    result = test_get_store_detail(token, store_id)
    test_results.append(("Get Store Detail", result))
    
    # Test 4: Add moderator comment
    result = test_add_moderator_comment(token, store_id)
    test_results.append(("Add Moderator Comment", result))
    
    # Test 5: Get store history (after comment)
    result = test_get_store_history(token, store_id)
    test_results.append(("Get Store History (Comment)", result))
    
    # Test 6: Reject store
    result = test_reject_store(token, store_id)
    test_results.append(("Reject Store", result))
    
    # Test 7: Get store detail (after rejection)
    result = test_store_detail_after_rejection(token, store_id)
    test_results.append(("Store Detail (After Rejection)", result))
    
    # Test 8: Verify store
    result = test_verify_store(token, store_id)
    test_results.append(("Verify Store", result))
    
    # Test 9: Get final store history
    result = test_final_store_history(token, store_id)
    test_results.append(("Final Store History", result))
    
    # Test 10: Final store detail validation
    result = test_final_store_detail(token, store_id)
    test_results.append(("Final Store Detail Validation", result))
    
    # Print summary
    print_test_header("TEST SUMMARY")
    
    passed = 0
    failed = 0
    
    for test_name, result in test_results:
        if result:
            print_success(f"{test_name}")
            passed += 1
        else:
            print_error(f"{test_name}")
            failed += 1
    
    print(f"\n📊 Results: {passed} passed, {failed} failed out of {len(test_results)} tests")
    
    if failed == 0:
        print_success("🎉 All enhanced moderation endpoint tests passed!")
        return True
    else:
        print_error(f"❌ {failed} test(s) failed")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)