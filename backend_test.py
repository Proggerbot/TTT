#!/usr/bin/env python3

import requests
import json
import sys
from datetime import datetime

# Configuration
BASE_URL = "https://geo-store-finder.preview.emergentagent.com/api"
ADMIN_EMAIL = "admin@nameste.ru"
ADMIN_PASSWORD = "admin123"

class AdminPanelTester:
    def __init__(self):
        self.session = requests.Session()
        self.admin_token = None
        self.admin_user_id = None
        
    def log(self, message, level="INFO"):
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")
        
    def test_admin_login(self):
        """Test admin login with default credentials"""
        self.log("Testing admin login...")
        
        login_data = {
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/auth/login", json=login_data)
            self.log(f"Login response status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                self.admin_token = data.get("token")
                self.admin_user_id = data.get("user", {}).get("user_id")
                
                if self.admin_token:
                    # Set authorization header for future requests
                    self.session.headers.update({
                        "Authorization": f"Bearer {self.admin_token}"
                    })
                    self.log("✅ Admin login successful")
                    self.log(f"Admin user ID: {self.admin_user_id}")
                    return True
                else:
                    self.log("❌ No access token in login response")
                    return False
            else:
                self.log(f"❌ Login failed with status {response.status_code}")
                self.log(f"Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Login request failed: {str(e)}", "ERROR")
            return False
    
    def test_admin_dashboard(self):
        """Test GET /api/admin/dashboard"""
        self.log("Testing admin dashboard endpoint...")
        
        try:
            response = self.session.get(f"{BASE_URL}/admin/dashboard")
            self.log(f"Dashboard response status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate required structure
                required_keys = ["metrics", "charts", "recent_stores", "recent_reports", "recent_reviews"]
                missing_keys = [key for key in required_keys if key not in data]
                
                if missing_keys:
                    self.log(f"❌ Dashboard missing keys: {missing_keys}")
                    return False
                
                # Validate metrics structure
                metrics = data.get("metrics", {})
                expected_metrics = {
                    "stores": ["total", "verified", "pending", "blocked"],
                    "users": ["total", "active_24h"],
                    "products": ["total"],
                    "searches": ["today"]
                }
                
                for section, fields in expected_metrics.items():
                    if section not in metrics:
                        self.log(f"❌ Missing metrics section: {section}")
                        return False
                    
                    for field in fields:
                        if field not in metrics[section]:
                            self.log(f"❌ Missing field {field} in metrics.{section}")
                            return False
                
                # Validate charts structure
                charts = data.get("charts", {})
                if "store_registrations" not in charts or "search_queries" not in charts:
                    self.log("❌ Missing charts data")
                    return False
                
                # Check if charts have 7 items each
                store_reg = charts.get("store_registrations", [])
                search_queries = charts.get("search_queries", [])
                
                if len(store_reg) != 7:
                    self.log(f"❌ Store registrations chart should have 7 items, got {len(store_reg)}")
                    return False
                    
                if len(search_queries) != 7:
                    self.log(f"❌ Search queries chart should have 7 items, got {len(search_queries)}")
                    return False
                
                self.log("✅ Admin dashboard endpoint working correctly")
                self.log(f"Metrics: {json.dumps(metrics, indent=2)}")
                self.log(f"Charts data points: store_registrations={len(store_reg)}, search_queries={len(search_queries)}")
                return True
                
            else:
                self.log(f"❌ Dashboard request failed with status {response.status_code}")
                self.log(f"Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Dashboard request failed: {str(e)}", "ERROR")
            return False
    
    def test_admin_stores_with_status(self):
        """Test GET /api/admin/stores?status=pending"""
        self.log("Testing admin stores with status filter...")
        
        try:
            response = self.session.get(f"{BASE_URL}/admin/stores?status=pending")
            self.log(f"Stores (pending) response status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                self.log(f"✅ Admin stores (pending) endpoint working - returned {len(data)} stores")
                
                # Validate structure if there are stores
                if data:
                    store = data[0]
                    required_fields = ["store_id", "name", "status"]
                    missing_fields = [field for field in required_fields if field not in store]
                    
                    if missing_fields:
                        self.log(f"❌ Store object missing fields: {missing_fields}")
                        return False
                    
                    # Check if all returned stores have pending status
                    non_pending = [s for s in data if s.get("status") != "pending"]
                    if non_pending:
                        self.log(f"❌ Found {len(non_pending)} non-pending stores in pending filter")
                        return False
                
                return True
                
            else:
                self.log(f"❌ Stores (pending) request failed with status {response.status_code}")
                self.log(f"Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Stores (pending) request failed: {str(e)}", "ERROR")
            return False
    
    def test_admin_stores_all(self):
        """Test GET /api/admin/stores"""
        self.log("Testing admin stores (all) endpoint...")
        
        try:
            response = self.session.get(f"{BASE_URL}/admin/stores")
            self.log(f"Stores (all) response status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                self.log(f"✅ Admin stores (all) endpoint working - returned {len(data)} stores")
                return True
                
            else:
                self.log(f"❌ Stores (all) request failed with status {response.status_code}")
                self.log(f"Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Stores (all) request failed: {str(e)}", "ERROR")
            return False
    
    def test_admin_reviews(self):
        """Test GET /api/admin/reviews"""
        self.log("Testing admin reviews endpoint...")
        
        try:
            response = self.session.get(f"{BASE_URL}/admin/reviews")
            self.log(f"Reviews response status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                self.log(f"✅ Admin reviews endpoint working - returned {len(data)} reviews")
                
                # Validate enriched data structure if there are reviews
                if data:
                    review = data[0]
                    required_fields = ["store_name", "user_name"]
                    missing_fields = [field for field in required_fields if field not in review]
                    
                    if missing_fields:
                        self.log(f"❌ Review object missing enriched fields: {missing_fields}")
                        return False
                    
                    self.log(f"Sample review enriched data: store_name='{review.get('store_name')}', user_name='{review.get('user_name')}'")
                
                return True
                
            else:
                self.log(f"❌ Reviews request failed with status {response.status_code}")
                self.log(f"Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Reviews request failed: {str(e)}", "ERROR")
            return False
    
    def test_admin_users(self):
        """Test GET /api/admin/users"""
        self.log("Testing admin users endpoint...")
        
        try:
            response = self.session.get(f"{BASE_URL}/admin/users")
            self.log(f"Users response status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                self.log(f"✅ Admin users endpoint working - returned {len(data)} users")
                
                # Validate structure if there are users
                if data:
                    user = data[0]
                    required_fields = ["user_id", "email", "name", "role"]
                    missing_fields = [field for field in required_fields if field not in user]
                    
                    if missing_fields:
                        self.log(f"❌ User object missing fields: {missing_fields}")
                        return False
                    
                    # Check that password_hash is not included
                    if "password_hash" in user:
                        self.log("❌ User object contains password_hash (security issue)")
                        return False
                
                return True
                
            else:
                self.log(f"❌ Users request failed with status {response.status_code}")
                self.log(f"Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Users request failed: {str(e)}", "ERROR")
            return False
    
    def test_admin_role_update(self):
        """Test PUT /api/admin/users/{user_id}/role (if we have a non-admin user)"""
        self.log("Testing admin role update endpoint...")
        
        try:
            # First get all users to find a non-admin user
            response = self.session.get(f"{BASE_URL}/admin/users")
            if response.status_code != 200:
                self.log("❌ Cannot get users list for role update test")
                return False
            
            users = response.json()
            non_admin_user = None
            
            for user in users:
                if user.get("role") != "admin" and user.get("user_id") != self.admin_user_id:
                    non_admin_user = user
                    break
            
            if not non_admin_user:
                self.log("⚠️ No non-admin user found to test role update - skipping test")
                return True
            
            user_id = non_admin_user["user_id"]
            original_role = non_admin_user["role"]
            
            # Test updating role to buyer (should be safe)
            response = self.session.put(f"{BASE_URL}/admin/users/{user_id}/role?role=buyer")
            self.log(f"Role update response status: {response.status_code}")
            
            if response.status_code == 200:
                # Restore original role
                restore_response = self.session.put(f"{BASE_URL}/admin/users/{user_id}/role?role={original_role}")
                if restore_response.status_code == 200:
                    self.log("✅ Admin role update endpoint working correctly")
                    return True
                else:
                    self.log(f"⚠️ Role update worked but failed to restore original role: {restore_response.status_code}")
                    return True
            else:
                self.log(f"❌ Role update failed with status {response.status_code}")
                self.log(f"Response: {response.text}")
                return False
                
        except Exception as e:
            self.log(f"❌ Role update request failed: {str(e)}", "ERROR")
            return False
    
    def run_all_tests(self):
        """Run all admin panel tests"""
        self.log("=== STARTING ADMIN PANEL TESTING ===")
        self.log(f"Backend URL: {BASE_URL}")
        
        results = {}
        
        # Test admin login first
        results["admin_login"] = self.test_admin_login()
        
        if not results["admin_login"]:
            self.log("❌ Cannot proceed without admin authentication")
            return results
        
        # Test all admin endpoints
        results["admin_dashboard"] = self.test_admin_dashboard()
        results["admin_stores_pending"] = self.test_admin_stores_with_status()
        results["admin_stores_all"] = self.test_admin_stores_all()
        results["admin_reviews"] = self.test_admin_reviews()
        results["admin_users"] = self.test_admin_users()
        results["admin_role_update"] = self.test_admin_role_update()
        
        # Summary
        self.log("=== TEST RESULTS SUMMARY ===")
        passed = sum(1 for result in results.values() if result)
        total = len(results)
        
        for test_name, result in results.items():
            status = "✅ PASS" if result else "❌ FAIL"
            self.log(f"{test_name}: {status}")
        
        self.log(f"Overall: {passed}/{total} tests passed")
        
        if passed == total:
            self.log("🎉 ALL ADMIN PANEL TESTS PASSED!")
        else:
            self.log("⚠️ Some admin panel tests failed")
        
        return results

if __name__ == "__main__":
    tester = AdminPanelTester()
    results = tester.run_all_tests()
    
    # Exit with error code if any tests failed
    if not all(results.values()):
        sys.exit(1)