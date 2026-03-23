from fastapi import FastAPI, APIRouter, HTTPException, Depends, Query, Response, Request
from fastapi.security import HTTPBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import httpx
import random
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'nameste_db')]

# JWT Settings
JWT_SECRET = os.environ.get('JWT_SECRET', 'nameste-super-secret-key-2025')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_DAYS = 7

# Create the main app
app = FastAPI(title="НаМесте API", version="1.0.0")

# Create a router with /api prefix
api_router = APIRouter(prefix="/api")

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== ENUMS ====================

class UserRole(str, Enum):
    GUEST = "guest"
    BUYER = "buyer"
    STORE = "store"
    ADMIN = "admin"

class StoreStatus(str, Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"
    BLOCKED = "blocked"

class ProductStatus(str, Enum):
    IN_STOCK = "in_stock"
    LOW_STOCK = "low_stock"
    ON_ORDER = "on_order"
    COMING_SOON = "coming_soon"
    OUT_OF_STOCK = "out_of_stock"

class ModerationStatus(str, Enum):
    PUBLISHED = "published"
    ON_MODERATION = "on_moderation"
    REJECTED = "rejected"

class PaymentMethod(str, Enum):
    CASH = "cash"
    CARD = "card"
    TRANSFER = "transfer"

class VerificationType(str, Enum):
    EMAIL = "email"
    PHONE = "phone"

# ==================== MODELS ====================

# User Models
class UserBase(BaseModel):
    email: EmailStr
    name: str
    phone: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None
    picture: Optional[str] = None

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(UserBase):
    user_id: str
    role: UserRole = UserRole.BUYER
    email_verified: bool = False
    phone_verified: bool = False
    created_at: datetime
    updated_at: Optional[datetime] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None
    picture: Optional[str] = None

# Verification Models
class SendVerificationCode(BaseModel):
    type: VerificationType  # "email" or "phone"
    target: Optional[str] = None  # email or phone number (uses account email/phone if not provided)

class VerifyCode(BaseModel):
    code: str
    type: VerificationType

# Category Models
class CategoryBase(BaseModel):
    name: str
    icon: str
    slug: str
    parent_id: Optional[str] = None
    synonyms: List[str] = []

class Category(CategoryBase):
    category_id: str
    created_at: datetime

class CategoryCreate(CategoryBase):
    pass

# Store Models
class StoreAddress(BaseModel):
    street: str
    city: str
    district: Optional[str] = None
    postal_code: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None

class WorkingHours(BaseModel):
    monday: Optional[str] = None
    tuesday: Optional[str] = None
    wednesday: Optional[str] = None
    thursday: Optional[str] = None
    friday: Optional[str] = None
    saturday: Optional[str] = None
    sunday: Optional[str] = None

class StoreBase(BaseModel):
    name: str
    description: Optional[str] = None
    address: StoreAddress
    phone: str
    email: Optional[EmailStr] = None
    website: Optional[str] = None
    working_hours: Optional[WorkingHours] = None
    payment_methods: List[PaymentMethod] = [PaymentMethod.CASH, PaymentMethod.CARD]
    has_delivery: bool = False
    delivery_radius: Optional[float] = None
    categories: List[str] = []
    photos: List[str] = []

class StoreCreate(StoreBase):
    password: str
    inn: Optional[str] = None
    ogrn: Optional[str] = None

class Store(StoreBase):
    store_id: str
    owner_id: str
    status: StoreStatus = StoreStatus.PENDING
    rating: float = 0.0
    reviews_count: int = 0
    views_count: int = 0
    calls_count: int = 0
    created_at: datetime
    updated_at: Optional[datetime] = None
    verified_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
    moderator_comment: Optional[str] = None
    moderated_by: Optional[str] = None
    moderated_at: Optional[datetime] = None
    inn: Optional[str] = None
    ogrn: Optional[str] = None
    documents: List[str] = []

class StoreUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    address: Optional[StoreAddress] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = None
    working_hours: Optional[WorkingHours] = None
    payment_methods: Optional[List[PaymentMethod]] = None
    has_delivery: Optional[bool] = None
    delivery_radius: Optional[float] = None
    categories: Optional[List[str]] = None
    photos: Optional[List[str]] = None

# Product Models
class ProductBase(BaseModel):
    name: str
    description: Optional[str] = None
    category_id: str
    price: float
    old_price: Optional[float] = None
    quantity: Optional[int] = None
    quantity_text: Optional[str] = None  # "много", "мало", "1-2 шт"
    status: ProductStatus = ProductStatus.IN_STOCK
    sku: Optional[str] = None
    barcode: Optional[str] = None
    brand: Optional[str] = None
    manufacturer: Optional[str] = None
    characteristics: Optional[Dict[str, Any]] = None
    photos: List[str] = []
    video_url: Optional[str] = None
    expiry_date: Optional[datetime] = None

class ProductCreate(ProductBase):
    pass

class Product(ProductBase):
    product_id: str
    store_id: str
    store_name: Optional[str] = None
    views_count: int = 0
    likes_count: int = 0
    created_at: datetime
    updated_at: Optional[datetime] = None
    is_promoted: bool = False
    promotion_type: Optional[str] = None
    moderation_status: str = "published"
    rejection_reason: Optional[str] = None
    reports_count: int = 0

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[str] = None
    price: Optional[float] = None
    old_price: Optional[float] = None
    quantity: Optional[int] = None
    quantity_text: Optional[str] = None
    status: Optional[ProductStatus] = None
    sku: Optional[str] = None
    barcode: Optional[str] = None
    brand: Optional[str] = None
    manufacturer: Optional[str] = None
    characteristics: Optional[Dict[str, Any]] = None
    photos: Optional[List[str]] = None
    video_url: Optional[str] = None
    expiry_date: Optional[datetime] = None

# Search Models
class SearchResult(BaseModel):
    """Individual product in a specific store - NOT grouped"""
    product_id: str
    name: str
    description: Optional[str] = None
    category_id: str
    price: float
    old_price: Optional[float] = None
    photo: Optional[str] = None
    brand: Optional[str] = None
    # Store info
    store_id: str
    store_name: str
    store_city: Optional[str] = None
    store_address_street: Optional[str] = None
    store_rating: float = 0
    store_phone: Optional[str] = None
    has_delivery: bool = False
    # Distance and status
    distance: Optional[float] = None  # Exact distance in km
    status: Optional[str] = None
    quantity_text: Optional[str] = None

class ProductInStore(BaseModel):
    store_id: str
    store_name: str
    store_address: StoreAddress
    store_phone: str
    store_rating: float
    price: float
    status: ProductStatus
    quantity_text: Optional[str] = None
    distance: Optional[float] = None
    updated_at: Optional[datetime] = None
    has_delivery: bool = False
    is_open_now: bool = True

# Favorite Models
class FavoriteCreate(BaseModel):
    item_id: str
    item_type: str  # "product" or "store"

class Favorite(BaseModel):
    favorite_id: str
    user_id: str
    item_id: str
    item_type: str
    created_at: datetime

# Subscription Models
class SubscriptionCreate(BaseModel):
    product_name: str
    category_id: Optional[str] = None
    max_price: Optional[float] = None

class Subscription(BaseModel):
    subscription_id: str
    user_id: str
    product_name: str
    category_id: Optional[str] = None
    max_price: Optional[float] = None
    created_at: datetime
    last_notified: Optional[datetime] = None

# Review Models
class ReviewCreate(BaseModel):
    store_id: str
    rating: int = Field(ge=1, le=5)
    text: Optional[str] = None
    photos: List[str] = []

class Review(BaseModel):
    review_id: str
    user_id: str
    user_name: str
    store_id: str
    rating: int
    text: Optional[str] = None
    photos: List[str] = []
    created_at: datetime
    is_verified_purchase: bool = False

# Promotion Models
class PromotionCreate(BaseModel):
    product_id: str
    promotion_type: str  # "discount", "gift", "day_deal", "happy_hours"
    description: Optional[str] = None
    start_date: datetime
    end_date: datetime
    happy_hours_start: Optional[str] = None
    happy_hours_end: Optional[str] = None

class Promotion(PromotionCreate):
    promotion_id: str
    store_id: str
    created_at: datetime

# Notification Model
class Notification(BaseModel):
    notification_id: str
    user_id: str
    title: str
    message: str
    type: str  # "price_drop", "new_product", "store_update", "system"
    read: bool = False
    data: Optional[Dict[str, Any]] = None
    created_at: datetime

# Price Report Model
class PriceReportCreate(BaseModel):
    product_id: str
    store_id: str
    reported_price: float
    location: Optional[str] = None

class PriceReport(PriceReportCreate):
    report_id: str
    user_id: str
    created_at: datetime
    verified: bool = False

# Availability Report Model
class AvailabilityReportCreate(BaseModel):
    product_id: str
    store_id: str
    is_available: bool

class AvailabilityReport(AvailabilityReportCreate):
    report_id: str
    user_id: str
    created_at: datetime

# Auth Response
class AuthResponse(BaseModel):
    user: User
    token: str
    token_type: str = "bearer"

class StoreAuthResponse(BaseModel):
    store: Store
    token: str
    token_type: str = "bearer"

# Stats Models
class StoreStats(BaseModel):
    total_products: int = 0
    total_views: int = 0
    total_calls: int = 0
    today_views: int = 0
    today_calls: int = 0
    popular_products: List[Dict[str, Any]] = []
    recent_searches: List[str] = []

# ==================== HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRATION_DAYS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(request: Request) -> Optional[dict]:
    # Try cookie first
    session_token = request.cookies.get("session_token")
    if session_token:
        session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
        if session:
            expires_at = session.get("expires_at")
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at > datetime.now(timezone.utc):
                user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
                if user:
                    return user
    
    # Try Authorization header
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
        try:
            payload = decode_token(token)
            user = await db.users.find_one({"user_id": payload["user_id"]}, {"_id": 0})
            if user:
                return user
        except:
            pass
    
    return None

async def require_user(request: Request) -> dict:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user

async def require_store(request: Request) -> dict:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    if user.get("role") != UserRole.STORE:
        raise HTTPException(status_code=403, detail="Store access required")
    
    store = await db.stores.find_one({"owner_id": user["user_id"]}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    return store

async def require_admin(request: Request) -> dict:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    if user.get("role") != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=AuthResponse)
async def register_user(data: UserCreate):
    """Register a new buyer user with email/password"""
    existing = await db.users.find_one({"email": data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    user_doc = {
        "user_id": user_id,
        "email": data.email,
        "name": data.name,
        "phone": data.phone,
        "password_hash": hash_password(data.password),
        "role": UserRole.BUYER,
        "email_verified": False,
        "phone_verified": False,
        "created_at": now,
        "updated_at": now
    }
    
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id, UserRole.BUYER)
    
    user_response = User(
        user_id=user_id,
        email=data.email,
        name=data.name,
        phone=data.phone,
        role=UserRole.BUYER,
        email_verified=False,
        phone_verified=False,
        created_at=now
    )
    
    return AuthResponse(user=user_response, token=token)

@api_router.post("/auth/login", response_model=AuthResponse)
async def login_user(data: UserLogin, response: Response):
    """Login with email/password"""
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_token(user["user_id"], user.get("role", UserRole.BUYER))
    
    # Also create session for cookie-based auth
    session_token = f"session_{uuid.uuid4().hex}"
    expires_at = datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRATION_DAYS)
    
    await db.user_sessions.insert_one({
        "user_id": user["user_id"],
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": datetime.now(timezone.utc)
    })
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=JWT_EXPIRATION_DAYS * 24 * 60 * 60
    )
    
    user_response = User(
        user_id=user["user_id"],
        email=user["email"],
        name=user["name"],
        phone=user.get("phone"),
        city=user.get("city"),
        district=user.get("district"),
        picture=user.get("picture"),
        role=user.get("role", UserRole.BUYER),
        email_verified=user.get("email_verified", False),
        phone_verified=user.get("phone_verified", False),
        created_at=user["created_at"]
    )
    
    return AuthResponse(user=user_response, token=token)

