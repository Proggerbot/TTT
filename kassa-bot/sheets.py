import logging

import gspread
from google.oauth2.service_account import Credentials

from config import GOOGLE_CREDENTIALS_JSON, GOOGLE_SHEET_ID

logger = logging.getLogger(__name__)

_SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive",
]

_CHECKMARK = "✅"
_USER_COL = 1  # column A — participant names


def _get_sheet() -> gspread.Worksheet:
    creds = Credentials.from_service_account_file(GOOGLE_CREDENTIALS_JSON, scopes=_SCOPES)
    gc = gspread.authorize(creds)
    spreadsheet = gc.open_by_key(GOOGLE_SHEET_ID)
    return spreadsheet.sheet1


def _find_or_create_row(sheet: gspread.Worksheet, user_label: str) -> int:
    """Return 1-based row index for the user, creating a new row if absent."""
    col_values = sheet.col_values(_USER_COL)
    for idx, name in enumerate(col_values, start=1):
        if name == user_label:
            return idx
    new_row = len(col_values) + 1
    sheet.update_cell(new_row, _USER_COL, user_label)
    return new_row


def _find_or_create_col(sheet: gspread.Worksheet, month_label: str) -> int:
    """Return 1-based column index for the month header, creating it if absent."""
    row_values = sheet.row_values(1)
    for idx, header in enumerate(row_values, start=1):
        if header == month_label:
            return idx
    new_col = len(row_values) + 1
    sheet.update_cell(1, new_col, month_label)
    return new_col


def mark_payment(user_label: str, months: list[str]) -> None:
    """Mark months as paid for the given user in Google Sheets."""
    try:
        sheet = _get_sheet()
        user_row = _find_or_create_row(sheet, user_label)

        for month in months:
            month_col = _find_or_create_col(sheet, month)
            current = sheet.cell(user_row, month_col).value
            if current != _CHECKMARK:
                sheet.update_cell(user_row, month_col, _CHECKMARK)
                logger.info("Записано: %s → %s", user_label, month)
            else:
                logger.info("Уже отмечено: %s → %s", user_label, month)
    except gspread.exceptions.APIError as exc:
        logger.error("Ошибка Google Sheets API: %s", exc)
    except Exception as exc:
        logger.error("Неожиданная ошибка в sheets.py: %s", exc)
