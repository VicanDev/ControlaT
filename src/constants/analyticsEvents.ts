/**
 * P3 Growth Analytics: Taxonomía de eventos
 * Usar estos nombres en analyticsService.trackEvent() para funnel y reportes internos.
 */
export const ANALYTICS_EVENTS = {
  // --- Activación / Funnel ---
  SIGNUP: 'signup',
  LOGIN: 'login',
  ONBOARDING_COMPLETE: 'onboarding_complete',
  ACTIVATION_FIRST_TRANSACTION: 'activation_first_transaction',

  // --- Producto ---
  TRANSACTION_CREATED: 'transaction_created',
  APP_OPEN: 'app_open',
  TAB_VIEW: 'tab_view',
  PAGE_VIEW: 'page_view',

  // --- Monetización ---
  CHECKOUT_START: 'checkout_start',
  PREMIUM_ACTIVATED: 'premium_activated',
  PREMIUM_GATE_HIT: 'premium_gate_hit',
  PREMIUM_SUGGESTION_CLICK: 'premium_suggestion_click',

  // --- Interacción ---
  CLICK: 'click',
  FEATURE_USE: 'feature_use',

  // --- Admin ---
  ADMIN_ACTION: 'admin_action',
} as const

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS]

/** Eventos que forman el funnel de crecimiento (orden) */
export const GROWTH_FUNNEL_EVENTS: readonly AnalyticsEventName[] = [
  ANALYTICS_EVENTS.SIGNUP,
  ANALYTICS_EVENTS.ONBOARDING_COMPLETE,
  ANALYTICS_EVENTS.ACTIVATION_FIRST_TRANSACTION,
  ANALYTICS_EVENTS.PREMIUM_ACTIVATED,
] as const
