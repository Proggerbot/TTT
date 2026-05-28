"""
1C:Управление торговлей — API синхронизации ассортимента
Поддерживает протоколы: OData (стандарт 1С) и HTTP-сервис (кастомный)
"""

from fastapi import FastAPI, APIRouter, HTTPException, Depends, BackgroundTasks, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import httpx
import asyncio
import base64
import jwt
import bcrypt
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from enum import Enum
import uuid

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ── DB ───────────────────────────────────────────────────────────────────────
MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "onec_sync_db")
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# ── Auth ─────────────────────────────────────────────────────────────────────
JWT_SECRET = os.environ.get("JWT_SECRET", "onec-sync-secret-2025")
JWT_ALGORITHM = "HS256"
security = HTTPBearer(auto_error=False)

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="1С:УТ Sync API",
    description="API для подключения и синхронизации ассортимента из 1С:Управление торговлей",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


# ════════════════════════════════════════════════════════════════════════════
# ENUMS & CONSTANTS
# ════════════════════════════════════════════════════════════════════════════

class IntegrationType(str, Enum):
    ODATA = "odata"          # Стандартный OData 1C (рекомендуется)
    HTTP_SERVICE = "http_service"  # Кастомный HTTP-сервис внутри 1С


class SyncStatus(str, Enum):
    IDLE = "idle"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class ProductStatus(str, Enum):
    IN_STOCK = "in_stock"
    LOW_STOCK = "low_stock"
    OUT_OF_STOCK = "out_of_stock"


# ════════════════════════════════════════════════════════════════════════════
# PYDANTIC MODELS
# ════════════════════════════════════════════════════════════════════════════

# ── Auth ─────────────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    email: str
    password: str
    name: str


class UserLogin(BaseModel):
    email: str
    password: str


# ── 1С Configuration ─────────────────────────────────────────────────────────

class OneCConnectRequest(BaseModel):
    """Запрос на подключение к базе 1С"""
    server_url: str = Field(
        ...,
        description="URL базы 1С. Пример: http://192.168.1.100/UT11",
        example="http://192.168.1.100/UT11",
    )
    username: str = Field(..., description="Пользователь 1С", example="Администратор")
    password: str = Field(..., description="Пароль пользователя 1С")
    integration_type: IntegrationType = Field(
        IntegrationType.ODATA,
        description="Тип интеграции: odata — стандартный протокол 1C OData; http_service — кастомный HTTP-сервис",
    )
    # Только для http_service
    http_service_path: Optional[str] = Field(
        None,
        description="Путь к HTTP-сервису внутри 1С (только для типа http_service). Пример: /hs/assortment/get",
        example="/hs/assortment/get",
    )
    # Для OData: имя типа цены
    price_type_name: Optional[str] = Field(
        "Основная цена продажи",
        description="Название типа цены в 1С для выгрузки розничных цен",
    )
    # Фильтр по складу (необязательно)
    warehouse_name: Optional[str] = Field(
        None,
        description="Название склада для выгрузки остатков. Если не указан — суммируются все склады",
    )


class OneCConfigOut(BaseModel):
    config_id: str
    user_id: str
    server_url: str
    username: str
    integration_type: IntegrationType
    http_service_path: Optional[str]
    price_type_name: Optional[str]
    warehouse_name: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime]
    last_sync_at: Optional[datetime]
    last_sync_status: Optional[SyncStatus]


# ── Sync ─────────────────────────────────────────────────────────────────────

class SyncOptions(BaseModel):
    """Опции синхронизации"""
    sync_products: bool = True
    sync_prices: bool = True
    sync_stock: bool = True
    sync_categories: bool = True
    overwrite_photos: bool = False  # Перезаписывать фото если уже есть
    price_markup_percent: float = Field(
        0.0,
        description="Наценка на цены из 1С в процентах (например 10.0 = +10%)",
    )


class SyncJobOut(BaseModel):
    job_id: str
    config_id: str
    status: SyncStatus
    started_at: datetime
    completed_at: Optional[datetime]
    total_items: int
    processed_items: int
    created_count: int
    updated_count: int
    skipped_count: int
    errors: List[str]
    categories_synced: int


# ── Product ───────────────────────────────────────────────────────────────────

