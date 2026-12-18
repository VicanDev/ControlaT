import { useState, useEffect, useMemo, Fragment } from 'react'
import { Check, Sparkles, ArrowLeft, X, LogIn, UserPlus, Smartphone, Zap, Crown, Shield } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Footer } from '../components/layout/Footer'
import { ModeToggle } from '../components/ModeToggle'
import { useAuth } from '../context/AuthContext'
import { usePlatform } from '../context/PlatformContext'
import { analyticsService } from '../services/analytics'
import { ANALYTICS_EVENTS } from '../constants/analyticsEvents'
import { getPricingAccent } from './pricingAccent'

// ─── Types ─────────────────────────────────────────────────────────────────
interface PricingPageProps { variant?: 'default' | 'next' }
type BillingCycle = 'monthly' | 'annual'
type PlanId = 'basic' | 'pro' | 'controlatodo'

interface FeatureRow {
  name: string
  subtext?: string
  basic: boolean | string
  pro: boolean | string
  controlatodo: boolean | string
}
interface FeatureGroup { category: string; features: FeatureRow[] }

// ─── Feature Comparison Data (3 Planes) ────────────────────────────────────
const getComparison = (_isInternational?: boolean): FeatureGroup[] => [
  {
    category: '📊 Control Diario y Registros',
    features: [
      { name: 'Registros al mes', basic: 'Hasta 80', pro: 'Ilimitados', controlatodo: 'Ilimitados' },
      { name: 'Modo Práctico (vista limpia y ágil)', basic: true, pro: true, controlatodo: true },
      { name: 'Cuentas y tarjetas multimoneda', basic: true, pro: true, controlatodo: true },
      { name: 'Deudas y préstamos por cobrar/pagar', basic: true, pro: true, controlatodo: true },
      { name: 'Análisis y reportes mensuales', basic: true, pro: true, controlatodo: true },
    ],
  },
  {
    category: '⚡ Suite de Gestión Pro',
    features: [
      { name: 'Modo Experto (herramientas avanzadas)', basic: false, pro: true, controlatodo: true },
      { name: 'Presupuestos mensuales', basic: 'Hasta 3', pro: 'Ilimitados', controlatodo: 'Ilimitados' },
      { name: 'Metas de ahorro inteligentes', basic: 'Hasta 3', pro: 'Ilimitadas', controlatodo: 'Ilimitadas' },
      { name: 'Suscripciones y gastos recurrentes', basic: false, pro: true, controlatodo: true },
      { name: 'Calendario de gastos y vencimientos', subtext: 'En Pro/ControlaTodo incluye proyección interactiva y alarmas de pago', basic: 'Historial visual', pro: 'Proactivo con Alertas', controlatodo: 'Proactivo con Alertas' },
      { name: 'Lista de compras inteligente', basic: false, pro: true, controlatodo: true },
      { name: 'Eventos y proyectos (viajes/obras)', basic: false, pro: true, controlatodo: true },
      { name: 'Centro de comprobantes e impuestos', basic: false, pro: true, controlatodo: true },
      { name: 'Sincronización en vivo con Google Sheets', subtext: 'Hoja Maestra viva y bidireccional en tu Google Drive sincronizada en tiempo real', basic: false, pro: true, controlatodo: true },
      { name: 'Exportación de datos (PDF / Excel / CSV)', basic: false, pro: true, controlatodo: true },
    ],
  },
  {
    category: '📱 Automatización Inteligente (Android)',
    features: [
      {
        name: 'Widgets Nativos de Escritorio',
        subtext: 'Consulta tu balance en tiempo real y registra movimientos con 1 toque desde la pantalla de inicio de tu celular.',
        basic: false,
        pro: true,
        controlatodo: true,
      },
      {
        name: 'Categorización Instantánea por IA',
        subtext: 'Clasifica tus gastos automáticamente al instante en segundos.',
        basic: false,
        pro: true,
        controlatodo: true,
      },
    ],
  },
  {
    category: '💬 Conectividad y Pareja',
    features: [
      {
        name: 'Registro Express por WhatsApp',
        subtext: 'Envía un mensaje de texto 24/7 por WhatsApp y ControlaT organiza tu gasto al instante en tu cuenta.',
        basic: false,
        pro: false,
        controlatodo: true,
      },
      {
        name: 'Mundo Alianza (Cuentas en Pareja)',
        subtext: 'Comparte cuentas y presupuestos con tu pareja o familiar sincronizado al instante.',
        basic: false,
        pro: false,
        controlatodo: true,
      },
    ],
  },
]

