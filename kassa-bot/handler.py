import logging

from telegram import Update
from telegram.ext import ContextTypes

from ai_parser import parse_months
from config import GROUP_ID, TOPIC_ID
from sheets import mark_payment

logger = logging.getLogger(__name__)


def _build_user_label(update: Update) -> str:
    user = update.effective_user
    if user.username:
        return f"@{user.username}"
    parts = [p for p in (user.first_name, user.last_name) if p]
    name = " ".join(parts) if parts else "Без имени"
    return f"{name} (id: {user.id})"


async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.effective_message
    if message is None:
        return

    # Реагируем только на сообщения в нужной группе и нужном топике
    if message.chat.id != GROUP_ID:
        return
    if message.message_thread_id != TOPIC_ID:
        return

    text = message.text or message.caption
    if not text:
        return

    user_label = _build_user_label(update)
    logger.info("Сообщение от %s: %r", user_label, text)

    months = parse_months(text)
    if not months:
        logger.info("Месяцы не найдены в сообщении от %s", user_label)
        return

    logger.info("Найдены месяцы %s для %s", months, user_label)
    mark_payment(user_label, months)
