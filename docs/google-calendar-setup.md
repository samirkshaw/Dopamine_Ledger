# Google Calendar setup

Dopamine Ledger's first Calendar integration is deliberately read-only. It displays events from the signed-in Google account in the Today view; it does not create, edit, delete, or copy events into Ledger tasks.

## 1. Create a Google Cloud project

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project for Dopamine Ledger.
3. In **APIs & Services → Library**, enable **Google Calendar API**.
4. In **Google Auth Platform**, configure the app name, support email, audience, and contact details.
5. Add your Google account as a test user while the OAuth app is in Testing mode (if the audience is External).

## 2. Create an OAuth client

1. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Choose **Web application**.
3. Add the origins where the app runs under **Authorized JavaScript origins**, for example:
   - `http://localhost:5173`
   - Your exact Vercel production origin, such as `https://your-project.vercel.app`
   - Any custom domain you use
4. No redirect URI is required for the Google Identity Services token-client popup flow used here.
5. Copy the OAuth client ID. It is a public client identifier, not a client secret.

## 3. Configure Dopamine Ledger

Create or update `.env.local` in the project root:

```env
VITE_GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
```

Keep the existing Supabase environment variables unchanged. Do not add a Google client secret or service-account key to the frontend.

For Vercel, add `VITE_GOOGLE_CLIENT_ID` under **Project → Settings → Environment Variables** for Preview and Production as appropriate, then redeploy.

## 4. Connect

1. Sign in to Dopamine Ledger.
2. Open **Today**.
3. Select **Connect Google Calendar** and approve the read-only Calendar permission.
4. Today's events will appear above your Ledger task agenda. Use Refresh to fetch the latest list, or Disconnect to revoke the current token.

The access token is held only in page memory. It is not written to localStorage, sessionStorage, or Supabase. If the page is reloaded or the Today view is unmounted, connect again.

## Permission and future write support

The current scope is `https://www.googleapis.com/auth/calendar.events.readonly`. It cannot modify Calendar data.

The Calendar API calls are isolated in `src/components/todo/GoogleCalendarPanel.jsx`, separate from task CRUD. A later write-enabled release can add explicit create/update/delete actions and request the broader `https://www.googleapis.com/auth/calendar.events` permission only when the user enables that capability. Calendar event IDs should remain Google-owned identifiers; events should not be duplicated as Ledger tasks.

## Troubleshooting

- **Origin not allowed:** Add the exact browser origin (scheme + hostname + port) to the OAuth client's Authorized JavaScript origins.
- **Access blocked / app not verified:** If the OAuth app is in Testing mode, add the Google account you're using as a test user.
- **API not enabled:** Confirm Google Calendar API is enabled in the same Cloud project as the OAuth client.
- **Changes not visible on Vercel:** Confirm the environment variable is set for the deployment environment and redeploy.
