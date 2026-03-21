#!/usr/bin/env python3
"""
Backend Testing Script for Distance Calculation in Product Endpoints
Tests the specific scenarios requested in the review.
"""

import requests
import json
import sys
from typing import Dict, Any, Optional

# Backend URL from frontend .env
BACKEND_URL = "https://geo-store-finder.preview.emergentagent.com/api"

# Test coordinates (Moscow)
TEST_LAT = 55.7558
TEST_LNG = 37.6173

class TestRunner:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, details: str):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details
        })
        
    def test_recent_products_with_coordinates(self):
        """Test GET /api/products/recent with user coordinates - should have distance field"""
        try:
            url = f"{BACKEND_URL}/products/recent"
            params = {
                "limit": 5,
                "user_lat": TEST_LAT,
                "user_lng": TEST_LNG
            }
            
            response = self.session.get(url, params=params)
            
            if response.status_code != 200:
                self.log_test(
                    "Recent products with coordinates - API response",
                    False,
                    f"Expected 200, got {response.status_code}: {response.text}"
                )
                return
                
            data = response.json()
            
            if not isinstance(data, list):
                self.log_test(
                    "Recent products with coordinates - Response format",
                    False,
                    f"Expected list, got {type(data)}"
                )
                return
                
            if len(data) == 0:
                self.log_test(
                    "Recent products with coordinates - Data availability",
                    False,
                    "No products returned - need products with stores that have coordinates"
                )
                return
                
            # Check each product for distance field
            products_with_distance = 0
            products_with_valid_distance = 0
            
            for i, product in enumerate(data):
                if "distance" in product:
                    products_with_distance += 1
                    distance = product["distance"]
                    
                    if distance is not None:
                        if isinstance(distance, (int, float)) and distance >= 0:
                            products_with_valid_distance += 1
                        else:
                            self.log_test(
                                f"Recent products with coordinates - Product {i+1} distance validation",
                                False,
                                f"Invalid distance value: {distance} (type: {type(distance)})"
                            )
                            return
                            
            self.log_test(
                "Recent products with coordinates - Distance field presence",
                products_with_distance == len(data),
                f"{products_with_distance}/{len(data)} products have distance field"
            )
            
            self.log_test(
                "Recent products with coordinates - Valid distance values",
                products_with_valid_distance > 0,
                f"{products_with_valid_distance}/{len(data)} products have valid distance values (non-null, numeric, >=0)"
            )
            
        except Exception as e:
            self.log_test(
                "Recent products with coordinates - Exception",
                False,
                f"Exception occurred: {str(e)}"
            )
            
    def test_recent_products_without_coordinates(self):
        """Test GET /api/products/recent without coordinates - should NOT have distance field or have null distance"""
        try:
            url = f"{BACKEND_URL}/products/recent"
            params = {"limit": 5}
            
            response = self.session.get(url, params=params)
            
            if response.status_code != 200:
                self.log_test(
                    "Recent products without coordinates - API response",
                    False,
                    f"Expected 200, got {response.status_code}: {response.text}"
                )
                return
                
            data = response.json()
            
            if not isinstance(data, list):
                self.log_test(
                    "Recent products without coordinates - Response format",
                    False,
                    f"Expected list, got {type(data)}"
                )
                return
                
            if len(data) == 0:
                self.log_test(
                    "Recent products without coordinates - Data availability",
                    False,
                    "No products returned"
                )
                return
                
            # Check that distance is null or not present
            all_distances_null = True
            for i, product in enumerate(data):
                if "distance" in product and product["distance"] is not None:
                    all_distances_null = False
                    self.log_test(
                        f"Recent products without coordinates - Product {i+1} distance should be null",
                        False,
                        f"Product has non-null distance: {product['distance']}"
                    )
                    return
                    
            self.log_test(
                "Recent products without coordinates - Distance field handling",
                all_distances_null,
                f"All {len(data)} products have null or missing distance field as expected"
            )
            
        except Exception as e:
            self.log_test(
                "Recent products without coordinates - Exception",
                False,
                f"Exception occurred: {str(e)}"
            )
            
    def test_search_products_with_distance_sort(self):
        """Test GET /api/products/search with distance sorting"""
        try:
            url = f"{BACKEND_URL}/products/search"
            params = {
                "q": "масло",
                "user_lat": TEST_LAT,
                "user_lng": TEST_LNG,
                "sort_by": "distance"
            }
            
            response = self.session.get(url, params=params)
            
            if response.status_code != 200:
                self.log_test(
                    "Search products with distance sort - API response",
                    False,
                    f"Expected 200, got {response.status_code}: {response.text}"
                )
                return
                
            data = response.json()
            
            if not isinstance(data, list):
                self.log_test(
                    "Search products with distance sort - Response format",
                    False,
                    f"Expected list, got {type(data)}"
                )
                return
                
            if len(data) == 0:
                self.log_test(
                    "Search products with distance sort - Data availability",
                    False,
                    "No search results returned for 'масло'"
                )
                return
                
            # Check distance field and sorting
            products_with_distance = 0
            products_with_valid_distance = 0
            distances = []
            
            for i, product in enumerate(data):
                if "distance" in product:
                    products_with_distance += 1
                    distance = product["distance"]
                    
                    if distance is not None:
                        if isinstance(distance, (int, float)) and distance >= 0:
                            products_with_valid_distance += 1
                            distances.append(distance)
                        else:
                            self.log_test(
                                f"Search products with distance sort - Product {i+1} distance validation",
                                False,
                                f"Invalid distance value: {distance} (type: {type(distance)})"
                            )
                            return
                    else:
                        distances.append(float('inf'))  # null distances should be at the end
                        
            self.log_test(
                "Search products with distance sort - Distance field presence",
                products_with_distance == len(data),
                f"{products_with_distance}/{len(data)} products have distance field"
            )
            
            self.log_test(
                "Search products with distance sort - Valid distance values",
                products_with_valid_distance > 0,
                f"{products_with_valid_distance}/{len(data)} products have valid distance values"
            )
            
            # Check if results are sorted by distance (ascending)
            if len(distances) > 1:
                is_sorted = all(distances[i] <= distances[i+1] for i in range(len(distances)-1))
                self.log_test(
                    "Search products with distance sort - Distance sorting",
                    is_sorted,
                    f"Distances: {distances[:5]}{'...' if len(distances) > 5 else ''} - {'Sorted' if is_sorted else 'Not sorted'}"
                )
            else:
                self.log_test(
                    "Search products with distance sort - Distance sorting",
                    True,
                    f"Only {len(distances)} result(s), sorting not applicable"
                )
                
        except Exception as e:
            self.log_test(
                "Search products with distance sort - Exception",
                False,
                f"Exception occurred: {str(e)}"
            )
            
    def test_search_products_without_coordinates(self):
        """Test GET /api/products/search without coordinates - distance should be null"""
        try:
            url = f"{BACKEND_URL}/products/search"
            params = {"q": "масло"}
            
            response = self.session.get(url, params=params)
            
            if response.status_code != 200:
                self.log_test(
                    "Search products without coordinates - API response",
                    False,
                    f"Expected 200, got {response.status_code}: {response.text}"
                )
                return
                
            data = response.json()
            
            if not isinstance(data, list):
                self.log_test(
                    "Search products without coordinates - Response format",
                    False,
                    f"Expected list, got {type(data)}"
                )
                return
                
            if len(data) == 0:
                self.log_test(
                    "Search products without coordinates - Data availability",
                    False,
                    "No search results returned for 'масло'"
                )
                return
                
            # Check that distance is null
            all_distances_null = True
            for i, product in enumerate(data):
                if "distance" in product and product["distance"] is not None:
                    all_distances_null = False
                    self.log_test(
                        f"Search products without coordinates - Product {i+1} distance should be null",
                        False,
                        f"Product has non-null distance: {product['distance']}"
                    )
                    return
                    
            self.log_test(
                "Search products without coordinates - Distance field handling",
                all_distances_null,
                f"All {len(data)} products have null or missing distance field as expected"
            )
            
        except Exception as e:
            self.log_test(
                "Search products without coordinates - Exception",
                False,
                f"Exception occurred: {str(e)}"
            )
            
    def run_all_tests(self):
        """Run all distance calculation tests"""
        print("=" * 80)
        print("DISTANCE CALCULATION TESTING - PRODUCT ENDPOINTS")
        print("=" * 80)
        print(f"Backend URL: {BACKEND_URL}")
        print(f"Test coordinates: {TEST_LAT}, {TEST_LNG} (Moscow)")
        print()
        
        # Test 1: Recent products with coordinates
        print("Test 1: GET /api/products/recent with user coordinates")
        print("-" * 50)
        self.test_recent_products_with_coordinates()
        print()
        
        # Test 2: Recent products without coordinates  
        print("Test 2: GET /api/products/recent without coordinates")
        print("-" * 50)
        self.test_recent_products_without_coordinates()
        print()
        
        # Test 3: Search products with distance sorting
        print("Test 3: GET /api/products/search with distance sorting")
        print("-" * 50)
        self.test_search_products_with_distance_sort()
        print()
        
        # Test 4: Search products without coordinates
        print("Test 4: GET /api/products/search without coordinates")
        print("-" * 50)
        self.test_search_products_without_coordinates()
        print()
        
        # Summary
        print("=" * 80)
        print("TEST SUMMARY")
        print("=" * 80)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Tests passed: {passed}/{total}")
        
        if passed == total:
            print("🎉 ALL TESTS PASSED - Distance calculation working correctly!")
        else:
            print("⚠️  SOME TESTS FAILED - Issues found with distance calculation")
            print("\nFailed tests:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
                    
        return passed == total

if __name__ == "__main__":
    runner = TestRunner()
    success = runner.run_all_tests()
    sys.exit(0 if success else 1)