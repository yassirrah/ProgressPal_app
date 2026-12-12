# Browser tests

Playwright specs that drive the real app: Vite dev server, Spring Boot backend and Postgres.
Each test creates its own users through the API (unique names), so the database never needs resetting.

## Run locally

```bash
# 1. Postgres (matches the defaults in backend/src/main/resources/application.yml)
docker run -d --name pp-db -e POSTGRES_DB=progresspal -e POSTGRES_USER=progress \
  -e POSTGRES_PASSWORD=progress -p 5432:5432 postgres:15-alpine

# 2. Backend
cd backend && ./mvnw -DskipTests package
APP_SECURITY_JWT_SECRET=local-e2e-secret-local-e2e-secret-32 \
  java -jar target/progress-pal-backend-0.0.1-SNAPSHOT.jar

# 3. Tests (starts Vite itself on :5174)
cd frontend && npx playwright install chromium && npm run e2e
```

Environment variables: `E2E_API_URL` (default `http://localhost:8080/api`), `E2E_WEB_PORT` (default `5174`), `E2E_CHROMIUM_PATH` (use an already-installed Chromium instead of the Playwright download).

CI runs these in the `e2e` job of `.github/workflows/ci.yml`.