@api_router.post("/auth/google/session")
async def google_oauth_session(request: Request, response: Response):
    """Exchange Google OAuth session_id for user session"""
    # REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Exchange session_id with Emergent Auth
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        oauth_data = resp.json()
    
    email = oauth_data.get("email")
    name = oauth_data.get("name")
    picture = oauth_data.get("picture")
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        role = existing_user.get("role", UserRole.BUYER)
        # Update user info
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture, "updated_at": datetime.now(timezone.utc)}}
        )
    else:
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        role = UserRole.BUYER
        now = datetime.now(timezone.utc)
        
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "role": role,
            "created_at": now,
            "updated_at": now
        })
    
    # Create session
    session_token = f"session_{uuid.uuid4().hex}"
    expires_at = datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRATION_DAYS)
    
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": datetime.now(timezone.utc)
    })
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=JWT_EXPIRATION_DAYS * 24 * 60 * 60
    )
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    token = create_token(user_id, role)
    
    return {
        "user": User(**{k: v for k, v in user.items() if k != "password_hash"}),
        "token": token,
        "session_token": session_token
    }

@api_router.get("/auth/me")
async def get_current_user_info(request: Request):
    """Get current authenticated user"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    user_data = {k: v for k, v in user.items() if k not in ("password_hash", "_id")}
    # Ensure verification fields have defaults for older accounts
    user_data.setdefault("email_verified", False)
    user_data.setdefault("phone_verified", False)
    return User(**user_data)

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.put("/auth/profile")
async def update_profile(data: UserUpdate, request: Request):
    """Update user profile"""
    user = await require_user(request)
    
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": update_data}
    )
    
    updated_user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    user_data = {k: v for k, v in updated_user.items() if k not in ("password_hash", "_id")}
    user_data.setdefault("email_verified", False)
    user_data.setdefault("phone_verified", False)
    return User(**user_data)

# ==================== VERIFICATION ====================

VERIFICATION_CODE_EXPIRY_MINUTES = 5
VERIFICATION_CODE_LENGTH = 6

def generate_verification_code() -> str:
    """Generate a 6-digit verification code"""
    return str(random.randint(100000, 999999))

async def send_email_code(email: str, code: str):
    """Send verification code via email.
    TODO: Integrate with real email service (SendGrid, Mailgun, SMTP).
    Currently logs the code for development."""
    logger.info(f"📧 VERIFICATION CODE for {email}: {code}")
    # TODO: Replace with actual email sending:
    # import sendgrid
    # sg = sendgrid.SendGridAPIClient(api_key=os.environ.get('SENDGRID_API_KEY'))
    # message = Mail(from_email='noreply@nameste.ru', to_emails=email, 
    #                subject='Код подтверждения НаМесте', 
    #                html_content=f'Ваш код: <b>{code}</b>')
    # sg.send(message)
    return True

async def send_sms_code(phone: str, code: str):
    """Send verification code via SMS.
    TODO: Integrate with real SMS service (Twilio, SMS.ru, etc.).
    Currently logs the code for development."""
    logger.info(f"📱 SMS VERIFICATION CODE for {phone}: {code}")
    # TODO: Replace with actual SMS sending:
    # from twilio.rest import Client
    # client = Client(os.environ['TWILIO_SID'], os.environ['TWILIO_AUTH_TOKEN'])
    # client.messages.create(body=f'НаМесте: Ваш код {code}', 
    #                        from_=os.environ['TWILIO_PHONE'], to=phone)
    return True

@api_router.post("/auth/send-code")
async def send_verification_code(data: SendVerificationCode, request: Request):
    """Send a 6-digit verification code via email or SMS"""
    user = await require_user(request)
    user_id = user["user_id"]
    
    if data.type == VerificationType.EMAIL:
        target = data.target or user.get("email")
        if not target:
            raise HTTPException(status_code=400, detail="Email не указан")
        
        # Check if already verified
        if user.get("email_verified"):
            raise HTTPException(status_code=400, detail="Email уже подтверждён")
    
    elif data.type == VerificationType.PHONE:
        target = data.target or user.get("phone")
        if not target:
            raise HTTPException(status_code=400, detail="Номер телефона не указан. Добавьте номер в профиле.")
        
        # Check if already verified
        if user.get("phone_verified"):
            raise HTTPException(status_code=400, detail="Телефон уже подтверждён")
    else:
        raise HTTPException(status_code=400, detail="Неверный тип верификации")
    
    # Rate limiting: max 1 code per 60 seconds
    recent_code = await db.verification_codes.find_one({
        "user_id": user_id,
        "type": data.type,
        "created_at": {"$gte": datetime.now(timezone.utc) - timedelta(seconds=60)}
    })
    if recent_code:
        raise HTTPException(status_code=429, detail="Подождите 60 секунд перед повторной отправкой")
    
    # Generate code
    code = generate_verification_code()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=VERIFICATION_CODE_EXPIRY_MINUTES)
    
    # Invalidate previous codes
    await db.verification_codes.update_many(
        {"user_id": user_id, "type": data.type, "used": False},
        {"$set": {"used": True}}
    )
    
    # Save code to DB
    await db.verification_codes.insert_one({
        "code_id": f"vcode_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "type": data.type,
        "target": target,
        "code": code,
        "expires_at": expires_at,
        "used": False,
        "attempts": 0,
        "created_at": now,
    })
    
    # Send code
    if data.type == VerificationType.EMAIL:
        await send_email_code(target, code)
    else:
        await send_sms_code(target, code)
    
    # In development mode, return the code in response
    # TODO: Remove dev_code in production
    return {
        "message": f"Код отправлен на {'email' if data.type == VerificationType.EMAIL else 'телефон'}: {target}",
        "expires_in": VERIFICATION_CODE_EXPIRY_MINUTES * 60,
        "dev_code": code  # REMOVE IN PRODUCTION
    }

@api_router.post("/auth/verify-code")
async def verify_code(data: VerifyCode, request: Request):
    """Verify a 6-digit code sent via email or SMS"""
    user = await require_user(request)
    user_id = user["user_id"]
    
    # Find the latest unused code for this user and type
    code_doc = await db.verification_codes.find_one(
        {
            "user_id": user_id,
            "type": data.type,
            "used": False,
            "expires_at": {"$gte": datetime.now(timezone.utc)},
        },
        sort=[("created_at", -1)]
    )
    
    if not code_doc:
        raise HTTPException(status_code=400, detail="Код истёк или не найден. Запросите новый код.")
    
    # Check max attempts (5)
    if code_doc.get("attempts", 0) >= 5:
        await db.verification_codes.update_one(
            {"code_id": code_doc["code_id"]},
            {"$set": {"used": True}}
        )
        raise HTTPException(status_code=400, detail="Слишком много попыток. Запросите новый код.")
    
    # Increment attempts
    await db.verification_codes.update_one(
        {"code_id": code_doc["code_id"]},
        {"$inc": {"attempts": 1}}
    )
    
    # Verify code
    if code_doc["code"] != data.code:
        remaining = 5 - code_doc.get("attempts", 0) - 1
        raise HTTPException(
            status_code=400, 
            detail=f"Неверный код. Осталось попыток: {remaining}"
        )
    
    # Mark code as used
    await db.verification_codes.update_one(
        {"code_id": code_doc["code_id"]},
        {"$set": {"used": True}}
    )
    
    # Update user verification status
    if data.type == VerificationType.EMAIL:
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"email_verified": True, "updated_at": datetime.now(timezone.utc)}}
        )
    elif data.type == VerificationType.PHONE:
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"phone_verified": True, "updated_at": datetime.now(timezone.utc)}}
        )
    
    return {
        "message": f"{'Email' if data.type == VerificationType.EMAIL else 'Телефон'} успешно подтверждён!",
        "verified": True,
        "type": data.type
    }

@api_router.get("/auth/verification-status")
async def get_verification_status(request: Request):
    """Get current user's verification status"""
    user = await require_user(request)
    return {
        "email": user.get("email"),
        "phone": user.get("phone"),
        "email_verified": user.get("email_verified", False),
        "phone_verified": user.get("phone_verified", False),
    }

