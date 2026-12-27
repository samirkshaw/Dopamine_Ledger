import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, ExternalLink, RefreshCw, Unplug } from 'lucide-react';
import { C } from '../../theme.js';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly';
const GOOGLE_IDENTITY_SCRIPT = 'https://accounts.google.com/gsi/client';

let googleIdentityPromise;

function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google);
  if (!googleIdentityPromise) {
    googleIdentityPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${GOOGLE_IDENTITY_SCRIPT}"]`);
      const script = existing || document.createElement('script');
      const onLoad = () => window.google?.accounts?.oauth2
        ? resolve(window.google)
        : reject(new Error('Google sign-in could not be initialized.'));
      const onError = () => reject(new Error('Could not load Google sign-in. Check your connection and try again.'));
      if (!existing) {
        script.src = GOOGLE_IDENTITY_SCRIPT;
        script.async = true;
        script.defer = true;
        script.addEventListener('load', onLoad, { once: true });
        script.addEventListener('error', onError, { once: true });
        document.head.appendChild(script);
      } else {
        script.addEventListener('load', onLoad, { once: true });
        script.addEventListener('error', onError, { once: true });
        if (window.google?.accounts?.oauth2) onLoad();
      }
    }).catch(error => {
      googleIdentityPromise = null;
      throw error;
    });
  }
  return googleIdentityPromise;
}

function requestCalendarAccess(google) {
  return new Promise((resolve, reject) => {
    try {
      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: CALENDAR_SCOPE,
        callback: response => {
          if (response.error) {
            reject(new Error(response.error_description || response.error));
            return;
          }
          if (!response.access_token) {
            reject(new Error('Google did not return an access token.'));
            return;
          }
          resolve(response.access_token);
        },
        error_callback: error => reject(new Error(error?.message || 'Google authorization was interrupted.')),
      });
      tokenClient.requestAccessToken({ prompt: 'consent' });
    } catch (error) {
      reject(error);
    }
  });
}

function localDayBounds(date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { timeMin: start.toISOString(), timeMax: end.toISOString() };
}

