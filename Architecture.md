# ProgressPal Architecture & Design Patterns

ProgressPal is a social activity-tracking app. Users start timed sessions (workouts, study, etc.), optionally with a time or metric goal, and can pause, resume and stop them. Friends can see live sessions, react (like, fire, clap, strong), cheer, comment, and request to join a session "room": a shared study room with chat, presence and emotes where each participant's time is tracked.

The repo is a monorepo:

```
backend/    Spring Boot 3.4 / Java 17 (Maven) REST API
frontend/   React 19 + Vite + Tailwind SPA
contract.md API contract, README.md setup, ProjectStructure.md file map
```

## System overview

```mermaid
flowchart LR
    SPA[React SPA] -- "REST + Bearer JWT" --> SEC[Spring Security filter chain]
    SPA -- "OIDC login" --> KC[Keycloak]
    KC -. "JWKS / issuer" .-> SEC
    SEC --> C[Controller / web]
    C --> S[Service]
    S --> R[Repository]
    R --> DB[(PostgreSQL)]
    S <--> M[MapStruct mapper]
    M <--> D[Domain entities]
    FW[Flyway] --> DB
```

## Backend: layered monolith

Base package: `org.progresspalbackend.progresspalbackend`.

### Web layer (`web/`)
Spring MVC REST controllers. They handle routing, status codes, validation and extracting the current user (`config/CurrentUser`). `AdviceController` maps exceptions to the shared `ErrorResponse` DTO.

| Controller | Base path | Purpose |
|---|---|---|
| `AuthController` | `/api/auth` | Local login (`POST /login`) |
| `UserController` | `/api/users` | Signup, search, profile (account reads and updates go through `/api/me/account`) |
| `UserSessionsController` | `/api/users/{id}/sessions` | A user's sessions (paged) |
| `MeController` | `/api/me` | Account, own sessions, dashboard summary / by-activity-type / trends |
| `SessionController` | `/api/sessions` | Create; stop, goal, progress, pause, resume, heartbeat; `GET /live` |
| `SessionJoinRequestController`, `MeJoinRequestController` | `/api/sessions/{id}/join-requests`, `/api/me/join-requests` | Request to join and host decisions |
| `SessionRoomController` | `/api/sessions/{id}/room` | Room state (activity, start time, pause info), `enter` / `leave`, host removal of a participant (`DELETE /participants/{id}`), chat messages, presence (`PUT/GET /presence`), and `GET /stream` (Server-Sent Events: `presence`, `message`, `state`, `ended`; clients fall back to polling) |
| `SessionCommentController` | `/api/sessions/{id}/comments` | Comments and replies |
| `SessionReactionController` | `/api/sessions/{id}/likes` | Likes |
| `SessionReactionsController` | `/api/sessions/{id}/reactions` | Extra reactions (`PUT/DELETE /{type}`: FIRE, CLAP, MUSCLE) and per-type counts |
| `SessionCheerController` | `/api/sessions/{id}/cheer` | One-tap cheer for a friend's live session |
| `FeedController` | `/api/feed` | Paginated social feed |
| `FriendController` | `/api/friends` | List, requests, suggestions, send/accept/reject, remove |
| `NotificationController` | `/api/me/notifications` | List, unread count, mark read |
| `ActivityTypeController` | `/api/activity-types` | Activity type CRUD |
| `PingController` | `/api/ping` | Health ping |

### Service layer (`service/`)
Business rules and orchestration; transaction boundaries live here.

- `SessionService`: session lifecycle, goals, progress, heartbeat. A `@Scheduled` sweep (`autoPauseStaleLiveSessions`) auto-pauses live sessions whose heartbeat is stale.
- `SessionAccessService`: visibility enforcement (who may see/interact with a session).
- `SessionJoinRoomService`: join requests, room chat, and room entry/exit. When an accepted participant enters, a private session linked to the host's (`session.host_session_id`) starts so their study time counts; it ends when they leave, are removed, or the host stops.
- `RoomEventService`: fans room events out to connected clients over SSE (`SseEmitter`), with a scheduled keep-alive sweep. `RoomPresenceService`: in-memory presence (position, emote) for the study room.
- `SessionCheerService`: cheers notify the session owner and pop an emote in their room; rate-limited per actor and session.
- `SessionCommentService`, `SessionReactionService`, `NotificationService`, `FriendSuggestionService`, `MeDashboardService`, `FriendShipService`, `ActivityTypeService`, `UserService`, `UserProfileService`.
- `AuthService`, `LoginAttemptService` (failed-attempt lockout), `KeycloakUserLinkService` (links a Keycloak identity to a local user).

### Persistence layer (`repository/`)
Spring Data JPA repositories, one per aggregate (User, Session, ActivityType, Friend, FriendRequest, Notification, SessionComment, SessionReaction, SessionJoinRequest, SessionRoomMessage). Aggregate-count projections such as `SessionAggregateCount` support dashboards. `open-in-view` is disabled.

### Domain model (`domain/`)
Entities: `User`, `Session`, `ActivityType`, `Friendship`, `FriendRequest`, `Notification`, `SessionComment`, `SessionReaction`, `SessionJoinRequest`, `SessionRoomMessage`.

Enums:
- `Visibility { PUBLIC, FRIENDS, PRIVATE }`
- `GoalType { NONE, TIME, METRIC }`, `MetricKind { NONE, INTEGER, DECIMAL }`
- `FriendshipStatus`, `SessionJoinRequestStatus`, `ReactionType { LIKE, FIRE, CLAP, MUSCLE }`
- `NotificationType` (friend request received/accepted, join request received/accepted, room message, comment, like, session started, session cheer), plus `NotificationScope` and `NotificationResourceType`

