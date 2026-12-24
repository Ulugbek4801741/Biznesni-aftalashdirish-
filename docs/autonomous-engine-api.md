# BIZNES AI Autonomous Engine — shared API

Android and the Render web application use one Node.js service and one PostgreSQL database. Base URL: https://biznes-ai.onrender.com.

## Authentication

- POST /api/v1/login and POST /api/v1/register return accessToken and set the existing secure web session cookie.
- Android sends Authorization: Bearer <accessToken>.
- Tokens use the existing SESSION_SECRET and expire after 10 days. Never log or expose tokens.
- The web console at /engine uses the same-origin secure cookie.

## Engine endpoints

All endpoints require authentication and membership in the requested business.

- GET /api/v1/engine/status?businessId=<uuid> — engine mode, task metrics, recent tasks and configured AI providers.
- GET /api/v1/engine/tasks?businessId=<uuid> — latest 50 tasks for that business.
- POST /api/v1/engine/run — request an AI analysis.

Example JSON body:
{
  "businessId": "BUSINESS_UUID",
  "provider": "openai",
  "taskType": "inventory_forecast",
  "title": "30 kunlik ombor tahlili",
  "instruction": "Berilgan ombor va buyurtma ma’lumotlarini tahlil qil; yetishmayotgan ma’lumotlarni sanab ber."
}

Supported task types: business_analysis, finance_review, inventory_forecast, production_plan, supplier_research, sales_strategy, general.

Supported user-owned AI connections: openai, gemini, claude, deepseek. Configure them in the existing AI Connections section. Secrets remain encrypted in PostgreSQL and are never returned by status endpoints.

## Safety and truthfulness

This first Engine release executes AI analysis only. It does not transfer money, place orders, sign contracts, publish advertisements, or start production. Results are stored per business in engine_tasks; audit entries are written to engine_audit. The engine must not invent profit, efficiency, stock, or completed-operation values.

## Required Render environment

- DATABASE_URL — PostgreSQL connection string.
- SESSION_SECRET — strong random secret for signed sessions.
- APP_ENCRYPTION_KEY — Base64-encoded 32-byte key for encrypted per-user AI credentials.

Never commit secrets to GitHub. Check the Render environment before deploying this branch.

## Android

A native Jetpack Compose client is provided under android/. Set its base URL to the same Render service. It stores the session token using an Android Keystore AES-GCM key and uses the bearer-token API; it does not create a second backend.
