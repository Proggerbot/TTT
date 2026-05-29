import logging

from telegram.ext import Application, MessageHandler, filters

from config import TELEGRAM_BOT_TOKEN
from handler import handle_message

logging.basicConfig(
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    level=logging.INFO,
)
logger = logging.getLogger(__name__)


def main() -> None:
    app = Application.builder().token(TELEGRAM_BOT_TOKEN).build()

    # Слушаем все текстовые и caption-сообщения; фильтрация по группе/топику — в handler.py
    app.add_handler(
        MessageHandler(filters.TEXT | filters.CAPTION, handle_message)
    )

    logger.info("Бот запущен, ожидание сообщений...")
    app.run_polling(drop_pending_updates=True)


if __name__ == "__main__":
    main()