# ==================== STORE AUTH ====================

@api_router.post("/stores/register", response_model=StoreAuthResponse)
async def register_store(data: StoreCreate, response: Response):
    """Register a new store"""
    existing_email = await db.users.find_one({"email": data.email}, {"_id": 0})
    if existing_email:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    store_id = f"store_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    # Create store owner user
    user_doc = {
        "user_id": user_id,
        "email": data.email,
        "name": data.name,
        "phone": data.phone,
        "password_hash": hash_password(data.password),
        "role": UserRole.STORE,
        "email_verified": False,
        "phone_verified": False,
        "created_at": now
    }
    await db.users.insert_one(user_doc)
    
    # Create store
    store_doc = {
        "store_id": store_id,
        "owner_id": user_id,
        "name": data.name,
        "description": data.description,
        "address": data.address.dict(),
        "phone": data.phone,
        "email": data.email,
        "website": data.website,
        "working_hours": data.working_hours.dict() if data.working_hours else None,
        "payment_methods": [pm.value for pm in data.payment_methods],
        "has_delivery": data.has_delivery,
        "delivery_radius": data.delivery_radius,
        "categories": data.categories,
        "photos": data.photos,
        "inn": data.inn,
        "ogrn": data.ogrn,
        "status": StoreStatus.PENDING,
        "rating": 0.0,
        "reviews_count": 0,
        "views_count": 0,
        "calls_count": 0,
        "created_at": now
    }
    await db.stores.insert_one(store_doc)
    
    token = create_token(user_id, UserRole.STORE)
    
    # Create session
    session_token = f"session_{uuid.uuid4().hex}"
    expires_at = datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRATION_DAYS)
    
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": now
    })
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=JWT_EXPIRATION_DAYS * 24 * 60 * 60
    )
    
    store_response = Store(
        store_id=store_id,
        owner_id=user_id,
        name=data.name,
        description=data.description,
        address=data.address,
        phone=data.phone,
        email=data.email,
        website=data.website,
        working_hours=data.working_hours,
        payment_methods=data.payment_methods,
        has_delivery=data.has_delivery,
        delivery_radius=data.delivery_radius,
        categories=data.categories,
        photos=data.photos,
        status=StoreStatus.PENDING,
        created_at=now
    )
    
    return StoreAuthResponse(store=store_response, token=token)

# ==================== CATEGORIES ====================

@api_router.get("/categories", response_model=List[Category])
async def get_categories():
    """Get all categories"""
    categories = await db.categories.find({}, {"_id": 0}).to_list(100)
    return [Category(**cat) for cat in categories]

@api_router.post("/categories", response_model=Category)
async def create_category(data: CategoryCreate, request: Request):
    """Create a new category (admin only)"""
    user = await get_current_user(request)
    if not user or user.get("role") != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    category_id = f"cat_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc)
    
    cat_doc = {
        "category_id": category_id,
        **data.dict(),
        "created_at": now
    }
    await db.categories.insert_one(cat_doc)
    
    return Category(**cat_doc)

@api_router.put("/categories/{category_id}", response_model=Category)
async def update_category(category_id: str, data: CategoryCreate, request: Request):
    """Update category (admin only)"""
    await require_admin(request)
    
    result = await db.categories.update_one(
        {"category_id": category_id},
        {"$set": data.dict()}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    
    cat = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    return Category(**cat)

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str, request: Request):
    """Delete category (admin only)"""
    await require_admin(request)
    
    result = await db.categories.delete_one({"category_id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    
    return {"message": "Category deleted"}

# ==================== PRODUCTS ====================

@api_router.get("/products", response_model=List[Product])
async def get_products(
    category_id: Optional[str] = None,
    store_id: Optional[str] = None,
    search: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    status: Optional[ProductStatus] = None,
    sort_by: Optional[str] = "created_at",
    sort_order: Optional[str] = "desc",
    limit: int = Query(default=50, le=100),
    offset: int = 0
):
    """Get products with filters"""
    query = {}
    
    if category_id:
        query["category_id"] = category_id
    if store_id:
        query["store_id"] = store_id
    if status:
        query["status"] = status
    if min_price is not None:
        query["price"] = {"$gte": min_price}
    if max_price is not None:
        query.setdefault("price", {})["$lte"] = max_price
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"brand": {"$regex": search, "$options": "i"}}
        ]
    
    sort_dir = -1 if sort_order == "desc" else 1
    
    products = await db.products.find(query, {"_id": 0}).sort(sort_by, sort_dir).skip(offset).limit(limit).to_list(limit)
    
    # Add store names
    for product in products:
        store = await db.stores.find_one({"store_id": product["store_id"]}, {"_id": 0, "name": 1})
        if store:
            product["store_name"] = store["name"]
    
    return [Product(**p) for p in products]

def is_store_open_now(working_hours: Optional[dict]) -> bool:
    """Check if store is currently open based on working hours"""
    if not working_hours:
        return True  # Assume open if no hours specified
    
    now = datetime.now()
    day_names = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    today = day_names[now.weekday()]
    
    hours_today = working_hours.get(today)
    if not hours_today:
        return False
    
    # Parse hours like "09:00-21:00"
    try:
        if '-' in hours_today:
            open_time, close_time = hours_today.split('-')
            open_hour, open_min = map(int, open_time.strip().split(':'))
            close_hour, close_min = map(int, close_time.strip().split(':'))
            
            current_minutes = now.hour * 60 + now.minute
            open_minutes = open_hour * 60 + open_min
            close_minutes = close_hour * 60 + close_min
            
            return open_minutes <= current_minutes <= close_minutes
    except:
        pass
    
    return True  # Default to open if can't parse