class SyncedProduct(BaseModel):
    product_id: str
    external_id: str       # Ref_Key из 1С
    config_id: str
    name: str
    sku: Optional[str]
    article: Optional[str]
    barcode: Optional[str]
    description: Optional[str]
    category_name: Optional[str]
    category_external_id: Optional[str]
    price: float
    old_price: Optional[float]
    quantity: float
    unit: Optional[str]
    status: ProductStatus
    brand: Optional[str]
    manufacturer: Optional[str]
    weight: Optional[float]
    volume: Optional[float]
    characteristics: Dict[str, Any] = {}
    photos: List[str] = []
    is_active: bool
    synced_at: datetime


class SyncedCategory(BaseModel):
    category_id: str
    external_id: str
    config_id: str
    name: str
    parent_external_id: Optional[str]
    synced_at: datetime


# ════════════════════════════════════════════════════════════════════════════
# AUTH HELPERS
# ════════════════════════════════════════════════════════════════════════════

def make_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=30),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> str:
    try:
        data = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return data["sub"]
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Токен истёк")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Неверный токен")


async def current_user(creds: HTTPAuthorizationCredentials = Depends(security)) -> Dict:
    if not creds:
        raise HTTPException(status_code=401, detail="Необходима авторизация")
    user_id = decode_token(creds.credentials)
    user = await db.users.find_one({"user_id": user_id})
    if not user:
        raise HTTPException(status_code=401, detail="Пользователь не найден")
    return user


# ════════════════════════════════════════════════════════════════════════════
# 1С CLIENT (OData + HTTP Service)
# ════════════════════════════════════════════════════════════════════════════

