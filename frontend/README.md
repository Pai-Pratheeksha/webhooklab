
# WebhookLab Dashboard

The developer-facing interface for the WebhookLab event processing and webhook delivery platform.

## Technology Stack

- React and TypeScript
- Vite
- Tailwind CSS and shadcn/ui
- TanStack Query
- React Router
- React Hook Form and Zod
- Axios
- Lucide icons
- Sonner notifications

## Local Development

```bash
cp .env.example .env
npm ci
npm run dev
```

Configure the backend URL in `.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:4000/api/v1
```

Dashboard URL: http://127.0.0.1:5173

The backend API must be running for authentication and API operations.

## Implemented Features

- Responsive dashboard layout
- Light, dark and system themes
- Registration and login
- Protected routes
- Persistent authentication sessions
- Automatic access token renewal
- Cross-tab authentication synchronization
- Account menu and logout
- Centralized API error handling

## Authentication

Access tokens are held in memory. Refresh tokens are stored in server-managed HttpOnly cookies.

The default access token lifetime is 15 minutes, while authentication sessions have an absolute lifetime of 24 hours.

Web Locks coordinate authentication operations across supported browser tabs.

## Commands

| Command | Purpose |
|---|---|
| npm run dev | Start development server |
| npm run build | Typecheck and build |
| npm run lint | Run ESLint |
| npm run preview | Preview production build |

## Project Structure

```text
src/
├── components/
│   ├── auth/
│   ├── layout/
│   ├── shared/
│   └── ui/
├── features/
│   ├── auth/
│   ├── endpoints/
│   └── projects/
├── hooks/
├── lib/
├── pages/
├── App.tsx
└── main.tsx
```

## Development Status

The dashboard foundation, authentication, project management and endpoint management interfaces are implemented and locally validated.

## Project Management

Implemented features:

- Create, list, edit and soft-delete projects.
- Database-level search by name and description.
- Debounced search and paginated project listing.
- Shared project switcher across dashboard pages.
- Account-specific persistent project selection.
- Project-specific overview with loading, error and empty states.
- Responsive layouts with light and dark themes.


## Endpoint Management

Implemented features:

- Project-scoped endpoint listing with responsive endpoint cards.
- Create, edit, activate, deactivate and soft-delete endpoints.
- Event subscription management with support for all-event subscriptions.
- One-time signing-secret dialog with reveal, hide, copy and acknowledgment controls.
- Project-wide total, active and inactive endpoint statistics.
- Paginated endpoint listings with automatic page adjustment after deletion.
- Duplicate endpoint configuration error handling.
- Form validation and loading, empty and error states.
- Responsive layouts with light and dark themes.

## Upcoming Features

- API key management and event publishing.
- Event history and event details.
- Delivery monitoring, attempt history and manual replay.
- Dashboard monitoring statistics and activity visualization.

Dashboard overview statistics remain placeholders until monitoring integration is completed.