def calculate_distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate distance between two points using Haversine formula (more accurate)"""
    import math
    R = 6371  # Earth's radius in km
    
    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlng / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    
    return R * c

@api_router.get("/products/search")
async def search_products(
    q: Optional[str] = None,
    category_id: Optional[str] = None,
    city: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    has_delivery: Optional[bool] = None,
    is_open_now: Optional[bool] = None,
    accepts_card: Optional[bool] = None,
    accepts_cash: Optional[bool] = None,
    radius: Optional[str] = None,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
    sort_by: Optional[str] = "distance",  # distance (default), price, price_desc, rating
    limit: int = Query(default=50, le=200),
    offset: int = 0,
    request: Request = None
):
    """Search products — returns individual product+store cards sorted by distance.
    Each product at a different store is a separate result card."""
    
    if not q and not category_id:
        return []
    
    # Save search to history
    user = await get_current_user(request)
    if user and q:
        await db.search_history.insert_one({
            "history_id": f"hist_{uuid.uuid4().hex[:12]}",
            "user_id": user["user_id"],
            "query": q,
            "created_at": datetime.now(timezone.utc)
        })
    
    # Build product query
    query = {}
    if q and q.strip():
        import re as re_module
        escaped_q = re_module.escape(q.strip())
        query["$or"] = [
            {"name": {"$regex": escaped_q, "$options": "i"}},
            {"description": {"$regex": escaped_q, "$options": "i"}},
            {"brand": {"$regex": escaped_q, "$options": "i"}}
        ]
    if category_id:
        query["category_id"] = category_id
    if min_price is not None:
        query["price"] = {"$gte": min_price}
    if max_price is not None:
        query.setdefault("price", {})["$lte"] = max_price
    
    products = await db.products.find(query, {"_id": 0}).to_list(500)
    if not products:
        return []
    
    # Get stores
    store_ids = list(set(p["store_id"] for p in products))
    store_query = {"store_id": {"$in": store_ids}, "status": StoreStatus.VERIFIED}
    if has_delivery:
        store_query["has_delivery"] = True
    if accepts_card:
        store_query["payment_methods"] = {"$in": ["card"]}
    if accepts_cash:
        store_query["payment_methods"] = {"$in": ["cash"]}
    # City filter
    if city:
        store_query["address.city"] = {"$regex": city, "$options": "i"}
    
    stores = await db.stores.find(store_query, {"_id": 0}).to_list(500)
    
    has_user_location = user_lat is not None and user_lng is not None
    
    # Process stores: calculate distance, apply filters
    store_map = {}
    for store in stores:
        if is_open_now and not is_store_open_now(store.get("working_hours")):
            continue
        
        distance = None
        if has_user_location:
            s_lat = store.get("address", {}).get("lat")
            s_lng = store.get("address", {}).get("lng")
            if s_lat and s_lng:
                distance = round(calculate_distance_km(user_lat, user_lng, s_lat, s_lng), 2)
            
            # Radius filter
            if radius and distance is not None:
                radius_km = {"500m": 0.5, "1km": 1.0, "3km": 3.0, "5km": 5.0, "10km": 10.0, "city": 50.0}.get(radius, 50.0)
                if distance > radius_km:
                    continue
        
        store["_distance"] = distance
        store_map[store["store_id"]] = store
    
    # Build individual product+store results
    results = []
    for product in products:
        store = store_map.get(product["store_id"])
        if not store:
            continue
        
        store_addr = store.get("address", {})
        results.append(SearchResult(
            product_id=product["product_id"],
            name=product["name"],
            description=product.get("description"),
            category_id=product["category_id"],
            price=product["price"],
            old_price=product.get("old_price"),
            photo=product["photos"][0] if product.get("photos") else None,
            brand=product.get("brand"),
            store_id=store["store_id"],
            store_name=store["name"],
            store_city=store_addr.get("city"),
            store_address_street=store_addr.get("street"),
            store_rating=store.get("rating", 0),
            store_phone=store.get("phone"),
            has_delivery=store.get("has_delivery", False),
            distance=store.get("_distance"),
            status=product.get("status"),
            quantity_text=product.get("quantity_text"),
        ))
    
    # Sort — default by distance ascending (same city first, then by distance)
    if sort_by == "distance":
        # Primary: user's city products first, then by distance ascending
        def distance_sort_key(r):
            d = r.distance if r.distance is not None else 9999
            return d
        results.sort(key=distance_sort_key)
    elif sort_by == "price":
        results.sort(key=lambda x: x.price)
    elif sort_by == "price_desc":
        results.sort(key=lambda x: x.price, reverse=True)
    elif sort_by == "rating":
        results.sort(key=lambda x: x.store_rating, reverse=True)
    
    return results[offset:offset + limit]

@api_router.get("/products/trending")
async def get_trending_products(limit: int = 10):
    """Get trending/most searched products"""
    # Get most common search terms
    pipeline = [
        {"$group": {"_id": "$query", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": limit}
    ]
    trending = await db.search_history.aggregate(pipeline).to_list(limit)
    return [{"query": t["_id"], "count": t["count"]} for t in trending if t["_id"]]

@api_router.get("/products/recent")
async def get_recent_products(
    limit: int = 20,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None
):
    """Get recently added products with optional distance calculation"""
    products = await db.products.find(
        {"status": {"$in": [ProductStatus.IN_STOCK, ProductStatus.LOW_STOCK]}},
        {"_id": 0}
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    has_location = user_lat is not None and user_lng is not None
    
    # Add store info and distance
    for product in products:
        store = await db.stores.find_one(
            {"store_id": product["store_id"]},
            {"_id": 0, "name": 1, "address": 1}
        )
        if store:
            product["store_name"] = store["name"]
            if has_location and store.get("address", {}).get("lat") and store.get("address", {}).get("lng"):
                product["distance"] = round(calculate_distance_km(
                    user_lat, user_lng,
                    store["address"]["lat"], store["address"]["lng"]
                ), 2)
            else:
                product["distance"] = None
        else:
            product["distance"] = None
    
    return products

@api_router.get("/products/{product_id}")
async def get_product(
    product_id: str,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None
):
    """Get product details with all stores that have it, sorted by distance if location provided"""
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Increment views
    await db.products.update_one(
        {"product_id": product_id},
        {"$inc": {"views_count": 1}}
    )
    
    # Find same product in other stores (by name)
    import re
    escaped_name = re.escape(product['name'])
    similar_products = await db.products.find(
        {
            "name": {"$regex": f"^{escaped_name}$", "$options": "i"},
            "status": {"$in": [ProductStatus.IN_STOCK, ProductStatus.LOW_STOCK, ProductStatus.ON_ORDER]}
        },
        {"_id": 0}
    ).to_list(50)
    
    has_user_location = user_lat is not None and user_lng is not None
    
    # Get store info for each product
    stores_with_product = []
    for p in similar_products:
        store = await db.stores.find_one(
            {"store_id": p["store_id"], "status": StoreStatus.VERIFIED},
            {"_id": 0}
        )
        if store:
            distance = None
            if has_user_location:
                store_lat = store.get("address", {}).get("lat")
                store_lng = store.get("address", {}).get("lng")
                if store_lat and store_lng:
                    distance = round(calculate_distance_km(user_lat, user_lng, store_lat, store_lng), 2)
            
            stores_with_product.append(ProductInStore(
                store_id=store["store_id"],
                store_name=store["name"],
                store_address=StoreAddress(**store["address"]),
                store_phone=store["phone"],
                store_rating=store.get("rating", 0),
                price=p["price"],
                status=p["status"],
                quantity_text=p.get("quantity_text"),
                distance=distance,
                updated_at=p.get("updated_at"),
                has_delivery=store.get("has_delivery", False)
            ))
    
    # Sort stores by distance (ascending) if user location provided
    if has_user_location:
        stores_with_product.sort(key=lambda s: s.distance if s.distance is not None else 999)
    
    # Get store name for main product
    store = await db.stores.find_one({"store_id": product["store_id"]}, {"_id": 0, "name": 1})
    product["store_name"] = store["name"] if store else None
    
    return {
        "product": Product(**product),
        "stores": stores_with_product
    }

@api_router.post("/products", response_model=Product)
async def create_product(data: ProductCreate, request: Request):
    """Create a new product (store only)"""
    store = await require_store(request)
    
    # Duplicate check: same store + same name + same brand
    dup_query: dict = {
        "store_id": store["store_id"],
        "name": {"$regex": f"^{data.name.strip()}$", "$options": "i"},
    }
    if data.brand:
        dup_query["brand"] = {"$regex": f"^{data.brand.strip()}$", "$options": "i"}
    if data.manufacturer:
        dup_query["manufacturer"] = {"$regex": f"^{data.manufacturer.strip()}$", "$options": "i"}
    
    existing = await db.products.find_one(dup_query)
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Товар с таким названием и производителем уже существует в вашем магазине"
        )
    
    product_id = f"prod_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    product_doc = {
        "product_id": product_id,
        "store_id": store["store_id"],
        **data.dict(),
        "views_count": 0,
        "likes_count": 0,
        "created_at": now,
        "updated_at": now,
        "moderation_status": "published",
        "reports_count": 0,
    }
    
    await db.products.insert_one(product_doc)
    product_doc["store_name"] = store["name"]
    
    return Product(**product_doc)

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, data: ProductUpdate, request: Request):
    """Update a product (store only)"""
    store = await require_store(request)
    
    product = await db.products.find_one(
        {"product_id": product_id, "store_id": store["store_id"]},
        {"_id": 0}
    )
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    await db.products.update_one(
        {"product_id": product_id},
        {"$set": update_data}
    )
    
    updated = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    updated["store_name"] = store["name"]
    return Product(**updated)

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str, request: Request):
    """Delete a product (store only)"""
    store = await require_store(request)
    
    result = await db.products.delete_one({
        "product_id": product_id,
        "store_id": store["store_id"]
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    
    return {"message": "Product deleted"}

@api_router.post("/products/{product_id}/like")
async def like_product(product_id: str, request: Request):
    """Like a product"""
    user = await require_user(request)
    
    # Check if already liked
    existing = await db.product_likes.find_one({
        "user_id": user["user_id"],
        "product_id": product_id
    })
    
    if existing:
        # Unlike
        await db.product_likes.delete_one({"_id": existing["_id"]})
        await db.products.update_one({"product_id": product_id}, {"$inc": {"likes_count": -1}})
        return {"liked": False}
    else:
        # Like
        await db.product_likes.insert_one({
            "user_id": user["user_id"],
            "product_id": product_id,
            "created_at": datetime.now(timezone.utc)
        })
        await db.products.update_one({"product_id": product_id}, {"$inc": {"likes_count": 1}})
        return {"liked": True}

# ==================== STORES ====================

@api_router.get("/stores", response_model=List[Store])
async def get_stores(
    category: Optional[str] = None,
    has_delivery: Optional[bool] = None,
    verified_only: bool = True,
    search: Optional[str] = None,
    limit: int = Query(default=50, le=100),
    offset: int = 0
):
    """Get stores with filters"""
    query = {}
    
    if verified_only:
        query["status"] = StoreStatus.VERIFIED
    if category:
        query["categories"] = category
    if has_delivery is not None:
        query["has_delivery"] = has_delivery
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}}
        ]
    
    stores = await db.stores.find(query, {"_id": 0}).skip(offset).limit(limit).to_list(limit)
    return [Store(**s) for s in stores]

@api_router.get("/stores/my")
async def get_my_store(request: Request):
    """Get current user's store"""
    store = await require_store(request)
    return Store(**store)