class OneCClient:
    """Клиент для работы с 1С через OData или HTTP-сервис"""

    def __init__(self, config: dict):
        self.base_url = config["server_url"].rstrip("/")
        self.username = config["username"]
        self.password = config["password"]
        self.integration_type = config["integration_type"]
        self.http_service_path = config.get("http_service_path")
        self.price_type_name = config.get("price_type_name", "Основная цена продажи")
        self.warehouse_name = config.get("warehouse_name")

        creds = base64.b64encode(f"{self.username}:{self.password}".encode()).decode()
        self.headers = {
            "Authorization": f"Basic {creds}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        self.odata_url = f"{self.base_url}/odata/standard.odata"

    # ── Connection test ──────────────────────────────────────────────────────

    async def test_connection(self) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=15, verify=False) as http:
            if self.integration_type == IntegrationType.HTTP_SERVICE:
                return await self._test_http_service(http)
            return await self._test_odata(http)

    async def _test_odata(self, http: httpx.AsyncClient) -> Dict[str, Any]:
        url = f"{self.odata_url}/$metadata"
        try:
            r = await http.get(url, headers=self.headers)
            r.raise_for_status()
            return {"ok": True, "protocol": "OData", "server": self.base_url}
        except httpx.HTTPStatusError as e:
            return {"ok": False, "error": f"HTTP {e.response.status_code}: {e.response.text[:200]}"}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    async def _test_http_service(self, http: httpx.AsyncClient) -> Dict[str, Any]:
        path = self.http_service_path or "/hs/assortment/ping"
        url = f"{self.base_url}{path}"
        try:
            r = await http.get(url, headers=self.headers)
            r.raise_for_status()
            return {"ok": True, "protocol": "HTTP Service", "server": self.base_url}
        except httpx.HTTPStatusError as e:
            return {"ok": False, "error": f"HTTP {e.response.status_code}: {e.response.text[:200]}"}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    # ── OData: fetch categories ───────────────────────────────────────────────

    async def fetch_categories_odata(self, http: httpx.AsyncClient) -> List[Dict]:
        """Получить группы номенклатуры (1С OData)"""
        url = (
            f"{self.odata_url}/Catalog_Номенклатура"
            "?$format=json"
            "&$filter=ЭтоГруппа eq true and DeletionMark eq false"
            "&$select=Ref_Key,Code,Description,Parent_Key"
            "&$top=5000"
        )
        results = []
        async for page in self._paginate(http, url):
            results.extend(page)
        return results

    # ── OData: fetch nomenclature ─────────────────────────────────────────────

    async def fetch_nomenclature_odata(self, http: httpx.AsyncClient) -> List[Dict]:
        """Получить товары из справочника Номенклатура (1С OData)"""
        url = (
            f"{self.odata_url}/Catalog_Номенклатура"
            "?$format=json"
            "&$filter=ЭтоГруппа eq false and DeletionMark eq false"
            "&$select=Ref_Key,Code,Description,Артикул,Parent_Key,"
            "ЕдиницаИзмерения_Key,НаименованиеПолное,ВесНетто,ОбъёмНетто,"
            "Производитель,СтавкаНДС"
            "&$top=5000"
        )
        results = []
        async for page in self._paginate(http, url):
            results.extend(page)
        return results

    # ── OData: fetch prices ───────────────────────────────────────────────────

    async def fetch_prices_odata(self, http: httpx.AsyncClient) -> Dict[str, float]:
        """Получить цены из регистра ЦеныНоменклатуры → {ref_key: price}"""
        # Сначала найдём Ref_Key нужного типа цены
        price_type_key = await self._get_price_type_key(http)
        if not price_type_key:
            logger.warning("Тип цены '%s' не найден, цены не загружены", self.price_type_name)
            return {}

        url = (
            f"{self.odata_url}/InformationRegister_ЦеныНоменклатуры_RecordType"
            f"?$format=json"
            f"&$filter=ТипЦены_Key eq guid'{price_type_key}'"
            f"&$select=Номенклатура_Key,Цена,Валюта_Key"
            f"&$top=10000"
        )
        prices: Dict[str, float] = {}
        async for page in self._paginate(http, url):
            for row in page:
                key = row.get("Номенклатура_Key", "")
                price = float(row.get("Цена", 0))
                if key and price > 0:
                    prices[key] = price
        return prices

    async def _get_price_type_key(self, http: httpx.AsyncClient) -> Optional[str]:
        url = (
            f"{self.odata_url}/Catalog_ВидыЦен"
            f"?$format=json"
            f"&$filter=Description eq '{self.price_type_name}'"
            f"&$select=Ref_Key"
        )
        try:
            r = await http.get(url, headers=self.headers)
            r.raise_for_status()
            items = r.json().get("value", [])
            return items[0]["Ref_Key"] if items else None
        except Exception as e:
            logger.error("Ошибка при получении типа цены: %s", e)
            return None

    # ── OData: fetch stock ────────────────────────────────────────────────────

    async def fetch_stock_odata(self, http: httpx.AsyncClient) -> Dict[str, float]:
        """Получить остатки товаров → {ref_key: quantity}"""
        warehouse_filter = ""
        if self.warehouse_name:
            wh_key = await self._get_warehouse_key(http)
            if wh_key:
                warehouse_filter = f" and Склад_Key eq guid'{wh_key}'"

        url = (
            f"{self.odata_url}/AccumulationRegister_ТоварыНаСкладах_Balance"
            f"?$format=json"
            f"&$filter=ВНаличии gt 0{warehouse_filter}"
            f"&$select=Номенклатура_Key,ВНаличии"
            f"&$top=10000"
        )
        stock: Dict[str, float] = {}
        try:
            async for page in self._paginate(http, url):
                for row in page:
                    key = row.get("Номенклатура_Key", "")
                    qty = float(row.get("ВНаличии", 0))
                    if key:
                        stock[key] = stock.get(key, 0) + qty
        except Exception as e:
            logger.warning("Ошибка при получении остатков (возможно регистр недоступен): %s", e)
        return stock

    async def _get_warehouse_key(self, http: httpx.AsyncClient) -> Optional[str]:
        url = (
            f"{self.odata_url}/Catalog_Склады"
            f"?$format=json"
            f"&$filter=Description eq '{self.warehouse_name}'"
            f"&$select=Ref_Key"
        )
        try:
            r = await http.get(url, headers=self.headers)
            r.raise_for_status()
            items = r.json().get("value", [])
            return items[0]["Ref_Key"] if items else None
        except Exception:
            return None

    # ── OData: fetch barcodes ─────────────────────────────────────────────────

    async def fetch_barcodes_odata(self, http: httpx.AsyncClient) -> Dict[str, str]:
        """Получить штрихкоды → {ref_key: barcode}"""
        url = (
            f"{self.odata_url}/InformationRegister_Штрихкоды"
            "?$format=json"
            "&$select=Номенклатура_Key,Штрихкод"
            "&$top=10000"
        )
        barcodes: Dict[str, str] = {}
        try:
            async for page in self._paginate(http, url):
                for row in page:
                    key = row.get("Номенклатура_Key", "")
                    bc = row.get("Штрихкод", "")
                    if key and bc and key not in barcodes:
                        barcodes[key] = bc
        except Exception as e:
            logger.warning("Ошибка при получении штрихкодов: %s", e)
        return barcodes

    # ── HTTP Service ──────────────────────────────────────────────────────────

    async def fetch_all_http_service(self, http: httpx.AsyncClient) -> Dict[str, Any]:
        """
        Кастомный HTTP-сервис в 1С.
        Ожидает JSON вида:
        {
          "categories": [...],
          "products": [
            {
              "id": "...",
              "name": "...",
              "sku": "...",
              "article": "...",
              "barcode": "...",
              "category_id": "...",
              "price": 0.0,
              "quantity": 0,
              "unit": "шт",
              "description": "...",
              "brand": "...",
              "weight": 0.0
            }
          ]
        }
        """
        path = self.http_service_path or "/hs/assortment/get"
        url = f"{self.base_url}{path}"
        r = await http.get(url, headers=self.headers, timeout=60)
        r.raise_for_status()
        return r.json()

    # ── Pagination helper ─────────────────────────────────────────────────────

    async def _paginate(self, http: httpx.AsyncClient, url: str):
        """Автоматическая постраничная загрузка OData (через @odata.nextLink)"""
        next_url: Optional[str] = url
        page = 0
        while next_url:
            page += 1
            logger.debug("OData page %d: %s", page, next_url[:100])
            r = await http.get(next_url, headers=self.headers, timeout=60)
            r.raise_for_status()
            data = r.json()
            items = data.get("value", [])
            if items:
                yield items
            next_url = data.get("@odata.nextLink")
            if not next_url and len(items) == 0:
                break


