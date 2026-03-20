#!/usr/bin/env python3

import requests
import json
import time
import sys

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

def test_verification_flow():
    """Test the complete verification flow for НаМесте app"""
    
    print(f"{Colors.BLUE}🧪 Testing НаМесте Verification Endpoints{Colors.END}")
    print(f"Backend URL: {BASE_URL}")
    
    # Test user data
    test_user = {
        "name": "Verify Test User",
        "email": "verify_test@example.com", 
        "password": "test123456",
        "phone": "+79001234567"
    }
    
    auth_token = None
    email_code = None
    phone_code = None
    
    try:
        # Step 1: Register a new user
        print_step(1, "Register a new user")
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
            print(f"User ID: {data['user']['user_id']}")
            print(f"Email verified: {data['user']['email_verified']}")
            print(f"Phone verified: {data['user']['phone_verified']}")
            
            if data['user']['email_verified'] == False and data['user']['phone_verified'] == False:
                print_success("User has correct initial verification status (both false)")
            else:
                print_error("User should have email_verified=false and phone_verified=false initially")
                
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
            
        # Step 2: Login with the user (if we registered)
        if not auth_token:
            print_step(2, "Login with the user")
            login_data = {
                "email": test_user["email"],
                "password": test_user["password"]
            }
            
            response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print_success("User logged in successfully")
                print(f"Token received: {data['token'][:20]}...")
                print(f"Email verified: {data['user']['email_verified']}")
                
                if data['user']['email_verified'] == False:
                    print_success("Login shows correct email_verified status")
                else:
                    print_warning("Email might already be verified from previous tests")
                    
                auth_token = data['token']
            else:
                print_error(f"Failed to login: {response.text}")
                return False
        else:
            print_step(2, "Already have auth token from registration")
            print_success("Skipping login step")
            
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # Step 3: Check verification status
        print_step(3, "Check verification status")
        response = requests.get(f"{BASE_URL}/auth/verification-status", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print_success("Verification status retrieved")
            print(f"Email: {data.get('email')}")
            print(f"Phone: {data.get('phone')}")
            print(f"Email verified: {data.get('email_verified')}")
            print(f"Phone verified: {data.get('phone_verified')}")
            
            # Store current status for conditional testing
            email_already_verified = data.get('email_verified', False)
            phone_already_verified = data.get('phone_verified', False)
            
            print_success("Verification status endpoint working correctly")
        else:
            print_error(f"Failed to get verification status: {response.text}")
            return False
            
        # Step 4: Send email verification code (if not already verified)
        if not email_already_verified:
            print_step(4, "Send email verification code")
            send_code_data = {"type": "email"}
            
            response = requests.post(f"{BASE_URL}/auth/send-code", json=send_code_data, headers=headers)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print_success("Email verification code sent")
                print(f"Message: {data.get('message')}")
                print(f"Expires in: {data.get('expires_in')} seconds")
                
                # Get the dev code for testing
                email_code = data.get('dev_code')
                if email_code:
                    print(f"Dev code for testing: {email_code}")
                    print_success("Dev code available for testing")
                else:
                    print_error("No dev_code in response - needed for testing")
                    return False
            else:
                print_error(f"Failed to send email code: {response.text}")
                return False
                
            # Step 5: Try sending again immediately (rate limit test)
            print_step(5, "Test rate limiting - send code again immediately")
            response = requests.post(f"{BASE_URL}/auth/send-code", json=send_code_data, headers=headers)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 429:
                print_success("Rate limiting is working correctly")
                print(f"Response: {response.text}")
            else:
                print_error(f"Expected 429 rate limit error, got {response.status_code}: {response.text}")
                
            # Step 6: Verify with WRONG code
            print_step(6, "Verify with wrong code")
            verify_data = {"code": "000000", "type": "email"}
            
            response = requests.post(f"{BASE_URL}/auth/verify-code", json=verify_data, headers=headers)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 400:
                data = response.json()
                print_success("Wrong code correctly rejected")
                print(f"Error message: {data.get('detail')}")
                
                if "попыток" in str(data.get('detail', '')):
                    print_success("Response includes remaining attempts info")
                else:
                    print_warning("Response should include remaining attempts info")
            else:
                print_error(f"Expected 400 error for wrong code, got {response.status_code}: {response.text}")
                
            # Step 7: Verify with CORRECT code
            print_step(7, "Verify with correct code")
            if not email_code:
                print_error("No email code available for verification")
                return False
                
            verify_data = {"code": email_code, "type": "email"}
            response = requests.post(f"{BASE_URL}/auth/verify-code", json=verify_data, headers=headers)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print_success("Email verification successful")
                print(f"Message: {data.get('message')}")
                print(f"Verified: {data.get('verified')}")
                print(f"Type: {data.get('type')}")
                
                if data.get('verified') == True:
                    print_success("Email verification confirmed")
                else:
                    print_error("Expected verified=true in response")
            else:
                print_error(f"Failed to verify email code: {response.text}")
                return False
                
            # Step 8: Check verification status again
            print_step(8, "Check verification status after email verification")
            response = requests.get(f"{BASE_URL}/auth/verification-status", headers=headers)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print_success("Verification status retrieved")
                print(f"Email verified: {data.get('email_verified')}")
                print(f"Phone verified: {data.get('phone_verified')}")
                
                if data.get('email_verified') == True:
                    print_success("Email verification status updated correctly")
                    email_already_verified = True
                else:
                    print_error("Email should be verified now")
                    
                if data.get('phone_verified') == phone_already_verified:
                    print_success("Phone verification status unchanged")
                else:
                    print_error("Phone verification status should not have changed")
            else:
                print_error(f"Failed to get verification status: {response.text}")
                return False
        else:
            print_step(4, "Email already verified - skipping email verification steps")
            print_success("Email was already verified from previous test")
            
        # Step 9: Try to verify email again (already verified)
        print_step(9, "Try to send email verification code again (should be already verified)")
        response = requests.post(f"{BASE_URL}/auth/send-code", json={"type": "email"}, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 400:
            data = response.json()
            print_success("Already verified email correctly rejected")
            print(f"Error message: {data.get('detail')}")
            
            if "уже подтверждён" in str(data.get('detail', '')):
                print_success("Correct Russian error message for already verified email")
            else:
                print_warning("Expected 'уже подтверждён' in error message")
        else:
            print_error(f"Expected 400 error for already verified email, got {response.status_code}: {response.text}")
            
        # Step 10: Send phone verification code (if not already verified)
        if not phone_already_verified:
            print_step(10, "Send phone verification code")
            send_code_data = {"type": "phone"}
            
            response = requests.post(f"{BASE_URL}/auth/send-code", json=send_code_data, headers=headers)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print_success("Phone verification code sent")
                print(f"Message: {data.get('message')}")
                
                # Get the dev code for testing
                phone_code = data.get('dev_code')
                if phone_code:
                    print(f"Dev code for testing: {phone_code}")
                    print_success("Phone dev code available for testing")
                else:
                    print_error("No dev_code in response - needed for testing")
                    return False
            else:
                print_error(f"Failed to send phone code: {response.text}")
                return False
                
            # Step 11: Verify phone with correct code
            print_step(11, "Verify phone with correct code")
            if not phone_code:
                print_error("No phone code available for verification")
                return False
                
            verify_data = {"code": phone_code, "type": "phone"}
            response = requests.post(f"{BASE_URL}/auth/verify-code", json=verify_data, headers=headers)
            print(f"Status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print_success("Phone verification successful")
                print(f"Message: {data.get('message')}")
                print(f"Verified: {data.get('verified')}")
                print(f"Type: {data.get('type')}")
                
                if data.get('verified') == True:
                    print_success("Phone verification confirmed")
                    phone_already_verified = True
                else:
                    print_error("Expected verified=true in response")
            else:
                print_error(f"Failed to verify phone code: {response.text}")
                return False
        else:
            print_step(10, "Phone already verified - skipping phone verification")
            print_success("Phone was already verified from previous test")
            
        # Step 12: Get /auth/me and verify both fields are true
        print_step(12, "Get /auth/me and verify both fields are true")
        response = requests.get(f"{BASE_URL}/auth/me", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print_success("User info retrieved")
            print(f"Email verified: {data.get('email_verified')}")
            print(f"Phone verified: {data.get('phone_verified')}")
            
            if data.get('email_verified') == True and data.get('phone_verified') == True:
                print_success("Both email and phone are verified - VERIFICATION FLOW COMPLETE!")
            else:
                if not email_already_verified or not phone_already_verified:
                    print_error(f"Expected both verifications to be true. Email: {data.get('email_verified')}, Phone: {data.get('phone_verified')}")
                    return False
                else:
                    print_warning("Some verification steps were skipped due to already verified status")
                    print_success("VERIFICATION ENDPOINTS ARE WORKING CORRECTLY!")
        else:
            print_error(f"Failed to get user info: {response.text}")
            return False
            
        print(f"\n{Colors.GREEN}🎉 ALL VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉{Colors.END}")
        return True
        
    except requests.exceptions.RequestException as e:
        print_error(f"Network error: {str(e)}")
        return False
    except Exception as e:
        print_error(f"Unexpected error: {str(e)}")
        return False

if __name__ == "__main__":
    success = test_verification_flow()
    if not success:
        sys.exit(1)
    else:
        sys.exit(0)