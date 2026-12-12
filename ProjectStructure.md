# Project Structure

```
ProgressPal_app/
├─ .github/workflows/ci.yml  CI: backend verify, frontend lint + build
├─ README.md                 setup and usage
├─ Architecture.md           architecture and design patterns
├─ contract.md               API contract
├─ backend/                  Spring Boot 3.4 / Java 17 (Maven)
│  ├─ pom.xml, mvnw, Dockerfile, docker-compose.yml
│  ├─ env/                   *.example templates for local env files
│  ├─ keycloak/import/       Keycloak realm import (progresspal-realm.json)
│  └─ src/
│     ├─ main/java/org/progresspalbackend/progresspalbackend/
│     │  ├─ ProgressPalBackendApplication.java
│     │  ├─ config/          security, JWT decoding, CORS, current-user helper
│     │  ├─ domain/          JPA entities and enums
│     │  ├─ dto/             request/response DTOs, grouped by feature
│     │  ├─ mapper/          MapStruct mappers
│     │  ├─ repository/      Spring Data JPA repositories
│     │  ├─ service/         business logic
│     │  └─ web/             REST controllers
│     ├─ main/resources/
│     │  ├─ application.yml
│     │  └─ db/migration/    Flyway migrations (V1 ... V20)
│     └─ test/               integration tests (Testcontainers) and config tests
└─ frontend/                 React 19 + Vite + Tailwind SPA
   ├─ index.html, vite.config.js, eslint.config.js
   ├─ public/                static assets, _redirects
   └─ src/
      ├─ main.jsx, App.jsx   entry and router/auth state
      ├─ hooks/              custom hooks (useRoomPanel: live-session room state and polling; useFeedComments: feed comment and reply state)
      ├─ components/         pages and modals (feed/, home/, my-sessions/, friends/ and activity-types/ hold page sub-components; AppToast is shared)
      └─ lib/                api.js (public API barrel over apiClient.js, authStorage.js
                             and endpoints/*), oidc.js (Keycloak OIDC),
                             requestTelemetry.js (dev-only), liveSession.js (shared
                             constants), feedHelpers.js / homeHelpers.js / friendsHelpers.js / activityTypeOptions.js / text.js (pure helpers)
```