# ════════════════════════════════════════════════════════════════════════════
# SYNC ENGINE
# ════════════════════════════════════════════════════════════════════════════

def _qty_to_status(qty: float) -> ProductStatus:
    if qty <= 0:
        return ProductStatus.OUT_OF_STOCK
    if qty < 5:
        return ProductStatus.LOW_STOCK
    return ProductStatus.IN_STOCK


async def run_sync(job_id: str, config: dict, options: dict):
    """Основная функция синхронизации, запускается в фоне"""
    now = datetime.now(timezone.utc)
    log_error = []
    created = updated = skipped = cats_synced = 0
    total_items = 0

    async def _update_job(**kwargs):
        await db.sync_jobs.update_one({"job_id": job_id}, {"$set": kwargs})

    await _update_job(status=SyncStatus.RUNNING, started_at=now)
    logger.info("[Sync %s] Начало синхронизации для конфига %s", job_id, config["config_id"])

    one_c = OneCClient(config)
    markup = float(options.get("price_markup_percent", 0))
    price_factor = 1 + markup / 100

    try:
        async with httpx.AsyncClient(timeout=60, verify=False) as http:
            # ── Получаем данные из 1С ─────────────────────────────────────
            if config["integration_type"] == IntegrationType.HTTP_SERVICE:
                raw = await one_c.fetch_all_http_service(http)
                raw_cats = raw.get("categories", [])
                raw_items = raw.get("products", [])
                # Нормализуем к единому виду
                prices_map: Dict[str, float] = {}
                stock_map: Dict[str, float] = {}
                barcodes_map: Dict[str, str] = {}
                for item in raw_items:
                    k = str(item.get("id", ""))
                    prices_map[k] = float(item.get("price", 0))
                    stock_map[k] = float(item.get("quantity", 0))
                    if item.get("barcode"):
                        barcodes_map[k] = item["barcode"]
            else:
                # OData
                tasks = [
                    one_c.fetch_categories_odata(http),
                    one_c.fetch_nomenclature_odata(http),
                    one_c.fetch_prices_odata(http),
                    one_c.fetch_stock_odata(http),
                    one_c.fetch_barcodes_odata(http),
                ]
                raw_cats, raw_items, prices_map, stock_map, barcodes_map = await asyncio.gather(*tasks)

            total_items = len(raw_items)
            await _update_job(total_items=total_items)

            # ── Синхронизация категорий ───────────────────────────────────
            if options.get("sync_categories", True):
                for cat in raw_cats:
                    ext_id = cat.get("Ref_Key") or cat.get("id", "")
                    name = cat.get("Description") or cat.get("name", "")
                    parent = cat.get("Parent_Key") or cat.get("parent_id")
                    if not ext_id or not name:
                        continue
                    await db.synced_categories.update_one(
                        {"external_id": ext_id, "config_id": config["config_id"]},
                        {
                            "$set": {
                                "name": name,
                                "parent_external_id": parent,
                                "synced_at": now,
                            },
                            "$setOnInsert": {
                                "category_id": str(uuid.uuid4()),
                                "external_id": ext_id,
                                "config_id": config["config_id"],
                            },
                        },
                        upsert=True,
                    )
                    cats_synced += 1

            # Кэш имён категорий
            cat_names: Dict[str, str] = {}
            async for c in db.synced_categories.find({"config_id": config["config_id"]}):
                cat_names[c["external_id"]] = c["name"]

            # ── Синхронизация товаров ─────────────────────────────────────
            for item in raw_items:
                try:
                    # Ключи для OData и HTTP-сервиса
                    ext_id = item.get("Ref_Key") or str(item.get("id", ""))
                    if not ext_id:
                        skipped += 1
                        continue

                    name = item.get("Description") or item.get("name", "")
                    if not name:
                        skipped += 1
                        continue

                    sku = item.get("Code") or item.get("sku")
                    article = item.get("Артикул") or item.get("article")
                    barcode = barcodes_map.get(ext_id) or item.get("barcode")
                    cat_ext_id = item.get("Parent_Key") or item.get("category_id")
                    cat_name = cat_names.get(cat_ext_id) if cat_ext_id else None
                    unit = item.get("unit") or "шт"
                    weight = item.get("ВесНетто") or item.get("weight")
                    volume = item.get("ОбъёмНетто") or item.get("volume")
                    brand = item.get("Производитель") or item.get("brand")

                    raw_price = prices_map.get(ext_id, 0.0)
                    price = round(raw_price * price_factor, 2)
                    qty = stock_map.get(ext_id, 0.0)
                    status = _qty_to_status(qty)

                    doc = {
                        "name": name,
                        "sku": sku,
                        "article": article,
                        "barcode": barcode,
                        "category_name": cat_name,
                        "category_external_id": cat_ext_id,
                        "price": price,
                        "quantity": qty,
                        "unit": unit,
                        "status": status,
                        "brand": brand,
                        "weight": weight,
                        "volume": volume,
                        "is_active": True,
                        "synced_at": now,
                        "config_id": config["config_id"],
                    }
                    if options.get("sync_prices", True) is False:
                        doc.pop("price", None)
                    if options.get("sync_stock", True) is False:
                        doc.pop("quantity", None)
                        doc.pop("status", None)

                    result = await db.synced_products.update_one(
                        {"external_id": ext_id, "config_id": config["config_id"]},
                        {
                            "$set": doc,
                            "$setOnInsert": {
                                "product_id": str(uuid.uuid4()),
                                "external_id": ext_id,
                                "photos": [],
                            },
                        },
                        upsert=True,
                    )
                    if result.upserted_id:
                        created += 1
                    else:
                        updated += 1

                except Exception as e:
                    err = f"Товар {item.get('Ref_Key', item.get('id', '?'))}: {e}"
                    log_error.append(err)
                    logger.warning("[Sync %s] %s", job_id, err)
                    skipped += 1

                if (created + updated + skipped) % 100 == 0:
                    await _update_job(processed_items=created + updated + skipped)

        # Помечаем удалённые из 1С как неактивные
        synced_ids = [
            item.get("Ref_Key") or str(item.get("id", ""))
            for item in raw_items
        ]
        await db.synced_products.update_many(
            {"config_id": config["config_id"], "external_id": {"$nin": synced_ids}},
            {"$set": {"is_active": False, "synced_at": now}},
        )

        # Обновляем конфиг
        await db.onec_configs.update_one(
            {"config_id": config["config_id"]},
            {"$set": {"last_sync_at": now, "last_sync_status": SyncStatus.COMPLETED}},
        )

        await _update_job(
            status=SyncStatus.COMPLETED,
            completed_at=datetime.now(timezone.utc),
            processed_items=created + updated + skipped,
            created_count=created,
            updated_count=updated,
            skipped_count=skipped,
            categories_synced=cats_synced,
            errors=log_error,
        )
        logger.info(
            "[Sync %s] Завершено: создано=%d обновлено=%d пропущено=%d категорий=%d",
            job_id, created, updated, skipped, cats_synced,
        )

    except Exception as e:
        logger.exception("[Sync %s] Критическая ошибка: %s", job_id, e)
        await db.onec_configs.update_one(
            {"config_id": config["config_id"]},
            {"$set": {"last_sync_status": SyncStatus.FAILED}},
        )
        await _update_job(
            status=SyncStatus.FAILED,
            completed_at=datetime.now(timezone.utc),
            errors=[str(e)],
        )