function formatEventTime(event) {
  if (event.start?.date) return 'All day';
  const value = event.start?.dateTime;
  if (!value) return 'Time not set';
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function GoogleCalendarPanel() {
  const [accessToken, setAccessToken] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const [connectedEmail, setConnectedEmail] = useState('');
  const today = useMemo(() => new Date(), []);
  const dayLabel = today.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  const loadEvents = useCallback(async (token) => {
    setLoading(true);
    setError('');
    try {
      const { timeMin, timeMax } = localDayBounds(today);
      const params = new URLSearchParams({
        timeMin,
        timeMax,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '250',
      });
      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          setAccessToken(null);
          throw new Error('Your Google Calendar connection expired. Connect again to continue.');
        }
        throw new Error(payload.error?.message || 'Could not load Google Calendar events.');
      }
      setEvents(payload.items || []);
    } catch (loadError) {
      setError(loadError.message || 'Could not load calendar events.');
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    if (accessToken) loadEvents(accessToken);
  }, [accessToken, loadEvents]);

  async function connectCalendar() {
    setConnecting(true);
    setError('');
    try {
      const google = await loadGoogleIdentity();
      const token = await requestCalendarAccess(google);
      setAccessToken(token);
      setConnectedEmail('Google Calendar');
    } catch (connectError) {
      setError(connectError.message || 'Could not connect Google Calendar.');
    } finally {
      setConnecting(false);
    }
  }

  function disconnectCalendar() {
    if (accessToken && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(accessToken, () => {});
    }
    setAccessToken(null);
    setEvents([]);
    setConnectedEmail('');
    setError('');
  }

  const cardStyle = {
    background: 'rgba(21, 17, 32, 0.7)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    border: `1px solid ${C.line}`,
    borderRadius: 18,
    padding: 18,
    marginBottom: 18,
  };

  return (
    <section aria-label="Google Calendar agenda" className="hs-card-hover" style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 11, display: 'grid', placeItems: 'center', background: 'rgba(157,141,241,0.14)', color: C.violet }}>
            <CalendarDays size={18} />
          </div>
          <div>
            <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: 15 }}>Calendar agenda</div>
            <div style={{ fontSize: 11.5, color: C.sub, marginTop: 2 }}>{dayLabel} · Google Calendar</div>
          </div>
        </div>
        {accessToken ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: C.good, fontWeight: 700 }}>Connected</span>
            <button type="button" onClick={() => loadEvents(accessToken)} disabled={loading} className="hs-btn" title="Refresh events" style={{ display: 'flex', alignItems: 'center', gap: 5, border: `1px solid ${C.line}`, background: 'rgba(255,255,255,0.04)', color: C.sub, borderRadius: 9, padding: '7px 9px', fontSize: 11, opacity: loading ? 0.6 : 1 }}>
              <RefreshCw size={12} /> Refresh
            </button>
            <button type="button" onClick={disconnectCalendar} className="hs-btn" style={{ display: 'flex', alignItems: 'center', gap: 5, border: `1px solid ${C.line}`, background: 'rgba(255,255,255,0.04)', color: C.sub, borderRadius: 9, padding: '7px 9px', fontSize: 11 }}>
              <Unplug size={12} /> Disconnect
            </button>
          </div>
        ) : null}
      </div>

      {!GOOGLE_CLIENT_ID ? (
        <div style={{ border: `1px solid ${C.line}`, background: 'rgba(255,255,255,0.025)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.ink, marginBottom: 5 }}>Google Calendar isn't configured yet</div>
          <div style={{ fontSize: 12, lineHeight: 1.6, color: C.sub }}>
            Add a Google OAuth Web Client ID as <code style={{ color: C.gold }}>VITE_GOOGLE_CLIENT_ID</code> in your local environment and Vercel project settings. Follow the setup guide in the repository.
          </div>
        </div>
      ) : !accessToken ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 12, lineHeight: 1.55, color: C.sub, maxWidth: 440 }}>
            View today's Google Calendar events alongside your Ledger tasks. Calendar events stay separate and are never copied into your task list.
          </div>
          <button type="button" onClick={connectCalendar} disabled={connecting} className="hs-btn" style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'linear-gradient(135deg, #F5C869, #D97706)', border: 'none', borderRadius: 10, padding: '10px 14px', fontSize: 12, fontWeight: 700, color: '#181003', opacity: connecting ? 0.65 : 1 }}>
            <CalendarDays size={14} /> {connecting ? 'Connecting…' : 'Connect Google Calendar'}
          </button>
        </div>
      ) : (
        <div>
          {loading && events.length === 0 ? (
            <div style={{ fontSize: 12, color: C.sub, padding: '12px 2px' }}>Loading today's events…</div>
          ) : events.length === 0 ? (
            <div style={{ fontSize: 12, color: C.sub, padding: '12px 2px' }}>No events scheduled for today.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {events.map(event => (
                <div key={event.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 12px', borderRadius: 11, background: 'rgba(255,255,255,0.035)', border: `1px solid ${C.line}` }}>
                  <div style={{ width: 76, flexShrink: 0, fontSize: 11, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", color: C.violet }}>
                    <Clock3 size={11} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {formatEventTime(event)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: C.ink, fontWeight: 600, overflowWrap: 'anywhere' }}>{event.summary || '(Untitled event)'}</div>
                    {event.location && <div style={{ fontSize: 11, color: C.sub, marginTop: 3 }}>{event.location}</div>}
                  </div>
                  {event.htmlLink && (
                    <a href={event.htmlLink} target="_blank" rel="noreferrer" aria-label="Open event in Google Calendar" style={{ color: C.sub, display: 'flex', padding: 5 }}>
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
          {loading && events.length > 0 && <div style={{ fontSize: 10.5, color: C.sub, marginTop: 8 }}>Refreshing…</div>}
        </div>
      )}

      {error && <div role="alert" style={{ marginTop: 12, color: C.bad, fontSize: 12, lineHeight: 1.5 }}>{error}</div>}
      <div style={{ fontSize: 10.5, color: C.subMuted, marginTop: 12 }}>
        Read-only access · Your Google access token stays in memory and is not saved to Ledger or Supabase.
      </div>
    </section>
  );
}

export default GoogleCalendarPanel;
