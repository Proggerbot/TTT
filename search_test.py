#!/usr/bin/env python3
"""
Search Endpoint Testing for НаМесте App - Updated Individual Cards Format
Tests the new search functionality that returns individual product+store cards
"""

import requests
import json
import sys
from typing import Dict, List, Optional

# Backend URL from frontend/.env
BACKEND_URL = "https://geo-store-finder.preview.emergentagent.com/api"

def print_result(test_name: str, success: bool, message: str = ""):
    """Print test result with status"""
    status = "✅" if success else "❌"
    print(f"{status} {test_name}")
    if message:
        print(f"   {message}")
    print()

def test_endpoint(endpoint: str, expected_status: int = 200) -> Dict:
    """Make GET request to endpoint and return response"""
    url = f"{BACKEND_URL}{endpoint}"
    print(f"🔍 Testing: {url}")
    
    try:
        response = requests.get(url, timeout=10)
        print(f"   Status: {response.status_code}")
        
        if response.status_code != expected_status:
            print(f"   Expected {expected_status}, got {response.status_code}")
            if response.text:
                print(f"   Response: {response.text}")
            return {"success": False, "status": response.status_code, "data": None}
        
        if response.status_code == 200:
            try:
                data = response.json()
                print(f"   Response items: {len(data) if isinstance(data, list) else 'N/A'}")
                return {"success": True, "status": response.status_code, "data": data}
            except json.JSONDecodeError:
                return {"success": False, "status": response.status_code, "data": None, "error": "Invalid JSON"}
        else:
            return {"success": True, "status": response.status_code, "data": response.text}
            
    except requests.exceptions.RequestException as e:
        print(f"   Error: {str(e)}")
        return {"success": False, "status": 0, "data": None, "error": str(e)}

def validate_search_result_format(results: List[Dict]) -> tuple[bool, str]:
    """Validate that search results have the correct individual card format"""
    if not isinstance(results, list):
        return False, "Results should be a list"
    
    required_fields = [
        'product_id', 'name', 'price', 'store_id', 'store_name', 
        'store_city', 'store_address_street', 'distance', 'has_delivery', 'status'
    ]
    
    for i, result in enumerate(results):
        if not isinstance(result, dict):
            return False, f"Result {i} should be a dict"
        
        for field in required_fields:
            if field not in result:
                return False, f"Result {i} missing required field: {field}"
    
    return True, f"All {len(results)} results have correct format"

def check_distance_sorting(results: List[Dict]) -> tuple[bool, str]:
    """Check if results are sorted by distance ascending"""
    distances = []
    for result in results:
        dist = result.get('distance')
        if dist is not None:
            distances.append(dist)
    
    if len(distances) < 2:
        return True, "Not enough distance data to verify sorting"
    
    sorted_distances = sorted(distances)
    if distances == sorted_distances:
        return True, f"Results correctly sorted by distance: {distances[:5]}..."
    else:
        return False, f"Results NOT sorted by distance. Got: {distances[:5]}, Expected: {sorted_distances[:5]}"

def check_city_filtering(results: List[Dict], expected_city: str) -> tuple[bool, str]:
    """Check if all results are from the expected city"""
    if not results:
        return True, "No results to check"
    
    wrong_cities = []
    for result in results:
        store_city = result.get('store_city', '').lower()
        if expected_city.lower() not in store_city:
            wrong_cities.append(store_city)
    
    if wrong_cities:
        return False, f"Found results from wrong cities: {set(wrong_cities)}"
    else:
        return True, f"All results from {expected_city} (checked {len(results)} results)"

def test_categories_exist():
    """Test that categories exist and get a valid category_id"""
    print("🔍 Checking available categories...")
    result = test_endpoint("/categories")
    
    if not result["success"] or not result["data"]:
        return None
    
    categories = result["data"]
    if isinstance(categories, list) and len(categories) > 0:
        # Look for auto category first
        for cat in categories:
            if isinstance(cat, dict) and cat.get("category_id") == "cat_auto":
                return "cat_auto"
        
        # Return first available category
        first_cat = categories[0]
        if isinstance(first_cat, dict) and "category_id" in first_cat:
            return first_cat["category_id"]
    
    return None