# ════════════════════════════════════════════════════════════════════════════
# ENDPOINTS
# ════════════════════════════════════════════════════════════════════════════

# ── Auth ─────────────────────────────────────────────────────────────────────

@router.post("/auth/register", tags=["Авторизация"], summary="Регистрация нового пользователя")
async def register(body: UserRegister):
    existing = await db.users.find_one({"email": body.email})
    if existing:
        raise HTTPException(status_code=409, detail="Email уже зарегистрирован")
    hashed = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode()
    user_id = str(uuid.uuid4())
    await db.users.insert_one({
        "user_id": user_id,
        "email": body.email,
        "password": hashed,
        "name": body.name,
        "created_at": datetime.now(timezone.utc),
    })
    return {"token": make_token(user_id), "user_id": user_id, "name": body.name}


@router.post("/auth/login", tags=["Авторизация"], summary="Вход в систему")
async def login(body: UserLogin):
    user = await db.users.find_one({"email": body.email})
    if not user or not bcrypt.checkpw(body.password.encode(), user["password"].encode()):
        raise HTTPException(status_code=401, detail="Неверный email или пароль")
    return {"token": make_token(user["user_id"]), "user_id": user["user_id"], "name": user["name"]}


# ── 1С Configuration ──────────────────────────────────────────────────────────