### DTOs and mappers (`dto/`, `mapper/`)
DTOs are grouped by feature (`session`, `user`, `friendship`, `comment`, `dashboard`, `feed`, `notification`, `reaction`, `auth`, `activitytype`, `error`) and decouple the API from entities. MapStruct mappers (`ActivityTypeMapper`, `FriendshipMapper`, `SessionMapper`, `UserMapper`) convert between them.

### Security (`config/`)
- Stateless: no HTTP session, CSRF disabled, CORS via `CorsConfig`.
- `HybridJwtDecoder` accepts either a locally issued HS256 JWT (from `/api/auth/login`, secret `app.security.jwt.secret`) or a Keycloak OIDC token validated against its issuer / JWK set. Keycloak can be disabled by leaving its URIs empty; `require-verified-email` defaults to true.
- Bcrypt password hashing; login lockout (default 5 failures, 15 min).
- `HeaderUserIdAuthenticationFilter` is a dev/test shortcut (user id from a header), enabled only when `app.security.allow-header-auth=true` (default false).
- Deny by default: `anyRequest()` is `authenticated()`. Public matchers are ping, health, login, signup, `GET /api/users/search`, `GET /api/avatars/{id}` (random ids), `GET /api/activity-types/{id}` and Swagger/OpenAPI. Everything else needs a token; see the matcher list in `SecurityConfig`. `PUT /api/activity-types/{id}` (owner of a custom type only) is also enforced in the service layer.
- Auth failures return the shared `ErrorResponse` JSON.

### Live session freshness
Clients send heartbeats (`PATCH /api/sessions/{id}/heartbeat`). `app.sessions.freshness` defaults: heartbeat interval 45s, stale after 15m, sweep every 60s.

## Data and infrastructure

- **PostgreSQL 15**, schema owned by **Flyway** (`db/migration`, V1 to V29). Hibernate runs with `ddl-auto: validate`.
- **Keycloak 26** (optional, docker-compose `auth` profile) with its own Postgres; the realm is imported from `backend/keycloak/import/progresspal-realm.json`.
- Room updates are pushed over Server-Sent Events (`GET /api/sessions/{id}/room/stream`), held in memory by `RoomEventService`, so the backend currently assumes a single instance. REST endpoints remain as the polling fallback.
- springdoc OpenAPI (Swagger UI) and Spring Actuator are enabled; Tomcat access logs are configurable via `SERVER_TOMCAT_ACCESSLOG_*`.
- Multi-stage `backend/Dockerfile` (JDK 17 build, JRE 17 runtime, `PORT` and `JAVA_OPTS` configurable).

## Frontend (`frontend/`)

A flat React SPA built with Vite, Tailwind 4, axios and react-router 7.

- `main.jsx` mounts `App.jsx`, which owns the router and auth/user state.
- Routes: `/`, `/my-sessions`, `/activity-types`, `/feed`, `/friends`, `/account`, `/users/:userId/profile`, `/sessions/:sessionId/room`, `/auth/callback`, `/login`, `/signup`.
- `components/`: page components (Home, Feed, Friends, MySessions, SessionRoom, UserProfile, Account, ActivityTypes, Login, Signup, AuthCallback, Navbar, AuthValueColumn) plus per-page sub-folders (`home/`, `feed/`, `friends/`, `my-sessions/`, `activity-types/`, `navbar/`, `room/`). `navbar/BrandMark` is the SVG logo; `room/StudyRoomScene` draws the study room on a canvas.
- `lib/api.js`: public API barrel. The axios client and interceptors live in `lib/apiClient.js`, token/user storage in `lib/authStorage.js`, and one module per domain in `lib/endpoints/`. `lib/oidc.js`: Keycloak OIDC flow.
- Pages other than Home, Login and the OIDC callback are lazy-loaded per route (`React.lazy` in `App.jsx`).
- `public/_redirects` supports SPA routing on static hosts.
- **Styling:** `styles/tokens.css` defines every colour, radius, spacing and type token (light, with dark via `prefers-color-scheme` or `[data-theme=dark]`). Page styles live in one file each under `styles/`; `theme.css` (Aurora polish) and `motion.css` (animation, switched off under `prefers-reduced-motion`) load last. Components with their own sheet import it directly (`live-card.css`, `session-room.css`, `nav-menus.css`). `index.css` keeps only shared base rules. Fonts: Plus Jakarta Sans and Inter via `@fontsource-variable`.
- **Real-time:** `lib/roomStream.js` opens one SSE connection per session (fetch-based, so the Authorization header works), shared by every subscriber, and reports failure so hooks fall back to polling. `lib/roomScene.js` holds room geometry, pathfinding and emotes.

## Testing

**Browser tests:** Playwright specs in `frontend/e2e` (auth, session, feed, room, study room) drive the real app against a running backend and Postgres; each test creates its own users through the API. CI runs them in the `e2e` job (see `frontend/e2e/README.md`).

**Backend:** integration tests in `backend/src/test/.../integration` run against a real PostgreSQL via Testcontainers (with MockWebServer for Keycloak). They cover auth, sessions (live, pause, stop, goals, progress), feed and pagination, friendships, comments, likes, notifications, join rooms, dashboards, and Keycloak account bootstrap. Config tests cover the Keycloak realm import contract and Tomcat access logging. CI also runs frontend lint and build.

## Design patterns in use

- Layered architecture (controller, service, repository, domain)
- DTO + Mapper (MapStruct)
- Repository (Spring Data JPA)
- Stateless token auth with a pluggable decoder (hybrid local / OIDC)
- Versioned schema migrations (Flyway)
- Scheduled background jobs for stale-session cleanup and SSE keep-alive
- Server-Sent Events push channel with a polling fallback for live rooms
- Design tokens with layered stylesheets (tokens, per-page, polish, motion)
