// Backend: the same companion server the Meta Ray-Ban Display app uses.
// Slack tokens live only on that server (Render env vars), never here.
export const BACKEND = 'https://slack-glasses-server.onrender.com';

// The reply/mark-read/dismiss endpoints are gated by a shared key
// (REPLY_KEY on the server). Do NOT hardcode the real key in this file —
// this project may be shared publicly. Instead, open the app on the
// phone once and enter the key on the phone page; it is kept in the
// app's on-device storage (see PhoneScene.ts) and never leaves the phone
// except as the `key` field to the backend above.
export const REPLY_KEY_PLACEHOLDER = '';
