# Kassa Bot — бот для отслеживания платежей в молодёжную кассу

Бот читает сообщения из топика «Молодёжная касса» в Telegram-группе и автоматически
проставляет отметки об оплате в Google Sheets.

---

## Структура проекта

```
kassa-bot/
├── bot.py              # точка входа
├── handler.py          # обработка входящих сообщений
├── ai_parser.py        # извлечение месяцев через Claude API
├── sheets.py           # запись в Google Sheets
├── config.py           # конфигурация из .env
├── .env.example        # шаблон переменных окружения
├── requirements.txt
└── README.md
```

---

## 1. Получение токена Telegram-бота

1. Откройте [@BotFather](https://t.me/BotFather) в Telegram.
2. Отправьте `/newbot`, следуйте инструкциям.
3. Скопируйте полученный токен в `TELEGRAM_BOT_TOKEN`.
4. Добавьте бота в вашу группу и назначьте его администратором
   (нужны права на чтение сообщений).

---

## 2. Как узнать GROUP_ID и TOPIC_ID

Временно добавьте в `handler.py` логирование всех входящих сообщений:

```python
async def handle_message(update, context):
    msg = update.effective_message
    print(f"chat.id={msg.chat.id}  thread_id={msg.message_thread_id}  text={msg.text!r}")
```

Запустите бота, напишите что-нибудь в нужный топик и посмотрите вывод:

- `chat.id` → `GROUP_ID` (отрицательное число вида `-100xxxxxxxxxx`)
- `message_thread_id` → `TOPIC_ID`

После получения значений верните `handler.py` в исходное состояние.

> **Важно:** чтобы бот видел все сообщения (не только обращения к нему), в BotFather
> выполните `/setprivacy` → выберите вашего бота → `Disable`.

---

## 3. Google Service Account и credentials.json

1. Перейдите в [Google Cloud Console](https://console.cloud.google.com/).
2. Создайте новый проект (или выберите существующий).
3. Включите API:
   - **Google Sheets API**
   - **Google Drive API**
4. Перейдите в **IAM & Admin → Service Accounts**, создайте аккаунт.
5. На вкладке **Keys** → **Add Key → Create new key → JSON** — скачайте файл.
6. Переименуйте скачанный файл в `credentials.json` и положите рядом с ботом.
7. Скопируйте `client_email` из `credentials.json`.

---

## 4. Доступ бота к таблице

1. Откройте вашу Google Таблицу.
2. Нажмите **Поделиться** → вставьте `client_email` из `credentials.json`.
3. Дайте роль **Редактор**.
4. Скопируйте ID таблицы из URL:
   `https://docs.google.com/spreadsheets/d/<GOOGLE_SHEET_ID>/edit`

---

## 5. Структура таблицы

Бот заполняет **первый лист** (`sheet1`) автоматически:

| (A) Участник       | Январь 2025 | Февраль 2025 | Март 2025 |
|--------------------|:-----------:|:------------:|:---------:|
| @username          | ✅          |              | ✅        |
| Иван Петров (id: …)|             | ✅           |           |

- Строки создаются при первом упоминании участника.
- Столбцы месяцев создаются динамически.
- Повторная запись не затирает уже проставленный ✅.

---

## 6. Установка и запуск

```bash
# 1. Клонируйте репозиторий / перейдите в папку
cd kassa-bot

# 2. Создайте виртуальное окружение
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate

# 3. Установите зависимости
pip install -r requirements.txt

# 4. Настройте переменные окружения
cp .env.example .env
# Откройте .env и заполните все значения

# 5. Положите credentials.json рядом с ботом

# 6. Запустите
python bot.py
```

Для фонового запуска через `systemd` или `screen`:

```bash
screen -S kassa-bot
python bot.py
# Ctrl+A, D — отсоединиться
```

---

## 7. Переменные окружения

| Переменная              | Описание                                        |
|-------------------------|-------------------------------------------------|
| `TELEGRAM_BOT_TOKEN`    | Токен от @BotFather                            |
| `GROUP_ID`              | ID группы (отрицательное число)                |
| `TOPIC_ID`              | `message_thread_id` топика «Молодёжная касса»  |
| `ANTHROPIC_API_KEY`     | Ключ Claude API (console.anthropic.com)        |
| `GOOGLE_SHEET_ID`       | ID Google Таблицы из URL                       |
| `GOOGLE_CREDENTIALS_JSON` | Путь к credentials.json (по умолчанию `credentials.json`) |

---

## 8. Примеры сообщений, которые понимает бот

| Сообщение            | Результат                              |
|----------------------|----------------------------------------|
| `май`                | Май 2025                               |
| `февраль-апрель`     | Февраль 2025, Март 2025, Апрель 2025   |
| `январь, март`       | Январь 2025, Март 2025                 |
| `янв`                | Январь 2025                            |
| `фев-апр`            | Февраль 2025, Март 2025, Апрель 2025   |
| `2-4`                | Февраль 2025, Март 2025, Апрель 2025   |
| `1`                  | Январь 2025                            |
| `январь 2024`        | Январь 2024                            |