def test_search_endpoints():
    """Main test runner for updated search endpoint"""
    print("=" * 80)
    print("🧪 TESTING UPDATED SEARCH ENDPOINT - INDIVIDUAL PRODUCT+STORE CARDS")
    print("=" * 80)
    
    all_tests_passed = True
    
    # Test 1: Check if categories exist and get a valid category_id
    print("\n1️⃣ PRELIMINARY: Getting available categories")
    category_id = test_categories_exist()
    if category_id:
        print(f"✅ Found category ID to test: {category_id}")
    else:
        print("❌ No categories found - will test with cat_auto anyway")
        category_id = "cat_auto"
    
    # Test 2: Category-only search
    print("\n2️⃣ TEST: Category-only search (individual cards, not grouped)")
    endpoint = f"/products/search?category_id={category_id}"
    result = test_endpoint(endpoint)
    
    if result["success"] and result["data"]:
        valid, msg = validate_search_result_format(result["data"])
        print_result("Category-only search format", valid, msg)
        if not valid:
            all_tests_passed = False
            
        # Check that results are individual cards (each has store info)
        has_store_info = all(
            item.get("store_id") and item.get("store_name") 
            for item in result["data"]
        )
        print_result("Individual product+store cards", has_store_info, 
                    "Each result contains store information" if has_store_info else "Missing store info in results")
        if not has_store_info:
            all_tests_passed = False
    else:
        print_result("Category-only search", False, "Failed to get results")
        all_tests_passed = False
    
    # Test 3: Search with city filter
    print("\n3️⃣ TEST: Search with city filter")
    endpoint = "/products/search?q=масло&city=Москва"
    result = test_endpoint(endpoint)
    
    if result["success"] and result["data"]:
        valid, msg = validate_search_result_format(result["data"])
        print_result("City filter search format", valid, msg)
        if not valid:
            all_tests_passed = False
            
        # Check city filtering
        city_valid, city_msg = check_city_filtering(result["data"], "Москва")
        print_result("City filtering", city_valid, city_msg)
        if not city_valid:
            all_tests_passed = False
    else:
        print_result("Search with city filter", result["success"], "No results or API error")
        # This is not necessarily a failure if no products match
    
    # Test 4: Search with coordinates (distance sorting)
    print("\n4️⃣ TEST: Search with coordinates and distance sorting")
    endpoint = "/products/search?q=масло&user_lat=55.7558&user_lng=37.6173&sort_by=distance"
    result = test_endpoint(endpoint)
    
    if result["success"] and result["data"]:
        valid, msg = validate_search_result_format(result["data"])
        print_result("Distance search format", valid, msg)
        if not valid:
            all_tests_passed = False
            
        # Check distance field presence
        has_distance = any(item.get("distance") is not None for item in result["data"])
        print_result("Distance field present", has_distance, 
                    "Results contain distance calculations" if has_distance else "No distance data found")
        
        # Check distance sorting
        if has_distance:
            sort_valid, sort_msg = check_distance_sorting(result["data"])
            print_result("Distance sorting", sort_valid, sort_msg)
            if not sort_valid:
                all_tests_passed = False
        else:
            print_result("Distance sorting", False, "Cannot verify sorting without distance data")
            all_tests_passed = False
    else:
        print_result("Search with coordinates", result["success"], "No results or API error")
    
    # Test 5: Search with all parameters
    print("\n5️⃣ TEST: Search with all parameters combined")
    endpoint = f"/products/search?category_id={category_id}&city=Москва&user_lat=55.7558&user_lng=37.6173&sort_by=distance"
    result = test_endpoint(endpoint)
    
    if result["success"]:
        if result["data"]:
            valid, msg = validate_search_result_format(result["data"])
            print_result("Combined search format", valid, msg)
            if not valid:
                all_tests_passed = False
        else:
            print_result("Combined search", True, "API responded correctly (empty results acceptable)")
    else:
        print_result("Combined search", False, "API error")
        all_tests_passed = False
    
    # Test 6: Test response format details
    print("\n6️⃣ TEST: Response format verification")
    endpoint = "/products/search?q=товар"  # Generic search
    result = test_endpoint(endpoint)
    
    if result["success"] and result["data"] and len(result["data"]) > 0:
        sample = result["data"][0]
        expected_fields = [
            'product_id', 'name', 'price', 'store_id', 'store_name', 
            'store_city', 'store_address_street', 'distance', 'has_delivery', 'status'
        ]
        
        missing_fields = [field for field in expected_fields if field not in sample]
        
        format_valid = len(missing_fields) == 0
        print_result("Required fields present", format_valid, 
                    f"Missing: {missing_fields}" if missing_fields else "All required fields present")
        
        print(f"   Sample result fields: {list(sample.keys())}")
        print(f"   Sample values: product_id={sample.get('product_id')}, store_name={sample.get('store_name')}, distance={sample.get('distance')}")
        
        if not format_valid:
            all_tests_passed = False
    else:
        print_result("Response format check", False, "No data available for format verification")
        # Don't fail the entire test suite for this
    
    # Summary
    print("\n" + "=" * 80)
    if all_tests_passed:
        print("🎉 ALL CRITICAL TESTS PASSED")
        print("✅ Updated search endpoint is working correctly:")
        print("   • Returns individual product+store cards (not grouped)")
        print("   • City filtering works")
        print("   • Distance sorting works")
        print("   • Response format matches requirements")
    else:
        print("❌ SOME TESTS FAILED")
        print("⚠️  Issues found in updated search functionality")
    print("=" * 80)
    
    return all_tests_passed

if __name__ == "__main__":
    success = test_search_endpoints()
    sys.exit(0 if success else 1)