@router.post(
    "/1c/connect",
    tags=["1С Интеграция"],
    summary="Действие 1: Подключение к базе 1С",
    description="""
Сохраняет настройки подключения к 1С и проверяет соединение.

**Поддерживаемые типы интеграции:**
- `odata` — стандартный протокол 1C OData (работает из коробки в УТ 11.x).
  Не требует изменений в 1С.
- `http_service` — кастомный HTTP-сервис внутри конфигурации 1С.
  Требует написания HTTP-сервиса на стороне 1С.

**Пример для OData (рекомендуется):**
```json
{
  "server_url": "http://192.168.1.100/UT11",
  "username": "Администратор",
  "password": "password123",
  "integration_type": "odata",
  "price_type_name": "Основная цена продажи"
}
```
""",
)
async def connect_onec(
    body: OneCConnectRequest,
    user: dict = Depends(current_user),
):
    # Тест соединения
    one_c = OneCClient(body.model_dump())
    test_result = await one_c.test_connection()

    # Сохраняем или обновляем конфиг
    config_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    existing = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if existing:
        config_id = existing["config_id"]
        await db.onec_configs.update_one(
            {"config_id": config_id},
            {
                "$set": {
                    "server_url": body.server_url,
                    "username": body.username,
                    "password": body.password,
                    "integration_type": body.integration_type,
                    "http_service_path": body.http_service_path,
                    "price_type_name": body.price_type_name,
                    "warehouse_name": body.warehouse_name,
                    "updated_at": now,
                    "is_active": True,
                }
            },
        )
    else:
        await db.onec_configs.insert_one({
            "config_id": config_id,
            "user_id": user["user_id"],
            "server_url": body.server_url,
            "username": body.username,
            "password": body.password,
            "integration_type": body.integration_type,
            "http_service_path": body.http_service_path,
            "price_type_name": body.price_type_name,
            "warehouse_name": body.warehouse_name,
            "is_active": True,
            "created_at": now,
            "updated_at": None,
            "last_sync_at": None,
            "last_sync_status": None,
        })

    return {
        "config_id": config_id,
        "connection_test": test_result,
        "message": (
            "Подключение успешно. Запустите синхронизацию через POST /api/1c/sync"
            if test_result["ok"]
            else "Настройки сохранены, но соединение с 1С не удалось. Проверьте параметры."
        ),
    }


