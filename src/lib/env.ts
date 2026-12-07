/** Centralised environment access. Server-only values must never reach the client. */

function get(key: string, fallback = ""): string {
  return process.env[key] ?? fallback;
}

export const env = {
  // data
  dbDriver: get("DB_DRIVER", "libsql") as "libsql" | "supabase",
  libsqlUrl: get("LIBSQL_URL", "file:./data/app.db"),
  libsqlAuthToken: get("LIBSQL_AUTH_TOKEN"),
  databaseUrl: get("DATABASE_URL"),
  supabaseUrl: get("SUPABASE_URL"),
  supabaseAnonKey: get("SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: get("SUPABASE_SERVICE_ROLE_KEY"),

  // auth
  authDriver: get("AUTH_DRIVER", "dev") as "dev" | "supabase",
  authSessionSecret: get("AUTH_SESSION_SECRET", "dev-insecure-secret-change-me-please!!"),
  // shared access password — when set, /login requires it and the app is gated
  appPassword: get("APP_PASSWORD"),

  // ai
  anthropicApiKey: get("ANTHROPIC_API_KEY"),
  openaiApiKey: get("OPENAI_API_KEY"),
  googleApiKey: get("GOOGLE_API_KEY"),
  aiDefaultProvider: get("AI_DEFAULT_PROVIDER", "anthropic") as "anthropic" | "openai" | "google",
  aiOrchestratorModel: get("AI_ORCHESTRATOR_MODEL", "claude-sonnet-4-5"),
  aiFastModel: get("AI_FAST_MODEL", "claude-haiku-4-5-20251001"),
  googleModel: get("GOOGLE_MODEL", "gemini-2.0-flash"),
  // max successful web searches per rolling 24h (each one is billed by Google)
  webSearchDailyCap: Math.max(0, Number(get("WEB_SEARCH_DAILY_CAP", "30")) || 0),
  openaiModel: get("OPENAI_MODEL", "gpt-4o"),

  // Google OAuth (Gmail / Calendar / Drive connectors)
  googleOauthClientId: get("GOOGLE_OAUTH_CLIENT_ID"),
  googleOauthClientSecret: get("GOOGLE_OAUTH_CLIENT_SECRET"),
  encryptionKey: get("ENCRYPTION_KEY", get("AUTH_SESSION_SECRET", "dev-insecure-secret-change-me-please!!")),

  // WhatsApp — self-hosted WAHA (see ~/.claude/skills/whatsapp-self)
  wahaBaseUrl: get("WAHA_BASE_URL", "http://localhost:3000"),
  wahaApiKey: get("WAHA_API_KEY"),
  wahaSession: get("WAHA_SESSION", "default"),
  wahaWebhookSecret: get("WAHA_WEBHOOK_SECRET"),
  // URL WAHA (in Docker) uses to reach this app; host.docker.internal on Docker Desktop
  wahaWebhookUrl: get("WAHA_WEBHOOK_URL"),
  waCountryCode: get("WA_COUNTRY_CODE", "972"),

  // WhatsApp — official Meta Cloud API (preferred once set; falls back to WAHA)
  metaWaToken: get("META_WA_TOKEN"), // permanent (system-user) access token
  metaWaPhoneNumberId: get("META_WA_PHONE_NUMBER_ID"),
  metaWaVerifyToken: get("META_WA_VERIFY_TOKEN"), // our own string, echoed in the GET challenge
  metaAppSecret: get("META_APP_SECRET"), // for X-Hub-Signature-256 verification
  metaGraphVersion: get("META_GRAPH_VERSION", "v21.0"),
  // Facebook Messenger + Instagram DMs — same Meta app/webhook. Page access token
  // (from the system user) + the Page id; metaIgId = the linked Instagram professional account.
  metaPageId: get("META_PAGE_ID"),
  metaPageToken: get("META_PAGE_TOKEN"),
  metaIgId: get("META_IG_ID"),
  // template used to open a conversation with a customer who wrote to a private line
  metaOutreachTemplate: get("META_WA_OUTREACH_TEMPLATE", "customer_outreach"),
  // template for the pre-appointment reminder — business-initiated, almost always
  // outside the 24h window, so it must go as an approved template ({{1}}=name, {{2}}=time)
  metaReminderTemplate: get("META_WA_REMINDER_TEMPLATE", "appointment_reminder"),
  // free-form owner→customer message outside the 24h window: {{1}}=name, {{2}}=body
  metaOwnerMessageTemplate: get("META_WA_OWNER_MESSAGE_TEMPLATE", "dalor_note"),
  // reminders/briefs/approvals the assistant sends to Paz/Yair themselves —
  // worded as a personal assistant, not the customer-service dalor_note
  metaOwnerUpdateTemplate: get("META_WA_OWNER_UPDATE_TEMPLATE", "owner_update"),
  // booking confirmation outside the 24h window: {{1}}=name, {{2}}=date, {{3}}=time, {{4}}=service
  metaBookingConfirmTemplate: get("META_WA_BOOKING_CONFIRM_TEMPLATE", "dalor_booking_confirm"),
  // booking cancelled at the customer's request: {{1}}=name, {{2}}=date, {{3}}=time
  metaBookingCancelConfirmTemplate: get("META_WA_BOOKING_CANCEL_CONFIRM_TEMPLATE", "dalor_booking_cancel_confirm"),
  metaTemplateLang: get("META_WA_TEMPLATE_LANG", "he"),
  // customer messages land on יאיר's line; resolve owner + business workspace
  whatsappOwnerEmail: get("WHATSAPP_OWNER_EMAIL", "yair@dalor.co.il"),
  whatsappWorkspaceSlug: get("WHATSAPP_WORKSPACE_SLUG", "dalor"),
  // owners' phone numbers: "email:number,email:number" — enables owner commands
  // over WhatsApp AND owner reminders/summaries/approvals delivered to WhatsApp
  ownerWhatsapp: get("OWNER_WHATSAPP"),
  ownerWaNotify: get("OWNER_WA_NOTIFY", "1") !== "0", // owner alerts also go to WhatsApp

  // push notifications (VAPID)
  vapidPublic: get("VAPID_PUBLIC"),
  vapidPrivate: get("VAPID_PRIVATE"),
  vapidSubject: get("VAPID_SUBJECT", "mailto:dalor@dalor.co.il"),

  // assistant autonomy default: "draft_only" (nothing auto-sends) | "active"
  assistantModeDefault: (get("ASSISTANT_MODE", "draft_only") as "draft_only" | "active"),

  // DALOR barber booking app (dalorbook.duckdns.org)
  dalorBarberUrl: get("DALOR_BARBER_URL", "https://dalorbook.duckdns.org"),
  dalorBarberAdminKey: get("DALOR_BARBER_ADMIN_KEY"),
  // Customer appointment reminders are owned by the booking system (it holds the
  // customer's WhatsApp consent). Keep this off to avoid duplicates / no-consent sends.
  apptRemindersEnabled: get("APPT_REMINDERS_ENABLED", "false") === "true",
  apptReminderLeadHours: Number(get("APPT_REMINDER_LEAD_HOURS", "3.5")) || 3.5,

  // scheduler / cron auth (Stage 4)
  cronSecret: get("CRON_SECRET"),
  plannerSecret: get("PLANNER_SHARED_SECRET"), // DALOR PLANNER → reminders door (separate from CRON_SECRET)

  // app
  appUrl: get("APP_URL", "http://localhost:4310"),
  appTimezone: get("APP_TIMEZONE", "Asia/Jerusalem"),
} as const;

/** True when no real LLM provider key is configured — the system falls back to
 *  deterministic local reasoning so the app stays fully usable offline. */
export const AI_MOCK_MODE =
  !env.anthropicApiKey && !env.openaiApiKey && !env.googleApiKey;