@api_router.get("/stores/nearby")
async def get_nearby_stores_route(
    user_lat: float,
    user_lng: float,
    limit: int = Query(default=20, le=50),
    category: Optional[str] = None,
    has_delivery: Optional[bool] = None,
    max_distance_km: Optional[float] = None,
):
    """Get stores sorted by distance from user location (ascending)"""
    query = {"status": StoreStatus.VERIFIED}
    
    if category:
        query["categories"] = category
    if has_delivery:
        query["has_delivery"] = True
    
    stores = await db.stores.find(query, {"_id": 0}).to_list(500)
    
    stores_with_distance = []
    for store in stores:
        store_lat = store.get("address", {}).get("lat")
        store_lng = store.get("address", {}).get("lng")
        
        if store_lat and store_lng:
            distance = round(calculate_distance_km(user_lat, user_lng, store_lat, store_lng), 2)
        else:
            distance = None
        
        if max_distance_km and distance is not None and distance > max_distance_km:
            continue
        
        store["distance"] = distance
        stores_with_distance.append(store)
    
    stores_with_distance.sort(key=lambda s: s.get("distance") if s.get("distance") is not None else 9999)
    stores_with_distance = stores_with_distance[:limit]
    
    result = []
    for store in stores_with_distance:
        products_count = await db.products.count_documents({"store_id": store["store_id"]})
        result.append({
            "store": Store(**{k: v for k, v in store.items() if k not in ("_id", "distance")}),
            "distance": store.get("distance"),
            "products_count": products_count,
        })
    
    return result

@api_router.get("/stores/{store_id}")
async def get_store(store_id: str):
    """Get store details"""
    store = await db.stores.find_one({"store_id": store_id}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    
    # Increment views
    await db.stores.update_one({"store_id": store_id}, {"$inc": {"views_count": 1}})
    
    # Get products count
    products_count = await db.products.count_documents({"store_id": store_id})
    
    return {
        "store": Store(**store),
        "products_count": products_count
    }

@api_router.put("/stores/my", response_model=Store)
async def update_my_store(data: StoreUpdate, request: Request):
    """Update current user's store"""
    store = await require_store(request)
    
    update_data = {}
    for k, v in data.dict().items():
        if v is not None:
            if k == "address" and v:
                update_data["address"] = v
            elif k == "working_hours" and v:
                update_data["working_hours"] = v
            elif k == "payment_methods" and v:
                update_data["payment_methods"] = [pm.value if hasattr(pm, 'value') else pm for pm in v]
            else:
                update_data[k] = v
    
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    await db.stores.update_one(
        {"store_id": store["store_id"]},
        {"$set": update_data}
    )
    
    updated = await db.stores.find_one({"store_id": store["store_id"]}, {"_id": 0})
    return Store(**updated)

@api_router.get("/stores/{store_id}/products", response_model=List[Product])
async def get_store_products(
    store_id: str,
    category_id: Optional[str] = None,
    status: Optional[ProductStatus] = None,
    limit: int = Query(default=50, le=100),
    offset: int = 0
):
    """Get products of a specific store"""
    query = {"store_id": store_id}
    if category_id:
        query["category_id"] = category_id
    if status:
        query["status"] = status
    
    products = await db.products.find(query, {"_id": 0}).skip(offset).limit(limit).to_list(limit)
    
    # Get store name
    store = await db.stores.find_one({"store_id": store_id}, {"_id": 0, "name": 1})
    store_name = store["name"] if store else None
    
    for p in products:
        p["store_name"] = store_name
    
    return [Product(**p) for p in products]

@api_router.post("/stores/{store_id}/call")
async def record_store_call(store_id: str):
    """Record a call to store (when user clicks phone number)"""
    await db.stores.update_one({"store_id": store_id}, {"$inc": {"calls_count": 1}})
    return {"message": "Call recorded"}


# ==================== FAVORITES ====================

@api_router.get("/favorites")
async def get_favorites(
    request: Request,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None
):
    """Get user's favorites with optional distance calculation"""
    user = await require_user(request)
    
    favorites = await db.favorites.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(100)
    
    has_location = user_lat is not None and user_lng is not None
    result = {"products": [], "stores": []}
    
    for fav in favorites:
        if fav["item_type"] == "product":
            product = await db.products.find_one({"product_id": fav["item_id"]}, {"_id": 0})
            if product:
                store = await db.stores.find_one({"store_id": product["store_id"]}, {"_id": 0, "name": 1, "address": 1})
                product["store_name"] = store["name"] if store else None
                if has_location and store and store.get("address", {}).get("lat") and store.get("address", {}).get("lng"):
                    product["distance"] = round(calculate_distance_km(
                        user_lat, user_lng,
                        store["address"]["lat"], store["address"]["lng"]
                    ), 2)
                else:
                    product["distance"] = None
                result["products"].append(product)
        elif fav["item_type"] == "store":
            store = await db.stores.find_one({"store_id": fav["item_id"]}, {"_id": 0})
            if store:
                if has_location and store.get("address", {}).get("lat") and store.get("address", {}).get("lng"):
                    store["distance"] = round(calculate_distance_km(
                        user_lat, user_lng,
                        store["address"]["lat"], store["address"]["lng"]
                    ), 2)
                result["stores"].append(Store(**store))
    
    return result

@api_router.post("/favorites")
async def add_favorite(data: FavoriteCreate, request: Request):
    """Add item to favorites"""
    user = await require_user(request)
    
    existing = await db.favorites.find_one({
        "user_id": user["user_id"],
        "item_id": data.item_id,
        "item_type": data.item_type
    })
    
    if existing:
        return {"message": "Already in favorites", "favorite_id": existing["favorite_id"]}
    
    favorite_id = f"fav_{uuid.uuid4().hex[:12]}"
    
    await db.favorites.insert_one({
        "favorite_id": favorite_id,
        "user_id": user["user_id"],
        "item_id": data.item_id,
        "item_type": data.item_type,
        "created_at": datetime.now(timezone.utc)
    })
    
    return {"message": "Added to favorites", "favorite_id": favorite_id}

@api_router.delete("/favorites/{item_type}/{item_id}")
async def remove_favorite(item_type: str, item_id: str, request: Request):
    """Remove item from favorites"""
    user = await require_user(request)
    
    result = await db.favorites.delete_one({
        "user_id": user["user_id"],
        "item_id": item_id,
        "item_type": item_type
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Favorite not found")
    
    return {"message": "Removed from favorites"}

# ==================== SUBSCRIPTIONS ====================

@api_router.get("/subscriptions", response_model=List[Subscription])
async def get_subscriptions(request: Request):
    """Get user's subscriptions"""
    user = await require_user(request)
    
    subs = await db.subscriptions.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(100)
    
    return [Subscription(**s) for s in subs]

@api_router.post("/subscriptions", response_model=Subscription)
async def create_subscription(data: SubscriptionCreate, request: Request):
    """Subscribe to product alerts"""
    user = await require_user(request)
    
    sub_id = f"sub_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    sub_doc = {
        "subscription_id": sub_id,
        "user_id": user["user_id"],
        **data.dict(),
        "created_at": now
    }
    
    await db.subscriptions.insert_one(sub_doc)
    return Subscription(**sub_doc)

@api_router.delete("/subscriptions/{subscription_id}")
async def delete_subscription(subscription_id: str, request: Request):
    """Delete subscription"""
    user = await require_user(request)
    
    result = await db.subscriptions.delete_one({
        "subscription_id": subscription_id,
        "user_id": user["user_id"]
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Subscription not found")
    
    return {"message": "Subscription deleted"}

# ==================== REVIEWS ====================

@api_router.get("/stores/{store_id}/reviews", response_model=List[Review])
async def get_store_reviews(store_id: str, limit: int = 20, offset: int = 0):
    """Get reviews for a store"""
    reviews = await db.reviews.find(
        {"store_id": store_id},
        {"_id": 0}
    ).sort("created_at", -1).skip(offset).limit(limit).to_list(limit)
    
    return [Review(**r) for r in reviews]

@api_router.post("/reviews", response_model=Review)
async def create_review(data: ReviewCreate, request: Request):
    """Create a review for a store"""
    user = await require_user(request)
    
    # Check if store exists
    store = await db.stores.find_one({"store_id": data.store_id}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    
    review_id = f"rev_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    review_doc = {
        "review_id": review_id,
        "user_id": user["user_id"],
        "user_name": user["name"],
        "store_id": data.store_id,
        "rating": data.rating,
        "text": data.text,
        "photos": data.photos,
        "created_at": now,
        "is_verified_purchase": False
    }
    
    await db.reviews.insert_one(review_doc)
    
    # Update store rating
    all_reviews = await db.reviews.find({"store_id": data.store_id}, {"_id": 0, "rating": 1}).to_list(1000)
    avg_rating = sum(r["rating"] for r in all_reviews) / len(all_reviews)
    
    await db.stores.update_one(
        {"store_id": data.store_id},
        {"$set": {"rating": round(avg_rating, 1), "reviews_count": len(all_reviews)}}
    )
    
    return Review(**review_doc)

@api_router.get("/reviews/my", response_model=List[Review])
async def get_my_reviews(request: Request):
    """Get current user's reviews"""
    user = await require_user(request)
    
    reviews = await db.reviews.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return [Review(**r) for r in reviews]

# ==================== SEARCH HISTORY ====================

@api_router.get("/search-history")
async def get_search_history(request: Request, limit: int = 20):
    """Get user's search history"""
    user = await require_user(request)
    
    history = await db.search_history.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    return history

@api_router.delete("/search-history")
async def clear_search_history(request: Request):
    """Clear user's search history"""
    user = await require_user(request)
    
    await db.search_history.delete_many({"user_id": user["user_id"]})
    return {"message": "Search history cleared"}

# ==================== NOTIFICATIONS ====================

@api_router.get("/notifications", response_model=List[Notification])
async def get_notifications(request: Request, unread_only: bool = False, limit: int = 50):
    """Get user's notifications"""
    user = await require_user(request)
    
    query = {"user_id": user["user_id"]}
    if unread_only:
        query["read"] = False
    
    notifications = await db.notifications.find(query, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    
    return [Notification(**n) for n in notifications]

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, request: Request):
    """Mark notification as read"""
    user = await require_user(request)
    
    await db.notifications.update_one(
        {"notification_id": notification_id, "user_id": user["user_id"]},
        {"$set": {"read": True}}
    )
    
    return {"message": "Marked as read"}

@api_router.put("/notifications/read-all")
async def mark_all_notifications_read(request: Request):
    """Mark all notifications as read"""
    user = await require_user(request)
    
    await db.notifications.update_many(
        {"user_id": user["user_id"]},
        {"$set": {"read": True}}
    )
    
    return {"message": "All marked as read"}

# ==================== PROMOTIONS ====================

@api_router.get("/promotions")
async def get_active_promotions(category_id: Optional[str] = None, limit: int = 20):
    """Get active promotions"""
    now = datetime.now(timezone.utc)
    
    query = {
        "start_date": {"$lte": now},
        "end_date": {"$gte": now}
    }
    
    promotions = await db.promotions.find(query, {"_id": 0}).limit(limit).to_list(limit)
    
    # Get product details
    result = []
    for promo in promotions:
        product = await db.products.find_one({"product_id": promo["product_id"]}, {"_id": 0})
        if product:
            if category_id and product["category_id"] != category_id:
                continue
            store = await db.stores.find_one({"store_id": promo["store_id"]}, {"_id": 0, "name": 1})
            result.append({
                "promotion": Promotion(**promo),
                "product": Product(**{**product, "store_name": store["name"] if store else None})
            })
    
    return result

@api_router.post("/promotions", response_model=Promotion)
async def create_promotion(data: PromotionCreate, request: Request):
    """Create a promotion (store only)"""
    store = await require_store(request)
    
    # Verify product belongs to store
    product = await db.products.find_one({
        "product_id": data.product_id,
        "store_id": store["store_id"]
    })
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    promo_id = f"promo_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    promo_doc = {
        "promotion_id": promo_id,
        "store_id": store["store_id"],
        **data.dict(),
        "created_at": now
    }
    
    await db.promotions.insert_one(promo_doc)
    
    # Update product promotion status
    await db.products.update_one(
        {"product_id": data.product_id},
        {"$set": {"is_promoted": True, "promotion_type": data.promotion_type}}
    )
    
    return Promotion(**promo_doc)

@api_router.delete("/promotions/{promotion_id}")
async def delete_promotion(promotion_id: str, request: Request):
    """Delete a promotion (store only)"""
    store = await require_store(request)
    
    promo = await db.promotions.find_one({
        "promotion_id": promotion_id,
        "store_id": store["store_id"]
    }, {"_id": 0})
    
    if not promo:
        raise HTTPException(status_code=404, detail="Promotion not found")
    
    await db.promotions.delete_one({"promotion_id": promotion_id})
    
    # Update product promotion status
    await db.products.update_one(
        {"product_id": promo["product_id"]},
        {"$set": {"is_promoted": False, "promotion_type": None}}
    )
    
    return {"message": "Promotion deleted"}

# ==================== PRICE REPORTS ====================

@api_router.post("/price-reports", response_model=PriceReport)
async def report_lower_price(data: PriceReportCreate, request: Request):
    """Report a lower price found elsewhere"""
    user = await require_user(request)
    
    report_id = f"price_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    report_doc = {
        "report_id": report_id,
        "user_id": user["user_id"],
        **data.dict(),
        "created_at": now,
        "verified": False
    }
    
    await db.price_reports.insert_one(report_doc)
    return PriceReport(**report_doc)

# ==================== AVAILABILITY REPORTS ====================

@api_router.post("/availability-reports")
async def report_availability(data: AvailabilityReportCreate, request: Request):
    """Report product availability (народный контроль)"""
    user = await require_user(request)
    
    report_id = f"avail_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    await db.availability_reports.insert_one({
        "report_id": report_id,
        "user_id": user["user_id"],
        **data.dict(),
        "created_at": now
    })
    
    # Check if 3+ reports say product is unavailable
    if not data.is_available:
        reports = await db.availability_reports.find({
            "product_id": data.product_id,
            "store_id": data.store_id,
            "is_available": False,
            "created_at": {"$gte": now - timedelta(hours=24)}
        }).to_list(10)
        
        if len(reports) >= 3:
            await db.products.update_one(
                {"product_id": data.product_id, "store_id": data.store_id},
                {"$set": {"status": ProductStatus.OUT_OF_STOCK}}
            )
            
            # Notify store
            store = await db.stores.find_one({"store_id": data.store_id}, {"_id": 0})
            if store:
                await db.notifications.insert_one({
                    "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
                    "user_id": store["owner_id"],
                    "title": "Товар отмечен как отсутствующий",
                    "message": f"Покупатели сообщают, что товар отсутствует в вашем магазине. Пожалуйста, проверьте наличие.",
                    "type": "system",
                    "data": {"product_id": data.product_id},
                    "read": False,
                    "created_at": now
                })
    
    return {"message": "Report submitted", "report_id": report_id}