@router.get(
    "/1c/config",
    tags=["1С Интеграция"],
    summary="Получить текущие настройки подключения",
    response_model=OneCConfigOut,
)
async def get_config(user: dict = Depends(current_user)):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Настройки подключения не найдены")
    cfg.pop("_id", None)
    cfg.pop("password", None)  # Пароль не возвращаем
    return cfg


@router.delete(
    "/1c/config",
    tags=["1С Интеграция"],
    summary="Удалить настройки подключения",
)
async def delete_config(user: dict = Depends(current_user)):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Настройки не найдены")
    await db.onec_configs.delete_one({"config_id": cfg["config_id"]})
    await db.synced_products.delete_many({"config_id": cfg["config_id"]})
    await db.synced_categories.delete_many({"config_id": cfg["config_id"]})
    return {"detail": "Настройки и синхронизированные данные удалены"}


# ── Sync ─────────────────────────────────────────────────────────────────────

@router.post(
    "/1c/sync",
    tags=["1С Интеграция"],
    summary="Действие 2: Синхронизация ассортимента",
    description="""
Запускает полную синхронизацию ассортимента из 1С в фоне.

**Что синхронизируется:**
- Группы номенклатуры (категории)
- Товары (название, артикул, штрихкод, единица измерения, вес)
- Цены (по указанному типу цены)
- Остатки на складе

**Статус задачи** доступен через `GET /api/1c/sync/status`.

Повторный вызов запускает новую синхронизацию поверх существующих данных —
удалённые из 1С товары будут помечены `is_active: false`.
""",
)
async def start_sync(
    background_tasks: BackgroundTasks,
    options: SyncOptions = None,
    user: dict = Depends(current_user),
):
    if options is None:
        options = SyncOptions()

    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(
            status_code=404,
            detail="Сначала настройте подключение через POST /api/1c/connect",
        )

    # Проверяем что нет активной синхронизации
    running = await db.sync_jobs.find_one(
        {"config_id": cfg["config_id"], "status": SyncStatus.RUNNING}
    )
    if running:
        raise HTTPException(
            status_code=409,
            detail=f"Синхронизация уже запущена (job_id: {running['job_id']}). Дождитесь завершения.",
        )

    job_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    await db.sync_jobs.insert_one({
        "job_id": job_id,
        "config_id": cfg["config_id"],
        "user_id": user["user_id"],
        "status": SyncStatus.RUNNING,
        "started_at": now,
        "completed_at": None,
        "total_items": 0,
        "processed_items": 0,
        "created_count": 0,
        "updated_count": 0,
        "skipped_count": 0,
        "categories_synced": 0,
        "errors": [],
    })

    cfg.pop("_id", None)
    background_tasks.add_task(run_sync, job_id, cfg, options.model_dump())

    return {
        "job_id": job_id,
        "status": SyncStatus.RUNNING,
        "message": "Синхронизация запущена. Проверяйте статус через GET /api/1c/sync/status",
    }


@router.get(
    "/1c/sync/status",
    tags=["1С Интеграция"],
    summary="Статус последней синхронизации",
    response_model=SyncJobOut,
)
async def sync_status(user: dict = Depends(current_user)):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Подключение не настроено")
    job = await db.sync_jobs.find_one(
        {"config_id": cfg["config_id"]},
        sort=[("started_at", -1)],
    )
    if not job:
        raise HTTPException(status_code=404, detail="Синхронизаций ещё не было")
    job.pop("_id", None)
    return job