// ─── Cell renderer ──────────────────────────────────────────────────────────
function FeatureCell({ value }: { value: boolean | string }) {
  if (value === true)  return <Check size={17} className="mx-auto text-emerald-500" strokeWidth={2.5} />
  if (value === false) return <X size={15} className="mx-auto text-slate-300 dark:text-slate-600" strokeWidth={2} />
  return <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{value}</span>
}

// ─── Plan style maps ────────────────────────────────────────────────────────
const PLAN_CARD_STYLES: Record<PlanId, string> = {
  basic:       'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800',
  pro:         'bg-emerald-600 dark:bg-emerald-600 border-emerald-500 shadow-xl shadow-emerald-500/20 ring-2 ring-emerald-400',
  controlatodo: 'bg-purple-950/40 dark:bg-purple-950/50 border-purple-800/80 shadow-lg shadow-purple-900/20',
}
const PLAN_NAME_STYLES: Record<PlanId, string> = {
  basic:       'text-slate-700 dark:text-slate-200',
  pro:         'text-white',
  controlatodo: 'text-purple-300',
}
const PLAN_PRICE_STYLES: Record<PlanId, string> = {
  basic:       'text-slate-900 dark:text-white',
  pro:         'text-white',
  controlatodo: 'text-white',
}
const PLAN_BTN_STYLES: Record<PlanId, string> = {
  basic:       'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700',
  pro:         'bg-white hover:bg-slate-100 text-emerald-700 font-bold shadow-lg shadow-emerald-900/30',
  controlatodo: 'bg-purple-600 hover:bg-purple-700 text-white font-bold shadow-lg shadow-purple-600/30',
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function PricingPage({ variant = 'default' }: PricingPageProps) {
  const isNext = variant === 'next'
  const px = getPricingAccent(isNext)

  const [isInternational, setIsInternational] = useState(false)
  const [billing, setBilling] = useState<BillingCycle>('annual')
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showActivationModal, setShowActivationModal] = useState(false)

  const { user } = useAuth()
  const navigate = useNavigate()
  const { canShowUpgradeUI } = usePlatform()
  const isPWA = !canShowUpgradeUI

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('source') === 'app') {
      setShowActivationModal(true)
      window.history.replaceState({}, document.title, window.location.pathname + window.location.hash)
    }
  }, [])

  useEffect(() => {
    try {
      if (Intl.DateTimeFormat().resolvedOptions().timeZone !== 'America/Lima') setIsInternational(true)
    } catch { /* noop */ }
  }, [])

  // ── Pricing config (3 Planes) ──────────────────────────────────────────────
  const PRICING = useMemo(() => ({
    PERU: {
      basic: {
        monthly: { price: 'S/ 0', label: 'Gratis para siempre', link: '/register' },
        annual:  { price: 'S/ 0', label: 'Gratis para siempre', link: '/register', monthly_equiv: '', savings: '' },
      },
      pro: {
        monthly: { price: 'S/ 9.90', label: '/mes', link: 'https://www.mercadopago.com.pe/subscriptions/checkout?preapproval_plan_id=3a96b03116de43059befcd757f49fc4a' },
        annual:  { price: 'S/ 79.90', label: '/año', monthly_equiv: 'S/ 6.65/mes', savings: 'Ahorras 33%', link: 'https://www.mercadopago.com.pe/subscriptions/checkout?preapproval_plan_id=0e401485d467447fafe5df7f3d4569fd' },
      },
      controlatodo: {
        monthly: { price: 'S/ 24.90', label: '/mes', link: 'https://www.mercadopago.com.pe/subscriptions/checkout?preapproval_plan_id=20f8c7966c6046a8bd3b0ac919ad8e11' },
        annual:  { price: 'S/ 199.90', label: '/año', monthly_equiv: 'S/ 16.65/mes', savings: 'Ahorras 33%', link: 'https://www.mercadopago.com.pe/subscriptions/checkout?preapproval_plan_id=98acc33476634575935a4ab2b8a18392' },
      },
    },
    intl: {
      basic: {
        monthly: { price: '$0', label: 'Free forever', link: '/register' },
        annual:  { price: '$0', label: 'Free forever', link: '/register', monthly_equiv: '', savings: '' },
      },
      pro: {
        monthly: { price: '$2.99', label: '/mo', link: 'https://controlat.lemonsqueezy.com/checkout/buy/c11371cd-ace5-4ecf-a38d-cb0b30f6f9a4' },
        annual:  { price: '$24.99', label: '/yr', monthly_equiv: '$2.08/mo', savings: 'Save 31%', link: 'https://controlat.lemonsqueezy.com/checkout/buy/168235fc-a747-4949-9640-57eff338f425' },
      },
      controlatodo: {
        monthly: { price: '$6.99', label: '/mo', link: 'https://controlat.lemonsqueezy.com/checkout/buy/6eba9050-5602-40e7-8bd6-fb97a7639667' },
        annual:  { price: '$59.99', label: '/yr', monthly_equiv: '$4.99/mo', savings: 'Save 33%', link: 'https://controlat.lemonsqueezy.com/checkout/buy/84cf9ccb-2ebb-481a-b743-e5ed002a0c92' },
      },
    },
  }), [])

  const prices = isInternational ? PRICING.intl : PRICING.PERU

  const getPlanPrice = (planId: PlanId) => billing === 'monthly' ? prices[planId].monthly : prices[planId].annual

  const handleSubscription = (planId: PlanId, link: string) => {
    if (link === '/register') { navigate('/register'); return }
    analyticsService.trackEvent(ANALYTICS_EVENTS.CHECKOUT_START, { plan: planId, billing, region: isInternational ? 'intl' : 'peru' })
    if (!user) { sessionStorage.setItem('controlat_pending_payment', link); setShowAuthModal(true); return }
    const finalLink = (link.includes('lemonsqueezy.com') && user.email)
      ? `${link}${link.includes('?') ? '&' : '?'}checkout[email]=${encodeURIComponent(user.email)}`
      : link
    window.open(finalLink, '_blank')
  }

  // Metadata de los 3 Planes
  const planMeta: Record<PlanId, { name: string; tagline: string; icon: React.ReactNode; badge: string | null; popular: boolean }> = {
    basic:       { name: 'Básico',       tagline: 'Para quien empieza a ordenar sus finanzas diarias.', icon: <Shield size={18} />, badge: null, popular: false },
    pro:         { name: 'Pro',          tagline: 'Control total e ilimitado. Toda la suite contable y alertas.', icon: <Zap size={18} />, badge: 'El más elegido 🚀', popular: true },
    controlatodo: { name: 'ControlaTodo', tagline: 'Todo lo de Pro + WhatsApp y Cuentas en Pareja (2 usuarios con 1 plan).', icon: <Crown size={18} />, badge: '2 Cuentas en 1 💎', popular: false },
  }

  const highlights: Record<PlanId, { text: string; note?: string }[]> = {
    basic: [
      { text: 'Hasta 80 registros al mes' },
      { text: 'Modo Práctico (interfaz limpia y veloz)' },
      { text: 'Cuentas y tarjetas multimoneda' },
      { text: 'Control de deudas y préstamos' },
      { text: 'Hasta 3 presupuestos y 3 metas' },
      { text: 'Reportes y análisis mensual' },
    ],
    pro: [
      { text: 'Registros Ilimitados' },
      { text: 'Modo Experto + Suite de Gestión Pro' },
      { text: 'Presupuestos y Metas Ilimitadas' },
      { text: 'Suscripciones, Eventos, Lista de compras e Impuestos' },
      { 
        text: 'Widgets Nativos de Escritorio (Android)', 
        note: 'Consulta tu saldo y registra con 1 toque' 
      },
      { text: 'Sincronización en vivo con Google Sheets (Drive)' },
      { text: 'Exportación a PDF / Excel / CSV' },
    ],
    controlatodo: [
      { text: 'Todo lo incluido en el Plan Pro' },
      { text: 'Registro Express por WhatsApp (Texto 24/7)' },
      { text: 'Cuentas en Pareja (1 suscripción cubre a ambos)' },
      { text: 'Acceso prioritario a nuevas herramientas' },
    ],
  }

  const planIds: PlanId[] = ['basic', 'pro', 'controlatodo']

  return (
    <div className={px.root}>
      {/* ── Navbar ──────────────────────────────────────────────────────────── */}
      <nav className={px.nav}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => isPWA ? (window.history.length > 1 ? navigate(-1) : navigate('/vista-general')) : navigate(-1)}
              className="p-2 -ml-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Volver atrás"
            >
              <ArrowLeft size={20} />
            </button>
            <Link to="/" className="flex items-center gap-2.5 group">
              <img 
                src="/logo-transparent.png" 
                alt="ControlaT Logo" 
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain drop-shadow-sm transition-transform group-hover:scale-105" 
              />
              <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-outfit">Controla<span className="text-emerald-500 font-black">T</span></span>
            </Link>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <ModeToggle />
            <Link to="/login"><Button variant="ghost" size="sm" className="font-medium">Ingresar</Button></Link>
            <Link to="/register"><Button size="sm" className={px.navRegister}>Comenzar</Button></Link>
          </div>
        </div>
      </nav>

      <main className="pt-28 pb-24 px-4">

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <div className="max-w-3xl mx-auto mb-10 text-center">
          <h1 className={px.h1}>El plan que se adapta a <span className={px.h1Accent}>tu ritmo</span>.</h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed mt-3">
            Sin contratos ni cobros sorpresa. Cancela cuando quieras.
          </p>
        </div>

        {/* ── Region toggle ─────────────────────────────────────────────────── */}
        {!isPWA && (
          <div className="flex justify-center mb-6">
            <div className="bg-slate-100 dark:bg-slate-900 p-1.5 rounded-full border border-slate-200 dark:border-slate-800 flex items-center gap-1">
              <button onClick={() => setIsInternational(false)} className={`px-5 py-2 rounded-full text-sm font-bold transition-all duration-300 ${!isInternational ? px.regionToggleOn : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>🇵🇪 Perú (Soles)</button>
              <button onClick={() => setIsInternational(true)}  className={`px-5 py-2 rounded-full text-sm font-bold transition-all duration-300 ${isInternational ? px.regionToggleOn : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>🌎 Internacional (USD)</button>
            </div>
          </div>
        )}

        {/* ── Billing toggle ────────────────────────────────────────────────── */}
        {!isPWA && (
          <div className="flex justify-center mb-8">
            <div className="bg-slate-100 dark:bg-slate-900 p-1 rounded-full border border-slate-200 dark:border-slate-800 flex items-center">
              <button onClick={() => setBilling('monthly')} className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-300 ${billing === 'monthly' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
                Mensual
              </button>
              <button onClick={() => setBilling('annual')} className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-300 flex items-center gap-2 ${billing === 'annual' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
                Anual
                <span className="bg-emerald-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">Hasta 34% off</span>
              </button>
            </div>
          </div>
        )}



        {/* ── PWA compliance / Plan cards ───────────────────────────────────── */}
        {isPWA ? (
          <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-800 text-center shadow-xl">
            <div className="mb-6 flex justify-center"><div className={px.pwaIconWrap}><Sparkles size={32} /></div></div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Conoce nuestros planes</h2>
            <p className="text-slate-600 dark:text-slate-400 mb-8">
              Accede a todas las funciones con nuestros planes. Para suscribirte, ingresa a <strong>controla-t.vercel.app</strong> desde tu navegador.
            </p>
          </div>
        ) : (
          <>
            {/* Plan Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto mb-16">
              {planIds.map((planId) => {
                const meta  = planMeta[planId]
                const price = getPlanPrice(planId)
                const annualPrice = prices[planId].annual as { price: string; label: string; monthly_equiv?: string; savings?: string; link: string }

                return (
                  <div key={planId} className={`relative flex flex-col rounded-3xl p-7 border transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl ${meta.popular ? 'ring-2 ring-emerald-500/80 shadow-xl shadow-emerald-500/20' : ''} ${PLAN_CARD_STYLES[planId]}`}>
                    {meta.badge && (
                      <div className="absolute -top-3.5 left-0 right-0 flex justify-center">
                        <span className={`text-[11px] font-bold uppercase tracking-wider px-3.5 py-1 rounded-full shadow-md ${planId === 'pro' ? 'bg-emerald-500 text-white' : 'bg-purple-600 text-white'}`}>{meta.badge}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 mb-1 mt-1">
                      <span className={meta.popular ? 'text-white' : PLAN_NAME_STYLES[planId]}>{meta.icon}</span>
                      <h3 className={`text-xl font-bold ${meta.popular ? 'text-white' : PLAN_NAME_STYLES[planId]}`}>{meta.name}</h3>
                    </div>
                    <p className={`text-xs mb-5 leading-snug ${meta.popular ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>{meta.tagline}</p>

                    <div className="mb-6">
                      {planId === 'basic' ? (
                        <div className={`text-4xl font-extrabold ${PLAN_PRICE_STYLES[planId]}`}>Gratis</div>
                      ) : (
                        <>
                          <div className={`text-4xl font-extrabold ${PLAN_PRICE_STYLES[planId]}`}>
                            {price.price}
                            <span className={`text-sm font-normal ml-1 ${meta.popular ? 'text-emerald-100' : 'text-slate-400'}`}>{price.label}</span>
                          </div>
                          {billing === 'annual' && annualPrice.monthly_equiv && (
                            <div className={`text-xs mt-1.5 font-medium ${meta.popular ? 'text-emerald-100' : 'text-slate-400'}`}>{annualPrice.monthly_equiv}</div>
                          )}
                          {billing === 'annual' && annualPrice.savings && (
                            <span className={`inline-block mt-2 text-[10px] font-bold px-2.5 py-0.5 rounded-full ${meta.popular ? 'bg-white/20 text-white' : 'bg-purple-900/40 text-purple-300 border border-purple-700/50'}`}>
                              {annualPrice.savings}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <ul className="space-y-3 mb-8 flex-1">
                      {highlights[planId].map((item, i) => (
                        <li key={i} className={`flex items-start gap-2.5 text-xs font-medium ${meta.popular ? 'text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                          <div className={`mt-0.5 h-4 w-4 rounded-full flex items-center justify-center shrink-0 ${meta.popular ? 'bg-white/25 text-white' : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'}`}>
                            <Check size={9} strokeWidth={3} />
                          </div>
                          <div className="flex flex-col">
                            <span>{item.text}</span>
                            {item.note && <span className="text-[10px] text-slate-400 dark:text-slate-400 font-normal italic mt-0.5">{item.note}</span>}
                          </div>
                        </li>
                      ))}
                    </ul>

                    <button
                      onClick={() => handleSubscription(planId, price.link)}
                      className={`w-full h-12 rounded-xl text-sm font-bold transition-all duration-200 flex items-center justify-center gap-2 ${PLAN_BTN_STYLES[planId]}`}
                    >
                      {planId === 'basic' ? (user ? 'Continuar con Básico' : 'Comenzar gratis') : (user ? `Elegir ${meta.name}` : `Empieza con ${meta.name}`)}
                    </button>
                  </div>
                )
              })}
            </div>

            {/* Feature Comparison Table */}
            <div className="max-w-6xl mx-auto mb-20">
              <h2 className="text-2xl font-bold text-center text-slate-900 dark:text-white mb-2">Compara todos los planes</h2>
              <p className="text-center text-slate-500 dark:text-slate-400 text-sm mb-10">Sin letra pequeña. Esto es exactamente lo que incluye cada plan.</p>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="text-left p-4 font-semibold text-slate-500 dark:text-slate-400 w-64 bg-white dark:bg-slate-950">Funcionalidad</th>
                      {planIds.map((planId) => (
                        <th key={planId} className={`p-4 font-bold text-center w-36 ${planId === 'pro' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-950 ' + PLAN_NAME_STYLES[planId]}`}>
                          <div className="flex flex-col items-center gap-1">
                            <span>{planMeta[planId].name}</span>
                            {planId === 'pro' && <span className="text-[9px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full">El más elegido</span>}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {getComparison(isInternational).map((group, gi) => (
                      <Fragment key={`cat-${gi}`}>
                        <tr className="bg-slate-50 dark:bg-slate-900/50">
                          <td colSpan={4} className="px-4 py-2 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{group.category}</td>
                        </tr>
                        {group.features.map((feat, fi) => (
                          <tr key={`feat-${gi}-${fi}`} className="border-t border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                            <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300 font-medium text-xs">
                              <div className="flex flex-col">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{feat.name}</span>
                                {feat.subtext && <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal leading-snug mt-1">{feat.subtext}</span>}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-center"><FeatureCell value={feat.basic} /></td>
                            <td className="px-4 py-3.5 text-center bg-emerald-50/50 dark:bg-emerald-950/20"><FeatureCell value={feat.pro} /></td>
                            <td className="px-4 py-3.5 text-center"><FeatureCell value={feat.controlatodo} /></td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                      <td className="p-4 text-xs font-semibold text-slate-500">Precio {billing === 'annual' ? 'anual' : 'mensual'}</td>
                      {planIds.map((planId) => (
                        <td key={planId} className={`p-4 text-center ${planId === 'pro' ? 'bg-emerald-50 dark:bg-emerald-950/30' : ''}`}>
                          <button onClick={() => handleSubscription(planId, getPlanPrice(planId).link)} className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all ${PLAN_BTN_STYLES[planId]}`}>
                            {planId === 'basic' ? 'Gratis' : getPlanPrice(planId).price}
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Trust Banner */}
            <div className="max-w-5xl mx-auto">
              <div className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 py-6 px-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
                  {[
                    { icon: '🔒', title: 'Datos cifrados', desc: 'Cifrado AES-256 en tránsito y reposo' },
                    { icon: '🚫', title: 'Sin publicidad', desc: 'Nunca vendemos tu información a nadie' },
                    { icon: '📤', title: 'Tus datos son tuyos', desc: 'Exporta y elimina cuando quieras' },
                  ].map((item) => (
                    <div key={item.title} className="flex flex-col items-center gap-1">
                      <span className="text-2xl">{item.icon}</span>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
      <Footer />

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-in zoom-in-95 duration-200 relative">
            <button type="button" onClick={() => setShowAuthModal(false)} className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"><X size={18} /></button>
            <div className="text-center mb-6">
              <div className={px.modalIconWrap}><Sparkles size={24} className={px.modalSparkles} /></div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">¿Ya tienes cuenta en ControlaT?</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Inicia sesión para continuar con tu pago de forma segura.</p>
            </div>
            <div className="space-y-3">
              <Link to={`/login?redirect=/premium&openPayment=true`} onClick={() => setShowAuthModal(false)} className={px.modalLogin}><LogIn size={18} /> Sí, iniciar sesión</Link>
              <div className={px.modalDash}>
                <Link to={`/register?redirect=/premium&openPayment=true`} onClick={() => setShowAuthModal(false)} className="flex items-center justify-center gap-2 w-full h-11 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-gray-300 font-semibold rounded-lg border border-gray-200 dark:border-slate-700 transition-all"><UserPlus size={18} /> No, crear cuenta nueva</Link>
                <div className={px.modalTrial}>
                  <span className="text-lg leading-none mt-0.5">🎁</span>
                  <p className={px.modalTrialText}>Los usuarios nuevos obtienen <strong>14 días de prueba gratuita</strong> con acceso completo.</p>
                </div>
              </div>
            </div>
            <p className="text-xs text-center text-gray-400 dark:text-gray-500 mt-5">Tu plan seleccionado se recordará automáticamente.</p>
          </div>
        </div>
      )}

      {/* Activation Modal */}
      {showActivationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-sm w-full p-6 animate-in zoom-in-95 duration-200 relative border border-slate-100 dark:border-white/5">
            <button type="button" onClick={() => setShowActivationModal(false)} className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"><X size={18} /></button>
            <div className="text-center mb-5">
              <div className="w-12 h-12 rounded-2xl bg-primary-50 dark:bg-primary-950/30 flex items-center justify-center text-primary-600 mx-auto mb-4 border border-primary-100/50 dark:border-primary-900/20"><Sparkles size={24} className="animate-pulse" /></div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">¡Explora tus planes! 🚀</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Tus 14 días de prueba ya están activos.</p>
            </div>
            <div className="space-y-4 text-center">
              <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">Por políticas de Google Play Store, los precios y opciones de compra se muestran exclusivamente aquí en la web.</p>
              <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800/50 text-left"><p className="text-xs font-medium text-slate-700 dark:text-slate-300">💡 <strong>Recomendación:</strong> Usa la app en tu celular para registrar gastos e interactuar con el tutorial.</p></div>
            </div>
            <div className="space-y-3 mt-6">
              <a href="controlat://open" className="flex items-center justify-center gap-2 w-full h-11 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-xl shadow-lg shadow-primary-600/25 transition-all"><Smartphone size={18} /> Abrir App ControlaT</a>
              <button type="button" onClick={() => setShowActivationModal(false)} className="flex items-center justify-center gap-2 w-full h-11 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-gray-300 font-semibold rounded-xl border border-gray-200 dark:border-slate-700 transition-all">Entendido, ver planes web</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
