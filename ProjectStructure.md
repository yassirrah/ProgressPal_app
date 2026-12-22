# Project Structure

```
ProgressPal_app/
├─ .github/workflows/ci.yml  CI: backend verify, frontend lint + build, Playwright e2e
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
│     │  └─ db/migration/    Flyway migrations (V1 ... V25)
│     └─ test/               integration tests (Testcontainers) and config tests
└─ frontend/                 React 19 + Vite + Tailwind SPA
   ├─ index.html, vite.config.js, eslint.config.js, playwright.config.js
   ├─ e2e/                   Playwright browser tests and helpers (see e2e/README.md)
   ├─ public/                static assets (favicon.svg), _redirects
   └─ src/
      ├─ main.jsx, App.jsx   entry (imports fonts and global CSS) and router/auth state
      ├─ index.css           remaining shared rules (base elements, form controls, shell bits)
      ├─ App.css             app shell and phone navigation rules
      ├─ styles/             design system and per-page stylesheets
      │  ├─ tokens.css       design tokens: colours, radius, spacing, type scale (light, plus dark via
      │  │                   prefers-color-scheme and [data-theme=dark])
      │  ├─ theme.css        "Aurora" polish layer on top of the tokens (loaded late)
      │  ├─ motion.css       easing tokens, entrances, hover/press feedback, reduced-motion switch-off
      │  ├─ home.css, auth.css, feed.css, my-sessions.css, friends.css,
      │  │  activity-types.css, account.css, profile.css   one file per page
      │  └─ live-card.css, session-room.css, nav-menus.css   imported by the component that uses them
      │                      (LiveSessionCard, SessionRoom, Navbar)
      ├─ hooks/              useRoomPanel (live-session room state; SSE with polling fallback),
      │                      useFeedComments (feed comment and reply state)
      ├─ components/         pages and modals; sub-folders hold each page's parts:
      │  ├─ home/            StartSessionCard, LiveSessionCard, SessionToolsCard, RoomPanel,
      │  │                   HomeContextRail (profile, streak, 12-week heatmap), Goal/SessionComplete modals
      │  ├─ feed/            FeedSidebar, FeedReactions, SuggestedFriendsCard
      │  ├─ my-sessions/     FilterBar, QuickStats, SessionHistory, Insights
      │  ├─ friends/         FriendsHeader, AddFriendPanel, RequestsPanel, DiscoverSection, CircleSection
      │  ├─ activity-types/  ActivityTypesManager
      │  ├─ navbar/          BrandMark (SVG logo), NavSearch, NotificationsMenu, UserMenu
      │  └─ room/            StudyRoomScene (canvas pixel-art study room), drawRoom.js (rendering)
      │                      AppToast is shared
      └─ lib/                api.js (public API barrel over apiClient.js, authStorage.js
                             and endpoints/*), oidc.js (Keycloak OIDC),
                             roomStream.js (SSE client for room events), roomScene.js (room layout,
                             pathfinding, emotes), reactions.js (feed reaction types),
                             requestTelemetry.js (dev-only), liveSession.js (shared constants),
                             feedHelpers.js / homeHelpers.js / friendsHelpers.js /
                             notificationHelpers.js / activityTypeOptions.js / text.js (pure helpers)
```
