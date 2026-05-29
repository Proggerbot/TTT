import json
import logging
from datetime import datetime

import anthropic

from config import ANTHROPIC_API_KEY

logger = logging.getLogger(__name__)

_client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)

_SYSTEM_PROMPT = (
    "Ты парсер сообщений из чата молодёжной кассы. "
    "Участники пишут очень коротко — просто название месяца или диапазон. "
    'Извлеки список месяцев из текста. Верни ТОЛЬКО JSON: {"months": ["Январь 2025", "Февраль 2025"]}. '
    'Если месяцы не найдены — верни {"months": []}. '
    "Если год не указан — используй текущий год. "
    'Понимай форматы: "май", "февраль-апрель", "январь, март", "янв", "фев-апр", '
    '"1", "2-4", диапазоны через дефис раскрывай в полный список месяцев.'
)


def parse_months(text: str) -> list[str]:
    current_year = datetime.now().year
    user_prompt = f"Текущий год: {current_year}. Текст: {text}"

    try:
        response = _client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=256,
            system=_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_prompt}],
        )
        raw = response.content[0].text.strip()
        data = json.loads(raw)
        months = data.get("months", [])
        if not isinstance(months, list):
            return []
        return [str(m) for m in months]
    except json.JSONDecodeError as exc:
        logger.error("Не удалось распарсить JSON от Claude: %s", exc)
        return []
    except anthropic.APIError as exc:
        logger.error("Ошибка Claude API: %s", exc)
        return []
    except Exception as exc:
        logger.error("Неожиданная ошибка в ai_parser: %s", exc)
        return []