@router.get(
    "/1c/sync/history",
    tags=["1С Интеграция"],
    summary="История синхронизаций",
)
async def sync_history(
    limit: int = Query(10, ge=1, le=100),
    user: dict = Depends(current_user),
):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Подключение не настроено")
    cursor = db.sync_jobs.find(
        {"config_id": cfg["config_id"]},
        sort=[("started_at", -1)],
        limit=limit,
    )
    jobs = []
    async for j in cursor:
        j.pop("_id", None)
        jobs.append(j)
    return jobs


# ── Products ──────────────────────────────────────────────────────────────────

@router.get(
    "/1c/products",
    tags=["Ассортимент"],
    summary="Список синхронизированных товаров",
)
async def list_products(
    search: Optional[str] = Query(None, description="Поиск по названию/артикулу"),
    category: Optional[str] = Query(None, description="Фильтр по названию категории"),
    status: Optional[ProductStatus] = Query(None, description="Фильтр по статусу наличия"),
    in_stock_only: bool = Query(False, description="Только товары с ненулевым остатком"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    user: dict = Depends(current_user),
):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Подключение не настроено")

    filt: Dict[str, Any] = {"config_id": cfg["config_id"], "is_active": True}
    if search:
        filt["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"article": {"$regex": search, "$options": "i"}},
            {"sku": {"$regex": search, "$options": "i"}},
            {"barcode": {"$regex": search, "$options": "i"}},
        ]
    if category:
        filt["category_name"] = {"$regex": category, "$options": "i"}
    if status:
        filt["status"] = status
    if in_stock_only:
        filt["quantity"] = {"$gt": 0}

    total = await db.synced_products.count_documents(filt)
    skip = (page - 1) * page_size
    cursor = db.synced_products.find(filt, skip=skip, limit=page_size)
    items = []
    async for p in cursor:
        p.pop("_id", None)
        items.append(p)

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size,
        "items": items,
    }


@router.get(
    "/1c/products/{product_id}",
    tags=["Ассортимент"],
    summary="Карточка товара",
)
async def get_product(product_id: str, user: dict = Depends(current_user)):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Подключение не настроено")
    p = await db.synced_products.find_one(
        {"product_id": product_id, "config_id": cfg["config_id"]}
    )
    if not p:
        raise HTTPException(status_code=404, detail="Товар не найден")
    p.pop("_id", None)
    return p


@router.get(
    "/1c/categories",
    tags=["Ассортимент"],
    summary="Список категорий из 1С",
)
async def list_categories(user: dict = Depends(current_user)):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Подключение не настроено")
    cursor = db.synced_categories.find({"config_id": cfg["config_id"]})
    cats = []
    async for c in cursor:
        c.pop("_id", None)
        cats.append(c)
    return cats


@router.get(
    "/1c/stats",
    tags=["Ассортимент"],
    summary="Статистика синхронизированного ассортимента",
)
async def get_stats(user: dict = Depends(current_user)):
    cfg = await db.onec_configs.find_one({"user_id": user["user_id"]})
    if not cfg:
        raise HTTPException(status_code=404, detail="Подключение не настроено")
    cid = cfg["config_id"]
    total = await db.synced_products.count_documents({"config_id": cid, "is_active": True})
    in_stock = await db.synced_products.count_documents(
        {"config_id": cid, "is_active": True, "status": ProductStatus.IN_STOCK}
    )
    low_stock = await db.synced_products.count_documents(
        {"config_id": cid, "is_active": True, "status": ProductStatus.LOW_STOCK}
    )
    out_of_stock = await db.synced_products.count_documents(
        {"config_id": cid, "is_active": True, "status": ProductStatus.OUT_OF_STOCK}
    )
    categories = await db.synced_categories.count_documents({"config_id": cid})
    last_job = await db.sync_jobs.find_one(
        {"config_id": cid}, sort=[("started_at", -1)]
    )
    if last_job:
        last_job.pop("_id", None)
    return {
        "total_products": total,
        "in_stock": in_stock,
        "low_stock": low_stock,
        "out_of_stock": out_of_stock,
        "total_categories": categories,
        "last_sync": last_job,
    }


# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/health", tags=["Служебные"])
async def health():
    return {"status": "ok", "service": "1С:УТ Sync API", "version": "1.0.0"}


# ── Register router ───────────────────────────────────────────────────────────

app.include_router(router)