# ==================== STORE STATS ====================

@api_router.get("/stores/my/stats", response_model=StoreStats)
async def get_store_stats(request: Request):
    """Get store statistics"""
    store = await require_store(request)
    
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    
    # Get counts
    total_products = await db.products.count_documents({"store_id": store["store_id"]})
    
    # Get popular products
    popular = await db.products.find(
        {"store_id": store["store_id"]},
        {"_id": 0}
    ).sort("views_count", -1).limit(5).to_list(5)
    
    # Get recent searches that found this store
    store_products = await db.products.find(
        {"store_id": store["store_id"]},
        {"_id": 0, "name": 1}
    ).to_list(100)
    product_names = [p["name"].lower() for p in store_products]
    
    return StoreStats(
        total_products=total_products,
        total_views=store.get("views_count", 0),
        total_calls=store.get("calls_count", 0),
        today_views=0,  # Would need more detailed tracking
        today_calls=0,
        popular_products=[{"product_id": p["product_id"], "name": p["name"], "views": p["views_count"]} for p in popular]
    )

# ==================== ADMIN ENDPOINTS ====================


@api_router.get("/admin/dashboard")
async def get_admin_dashboard(request: Request):
    """Admin dashboard — all key metrics in one request"""
    await require_admin(request)
    
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    yesterday = now - timedelta(days=1)
    
    # ---- Store metrics ----
    total_stores = await db.stores.count_documents({})
    verified_stores = await db.stores.count_documents({"status": StoreStatus.VERIFIED})
    pending_stores = await db.stores.count_documents({"status": StoreStatus.PENDING})
    blocked_stores = await db.stores.count_documents({"status": StoreStatus.BLOCKED})
    
    # ---- User metrics ----
    total_users = await db.users.count_documents({})
    # Active in last 24h (users who logged in or searched)
    active_24h = await db.search_history.distinct("user_id", {
        "created_at": {"$gte": yesterday}
    })
    active_users_24h = len(active_24h)
    
    # ---- Product metrics ----
    total_products = await db.products.count_documents({})
    
    # ---- Search metrics ----
    searches_today = await db.search_history.count_documents({
        "created_at": {"$gte": today_start}
    })
    
    # ---- Charts: Store registrations by day (last 7 days) ----
    store_reg_by_day = []
    for i in range(6, -1, -1):
        day_start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        count = await db.stores.count_documents({
            "created_at": {"$gte": day_start, "$lt": day_end}
        })
        store_reg_by_day.append({
            "date": day_start.strftime("%d.%m"),
            "day": day_start.strftime("%a"),
            "count": count
        })
    
    # ---- Charts: Search queries by day (last 7 days) ----
    search_by_day = []
    for i in range(6, -1, -1):
        day_start = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        count = await db.search_history.count_documents({
            "created_at": {"$gte": day_start, "$lt": day_end}
        })
        search_by_day.append({
            "date": day_start.strftime("%d.%m"),
            "day": day_start.strftime("%a"),
            "count": count
        })
    
    # ---- Last 10 registered stores ----
    recent_stores_raw = await db.stores.find(
        {}, {"_id": 0, "store_id": 1, "name": 1, "status": 1, "created_at": 1, "address.city": 1, "owner_id": 1}
    ).sort("created_at", -1).limit(10).to_list(10)
    
    recent_stores = []
    for s in recent_stores_raw:
        recent_stores.append({
            "store_id": s["store_id"],
            "name": s["name"],
            "status": s.get("status", "pending"),
            "city": s.get("address", {}).get("city", ""),
            "created_at": s.get("created_at", now).isoformat() if s.get("created_at") else None,
        })
    
    # ---- Last 10 reports/complaints ----
    recent_reports_raw = await db.price_reports.find(
        {}, {"_id": 0}
    ).sort("created_at", -1).limit(10).to_list(10)
    
    recent_reports = []
    for r in recent_reports_raw:
        # Get product name
        product = await db.products.find_one({"product_id": r.get("product_id")}, {"_id": 0, "name": 1})
        store = await db.stores.find_one({"store_id": r.get("store_id")}, {"_id": 0, "name": 1})
        recent_reports.append({
            "report_id": r.get("report_id", ""),
            "product_name": product["name"] if product else "Неизвестный товар",
            "store_name": store["name"] if store else "Неизвестный магазин",
            "is_available": r.get("is_available", True),
            "reporter_id": r.get("reporter_id", ""),
            "created_at": r.get("created_at", now).isoformat() if r.get("created_at") else None,
        })
    
    # ---- Last 10 reviews (for "check new reviews") ----
    recent_reviews_raw = await db.reviews.find(
        {}, {"_id": 0}
    ).sort("created_at", -1).limit(10).to_list(10)
    
    recent_reviews = []
    for rv in recent_reviews_raw:
        store = await db.stores.find_one({"store_id": rv.get("store_id")}, {"_id": 0, "name": 1})
        recent_reviews.append({
            "review_id": rv.get("review_id", ""),
            "store_name": store["name"] if store else "Неизвестный",
            "rating": rv.get("rating", 0),
            "comment": rv.get("comment", ""),
            "user_name": rv.get("user_name", ""),
            "created_at": rv.get("created_at", now).isoformat() if rv.get("created_at") else None,
        })
    
    return {
        "metrics": {
            "stores": {
                "total": total_stores,
                "verified": verified_stores,
                "pending": pending_stores,
                "blocked": blocked_stores,
            },
            "users": {
                "total": total_users,
                "active_24h": active_users_24h,
            },
            "products": {
                "total": total_products,
            },
            "searches": {
                "today": searches_today,
            },
        },
        "charts": {
            "store_registrations": store_reg_by_day,
            "search_queries": search_by_day,
        },
        "recent_stores": recent_stores,
        "recent_reports": recent_reports,
        "recent_reviews": recent_reviews,
    }


