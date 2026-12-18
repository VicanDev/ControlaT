import { Link } from 'react-router-dom'
import { Card } from '../ui/Primitives'

export function LandingScreen() {
  return (
    <div className="min-h-[100dvh] flex flex-col px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8">
      <div className="flex items-center gap-3 mb-10">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-white shadow-soft border border-ink-100/80">
          <img src="/logo.png" alt="ControlaT" className="w-11 h-11 object-contain" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-400">Prototipo UX</p>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">ControlaT</h1>
        </div>
      </div>
      <p className="text-ink-600 text-sm leading-relaxed mb-8">
        Maquetación móvil de referencia — misma arquitectura de paneles que la app real, diseño independiente.
      </p>
      <Link
        to="/app/vista-general"
        className="mt-auto w-full py-4 rounded-2xl bg-accent text-white text-center font-semibold shadow-lg shadow-indigo-500/25 active:scale-[0.99] transition-transform"
      >
        Entrar al prototipo
      </Link>
      <Link to="/login" className="mt-4 text-center text-sm font-semibold text-accent py-2">
        Iniciar sesión (mock)
      </Link>
    </div>
  )
}

export function LoginScreen() {
  return (
    <div className="px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8 min-h-[100dvh] flex flex-col">
      <div className="flex flex-col items-center mb-8">
        <div className="w-20 h-20 rounded-2xl flex items-center justify-center bg-white shadow-soft border border-ink-100/80 mb-4">
          <img src="/logo.png" alt="ControlaT" className="w-16 h-16 object-contain" />
        </div>
        <h1 className="text-xl font-bold text-ink-900">Bienvenido</h1>
        <p className="text-sm text-ink-500 mt-1">Solo maqueta — sin backend</p>
      </div>
      <Card className="space-y-4">
        <div>
          <label className="text-xs font-medium text-ink-500">Correo</label>
          <div className="mt-1 h-12 rounded-xl border border-ink-200 bg-ink-50/50 px-3 flex items-center text-sm text-ink-400">usuario@ejemplo.com</div>
        </div>
        <div>
          <label className="text-xs font-medium text-ink-500">Contraseña</label>
          <div className="mt-1 h-12 rounded-xl border border-ink-200 bg-ink-50/50 px-3 flex items-center text-sm text-ink-400">••••••••</div>
        </div>
        <Link
          to="/app/vista-general"
          className="block w-full py-3.5 rounded-xl bg-accent text-white text-center font-semibold"
        >
          Continuar al prototipo
        </Link>
      </Card>
      <div className="mt-6 text-center space-y-2 text-sm">
        <Link to="/forgot-password" className="text-accent font-medium">
          Olvidé mi contraseña
        </Link>
        <p className="text-ink-500">
          ¿No tienes cuenta?{' '}
          <Link to="/register" className="text-accent font-semibold">
            Registro
          </Link>
        </p>
      </div>
      <Link to="/" className="mt-auto text-center text-sm text-ink-500 py-4">
        ← Volver
      </Link>
    </div>
  )
}

export function SimplePublicScreen({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="px-6 py-8 min-h-[100dvh] flex flex-col">
      <div className="flex items-center gap-3 mb-6">
        <img src="/logo.png" alt="" className="w-10 h-10 object-contain" />
        <h1 className="text-lg font-bold text-ink-900">{title}</h1>
      </div>
      <p className="text-sm text-ink-600 leading-relaxed flex-1">{subtitle}</p>
      <Link to="/login" className="text-center text-accent font-semibold py-4">
        Volver a login
      </Link>
    </div>
  )
}

export function OnboardingScreen() {
  return (
    <div className="px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8 min-h-[100dvh] flex flex-col">
      <img src="/logo.png" alt="" className="w-16 h-16 object-contain mb-6" />
      <h1 className="text-2xl font-bold text-ink-900 mb-2">Empecemos</h1>
      <p className="text-sm text-ink-600 mb-8">Tres pasos breves. Sin datos reales.</p>
      <div className="space-y-3 flex-1">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="py-4">
            <p className="text-sm font-semibold text-ink-800">Paso {i}</p>
            <p className="text-xs text-ink-500 mt-1">Placeholder de contenido de onboarding.</p>
          </Card>
        ))}
      </div>
      <Link to="/app/vista-general" className="block w-full py-4 rounded-2xl bg-accent text-white text-center font-semibold">
        Ir al inicio
      </Link>
    </div>
  )
}

export function BlogListScreen() {
  return (
    <div className="px-4 py-6">
      <div className="flex items-center gap-2 mb-6">
        <img src="/logo.png" alt="" className="w-8 h-8 object-contain" />
        <h1 className="text-lg font-bold">Blog</h1>
      </div>
      <Link to="/blog/post-1" className="block Card mb-3">
        <p className="font-semibold text-ink-900">Cómo controlar gastos</p>
        <p className="text-xs text-ink-500 mt-1">Lectura · 5 min</p>
      </Link>
    </div>
  )
}

export function BlogPostScreen() {
  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-bold text-ink-900 mb-4">Artículo de ejemplo</h1>
      <p className="text-sm text-ink-600 leading-relaxed">Cuerpo del artículo (placeholder).</p>
      <Link to="/blog" className="inline-block mt-8 text-accent font-semibold text-sm">
        ← Blog
      </Link>
    </div>
  )
}

export function PremiumPublicScreen() {
  return (
    <div className="px-6 py-8 min-h-[100dvh] flex flex-col">
      <div className="flex items-center gap-3 mb-6">
        <img src="/logo.png" alt="" className="w-12 h-12 object-contain" />
        <h1 className="text-xl font-bold">Planes</h1>
      </div>
      <Card className="flex-1 mb-4 border-2 border-indigo-200/80">
        <p className="font-bold text-ink-900">Premium</p>
        <p className="text-2xl font-bold text-accent mt-2">S/ 19</p>
        <p className="text-xs text-ink-500 mt-1">/ mes · maqueta</p>
      </Card>
      <Link to="/" className="text-center text-accent font-semibold">
        Inicio
      </Link>
    </div>
  )
}