@api_router.get("/admin/stores/pending", response_model=List[Store])
async def get_pending_stores(request: Request):
    """Get pending stores for verification (admin only)"""
    await require_admin(request)
    
    stores = await db.stores.find(
        {"status": StoreStatus.PENDING},
        {"_id": 0}
    ).to_list(100)
    
    return [Store(**s) for s in stores]

@api_router.put("/admin/stores/{store_id}/verify")
async def verify_store(store_id: str, request: Request, comment: Optional[str] = None):
    """Verify a store (admin only)"""
    admin = await require_admin(request)
    
    now = datetime.now(timezone.utc)
    update_data = {
        "status": StoreStatus.VERIFIED,
        "verified_at": now,
        "moderated_by": admin["user_id"],
        "moderated_at": now,
    }
    if comment:
        update_data["moderator_comment"] = comment
    
    result = await db.stores.update_one(
        {"store_id": store_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Store not found")
    
    # Log history
    await db.store_history.insert_one({
        "store_id": store_id,
        "action": "verified",
        "by_user_id": admin["user_id"],
        "by_user_name": admin.get("name", "Admin"),
        "comment": comment,
        "created_at": now,
    })
    
    # Notify store owner
    store = await db.stores.find_one({"store_id": store_id}, {"_id": 0})
    if store:
        await db.notifications.insert_one({
            "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
            "user_id": store["owner_id"],
            "title": "Магазин верифицирован!",
            "message": "Поздравляем! Ваш магазин прошёл проверку и теперь виден покупателям.",
            "type": "system",
            "read": False,
            "created_at": now
        })
    
    return {"message": "Store verified"}

@api_router.put("/admin/stores/{store_id}/reject")
async def reject_store(store_id: str, request: Request, reason: str = ""):
    """Reject a store with reason (admin only)"""
    admin = await require_admin(request)
    
    now = datetime.now(timezone.utc)
    result = await db.stores.update_one(
        {"store_id": store_id},
        {"$set": {
            "status": StoreStatus.REJECTED,
            "rejection_reason": reason,
            "moderated_by": admin["user_id"],
            "moderated_at": now,
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Store not found")
    
    # Log history
    await db.store_history.insert_one({
        "store_id": store_id,
        "action": "rejected",
        "by_user_id": admin["user_id"],
        "by_user_name": admin.get("name", "Admin"),
        "comment": reason,
        "created_at": now,
    })
    
    # Notify store owner
    store = await db.stores.find_one({"store_id": store_id}, {"_id": 0})
    if store:
        msg = f"Ваш магазин не прошёл модерацию."
        if reason:
            msg += f" Причина: {reason}"
        await db.notifications.insert_one({
            "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
            "user_id": store["owner_id"],
            "title": "Магазин отклонён",
            "message": msg,
            "type": "system",
            "read": False,
            "created_at": now,
        })
    
    return {"message": "Store rejected"}

@api_router.put("/admin/stores/{store_id}/block")
async def block_store(store_id: str, request: Request, reason: Optional[str] = None):
    """Block a store (admin only)"""
    admin = await require_admin(request)
    
    now = datetime.now(timezone.utc)
    update_data: dict = {
        "status": StoreStatus.BLOCKED,
        "moderated_by": admin["user_id"],
        "moderated_at": now,
    }
    if reason:
        update_data["rejection_reason"] = reason
    
    result = await db.stores.update_one(
        {"store_id": store_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Store not found")
    
    # Log history
    await db.store_history.insert_one({
        "store_id": store_id,
        "action": "blocked",
        "by_user_id": admin["user_id"],
        "by_user_name": admin.get("name", "Admin"),
        "comment": reason,
        "created_at": now,
    })
    
    return {"message": "Store blocked"}

@api_router.put("/admin/stores/{store_id}/comment")
async def add_moderator_comment(store_id: str, request: Request, comment: str = ""):
    """Add moderator comment to a store (admin only)"""
    admin = await require_admin(request)
    
    now = datetime.now(timezone.utc)
    result = await db.stores.update_one(
        {"store_id": store_id},
        {"$set": {"moderator_comment": comment, "moderated_by": admin["user_id"], "moderated_at": now}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Store not found")
    
    # Log history
    await db.store_history.insert_one({
        "store_id": store_id,
        "action": "comment",
        "by_user_id": admin["user_id"],
        "by_user_name": admin.get("name", "Admin"),
        "comment": comment,
        "created_at": now,
    })
    
    return {"message": "Comment added"}

@api_router.get("/admin/stores/{store_id}/history")
async def get_store_history(store_id: str, request: Request):
    """Get moderation history for a store (admin only)"""
    await require_admin(request)
    
    history = await db.store_history.find(
        {"store_id": store_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return history

@api_router.get("/admin/stores/{store_id}/detail")
async def get_admin_store_detail(store_id: str, request: Request):
    """Get full store detail for admin moderation"""
    await require_admin(request)
    
    store = await db.stores.find_one({"store_id": store_id}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    
    # Get owner info
    owner = await db.users.find_one({"user_id": store["owner_id"]}, {"_id": 0, "password_hash": 0})
    
    # Get products count
    products_count = await db.products.count_documents({"store_id": store_id})
    
    # Get history
    history = await db.store_history.find(
        {"store_id": store_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    # Get moderator name
    moderator_name = None
    if store.get("moderated_by"):
        moderator = await db.users.find_one({"user_id": store["moderated_by"]}, {"_id": 0, "name": 1})
        moderator_name = moderator["name"] if moderator else None
    
    return {
        "store": store,
        "owner": owner,
        "products_count": products_count,
        "history": history,
        "moderator_name": moderator_name,
    }

@api_router.get("/admin/users", response_model=List[User])
async def get_all_users(request: Request, limit: int = 100, offset: int = 0):
    """Get all users (admin only)"""
    await require_admin(request)
    
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).skip(offset).limit(limit).to_list(limit)
    return [User(**u) for u in users]

@api_router.put("/admin/users/{user_id}/role")
async def update_user_role(user_id: str, role: UserRole, request: Request):
    """Update user role (admin only)"""
    await require_admin(request)
    
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"role": role}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": f"User role updated to {role}"}

@api_router.get("/admin/reviews")
async def get_admin_reviews(request: Request, limit: int = 50, offset: int = 0):
    """Get all reviews for admin moderation"""
    await require_admin(request)
    
    reviews = await db.reviews.find({}, {"_id": 0}).sort("created_at", -1).skip(offset).limit(limit).to_list(limit)
    
    result = []
    for rv in reviews:
        store = await db.stores.find_one({"store_id": rv.get("store_id")}, {"_id": 0, "name": 1})
        user = await db.users.find_one({"user_id": rv.get("user_id")}, {"_id": 0, "name": 1})
        rv["store_name"] = store["name"] if store else "Неизвестный"
        rv["user_name"] = user["name"] if user else rv.get("user_name", "Аноним")
        result.append(rv)
    
    return result

@api_router.delete("/admin/reviews/{review_id}")
async def delete_review_admin(review_id: str, request: Request):
    """Delete a review (admin only)"""
    await require_admin(request)
    
    review = await db.reviews.find_one({"review_id": review_id})
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    
    await db.reviews.delete_one({"review_id": review_id})
    
    # Recalculate store rating
    all_reviews = await db.reviews.find({"store_id": review["store_id"]}, {"_id": 0, "rating": 1}).to_list(1000)
    if all_reviews:
        avg_rating = sum(r["rating"] for r in all_reviews) / len(all_reviews)
        await db.stores.update_one(
            {"store_id": review["store_id"]},
            {"$set": {"rating": round(avg_rating, 1), "reviews_count": len(all_reviews)}}
        )
    else:
        await db.stores.update_one(
            {"store_id": review["store_id"]},
            {"$set": {"rating": 0, "reviews_count": 0}}
        )
    
    return {"message": "Review deleted"}

@api_router.get("/admin/stores")
async def get_admin_stores(request: Request, status: Optional[str] = None, limit: int = 50, offset: int = 0):
    """Get all stores for admin with optional status filter"""
    await require_admin(request)
    
    query = {}
    if status:
        query["status"] = status
    
    stores = await db.stores.find(query, {"_id": 0}).sort("created_at", -1).skip(offset).limit(limit).to_list(limit)
    return [Store(**s) for s in stores]

# ==================== ADMIN PRODUCT MODERATION ====================

@api_router.get("/admin/products")
async def get_admin_products(
    request: Request,
    moderation_status: Optional[str] = None,
    category_id: Optional[str] = None,
    has_reports: Optional[bool] = None,
    sort_by: str = "created_at",
    limit: int = 50,
    offset: int = 0
):
    """Get all products for admin with filters"""
    await require_admin(request)
    
    query: dict = {}
    if moderation_status:
        query["moderation_status"] = moderation_status
    if category_id:
        query["category_id"] = category_id
    if has_reports:
        query["reports_count"] = {"$gt": 0}
    
    sort_field = sort_by if sort_by in ["created_at", "reports_count", "views_count", "price"] else "created_at"
    sort_dir = 1 if sort_by == "price" else -1
    
    products = await db.products.find(query, {"_id": 0}).sort(sort_field, sort_dir).skip(offset).limit(limit).to_list(limit)
    
    result = []
    for p in products:
        store = await db.stores.find_one({"store_id": p.get("store_id")}, {"_id": 0, "name": 1, "address": 1})
        p["store_name"] = store["name"] if store else "Неизвестный"
        p["store_city"] = store.get("address", {}).get("city", "") if store else ""
        p.setdefault("moderation_status", "published")
        p.setdefault("reports_count", 0)
        result.append(p)
    
    return result

@api_router.get("/admin/products/{product_id}/detail")
async def get_admin_product_detail(product_id: str, request: Request):
    """Get full product detail for admin moderation"""
    await require_admin(request)
    
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    store = await db.stores.find_one({"store_id": product["store_id"]}, {"_id": 0})
    category = await db.categories.find_one({"category_id": product.get("category_id")}, {"_id": 0, "name": 1})
    
    reports = await db.product_reports.find(
        {"product_id": product_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    return {
        "product": product,
        "store": store,
        "category_name": category["name"] if category else "Без категории",
        "reports": reports,
    }

@api_router.put("/admin/products/{product_id}/unpublish")
async def unpublish_product(product_id: str, request: Request, reason: str = ""):
    """Unpublish a product (admin only)"""
    admin = await require_admin(request)
    
    now = datetime.now(timezone.utc)
    result = await db.products.update_one(
        {"product_id": product_id},
        {"$set": {
            "moderation_status": "rejected",
            "rejection_reason": reason,
            "updated_at": now,
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if product:
        store = await db.stores.find_one({"store_id": product["store_id"]}, {"_id": 0})
        if store:
            msg = f"Товар \"{product['name']}\" снят с публикации."
            if reason:
                msg += f" Причина: {reason}"
            await db.notifications.insert_one({
                "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
                "user_id": store["owner_id"],
                "title": "Товар снят с публикации",
                "message": msg,
                "type": "system",
                "read": False,
                "created_at": now,
            })
    
    return {"message": "Product unpublished"}

@api_router.put("/admin/products/{product_id}/publish")
async def publish_product(product_id: str, request: Request):
    """Publish / restore a product (admin only)"""
    await require_admin(request)
    
    result = await db.products.update_one(
        {"product_id": product_id},
        {"$set": {
            "moderation_status": "published",
            "rejection_reason": None,
            "updated_at": datetime.now(timezone.utc),
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    
    return {"message": "Product published"}

@api_router.delete("/admin/products/{product_id}")
async def admin_delete_product(product_id: str, request: Request, reason: Optional[str] = None):
    """Delete a product (admin only) with optional notification"""
    admin = await require_admin(request)
    
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Notify store owner
    if reason:
        store = await db.stores.find_one({"store_id": product["store_id"]}, {"_id": 0})
        if store:
            await db.notifications.insert_one({
                "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
                "user_id": store["owner_id"],
                "title": "Товар удалён модератором",
                "message": f"Товар \"{product['name']}\" удалён. Причина: {reason}",
                "type": "system",
                "read": False,
                "created_at": datetime.now(timezone.utc),
            })
    
    await db.products.delete_one({"product_id": product_id})
    return {"message": "Product deleted"}

@api_router.post("/admin/products/{product_id}/notify")
async def notify_store_about_product(product_id: str, request: Request, message: str = ""):
    """Send notification to store about a product (admin only)"""
    await require_admin(request)
    
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    store = await db.stores.find_one({"store_id": product["store_id"]}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    
    await db.notifications.insert_one({
        "notification_id": f"notif_{uuid.uuid4().hex[:12]}",
        "user_id": store["owner_id"],
        "title": f"Уведомление о товаре \"{product['name']}\"",
        "message": message,
        "type": "system",
        "read": False,
        "created_at": datetime.now(timezone.utc),
    })
    
    return {"message": "Notification sent"}

@api_router.post("/products/{product_id}/report")
async def report_product(product_id: str, request: Request, reason: str = ""):
    """Report a product (any user)"""
    user = await require_user(request)
    
    product = await db.products.find_one({"product_id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Prevent duplicate reports
    existing = await db.product_reports.find_one({
        "product_id": product_id,
        "user_id": user["user_id"],
    })
    if existing:
        raise HTTPException(status_code=409, detail="Вы уже пожаловались на этот товар")
    
    await db.product_reports.insert_one({
        "report_id": f"rep_{uuid.uuid4().hex[:12]}",
        "product_id": product_id,
        "user_id": user["user_id"],
        "user_name": user.get("name", "Аноним"),
        "reason": reason,
        "created_at": datetime.now(timezone.utc),
    })
    
    # Increment reports_count
    await db.products.update_one(
        {"product_id": product_id},
        {"$inc": {"reports_count": 1}}
    )
    
    return {"message": "Report submitted"}

# ==================== WISHLIST ГОРОДА ====================

@api_router.get("/wishlist")
async def get_city_wishlist(limit: int = 20):
    """Get most searched items without results (wishlist города)"""
    # This would require tracking searches with no results
    # For now, return trending searches
    pipeline = [
        {"$group": {"_id": "$query", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": limit}
    ]
    trending = await db.search_history.aggregate(pipeline).to_list(limit)
    return [{"query": t["_id"], "count": t["count"]} for t in trending if t["_id"]]

# ==================== HEALTH CHECK ====================

@api_router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    """Initialize database with default categories and admin user"""
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.stores.create_index("store_id", unique=True)
    await db.products.create_index("product_id", unique=True)
    await db.products.create_index([("name", "text"), ("description", "text")])
    await db.categories.create_index("category_id", unique=True)
    
    # Create default admin if not exists
    admin = await db.users.find_one({"role": UserRole.ADMIN}, {"_id": 0})
    if not admin:
        admin_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": admin_id,
            "email": "admin@nameste.ru",
            "name": "Admin",
            "password_hash": hash_password("admin123"),
            "role": UserRole.ADMIN,
            "created_at": datetime.now(timezone.utc)
        })
        logger.info("Default admin created: admin@nameste.ru / admin123")
    
    # Create default categories
    categories_count = await db.categories.count_documents({})
    if categories_count == 0:
        default_categories = [
            {"name": "Авто", "icon": "car", "slug": "auto", "synonyms": ["автозапчасти", "машина", "автомобиль"]},
            {"name": "Стройка", "icon": "hammer", "slug": "construction", "synonyms": ["строительство", "ремонт", "стройматериалы"]},
            {"name": "Зоотовары", "icon": "paw", "slug": "pets", "synonyms": ["животные", "корм", "питомцы"]},
            {"name": "Мебель", "icon": "bed", "slug": "furniture", "synonyms": ["диван", "стол", "шкаф", "кровать"]},
            {"name": "Подарки", "icon": "gift", "slug": "gifts", "synonyms": ["сувениры", "презенты"]},
            {"name": "Электроника", "icon": "tv", "slug": "electronics", "synonyms": ["техника", "гаджеты", "телефон"]},
            {"name": "Одежда", "icon": "shirt", "slug": "clothing", "synonyms": ["обувь", "аксессуары"]},
            {"name": "Продукты", "icon": "cart", "slug": "food", "synonyms": ["еда", "напитки", "бакалея"]},
            {"name": "Спорт", "icon": "football", "slug": "sports", "synonyms": ["фитнес", "тренировки"]},
            {"name": "Красота", "icon": "flower", "slug": "beauty", "synonyms": ["косметика", "уход"]},
        ]
        
        for cat in default_categories:
            cat["category_id"] = f"cat_{uuid.uuid4().hex[:8]}"
            cat["created_at"] = datetime.now(timezone.utc)
            await db.categories.insert_one(cat)
        
        logger.info(f"Created {len(default_categories)} default categories")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
