import { Link } from 'react-router-dom'
import { Card } from '../ui/Primitives'

export function DemoSearch() {
  return (
    <div className="px-4 py-4 space-y-4">
      <div className="h-11 rounded-xl border border-ink-200 bg-white px-3 flex items-center text-sm text-ink-400">Buscar transacciones…</div>
      <p className="text-xs text-ink-500">Resultados vacíos en prototipo.</p>
      <Link to="/app/vista-general" className="text-accent text-sm font-semibold">
        Cerrar
      </Link>
    </div>
  )
}

export function DemoNotifications() {
  return (
    <div className="px-4 py-4 space-y-3">
      <Card>
        <p className="text-sm font-medium">Pago próximo</p>
        <p className="text-xs text-ink-500 mt-1">Netflix en 3 días</p>
      </Card>
      <Link to="/app/vista-general" className="text-accent text-sm font-semibold">
        Listo
      </Link>
    </div>
  )
}

export function DemoOffline() {
  return (
    <div className="px-4 py-4">
      <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-sm text-amber-900 mb-4">Sin conexión · Los cambios se guardan en cola</div>
      <Link to="/app/vista-general" className="text-accent text-sm font-semibold">
        Entendido
      </Link>
    </div>
  )
}

export function DemoSync() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm text-ink-600">Revisar 2 movimientos antes de sincronizar.</p>
      <Card className="text-sm">Gasto · S/ 25 · Supermercado</Card>
      <Link to="/app/vista-general" className="block w-full py-3 rounded-xl bg-accent text-white text-center font-semibold">
        Sincronizar
      </Link>
    </div>
  )
}

export function DemoAnnouncement() {
  return (
    <div className="px-4 py-4">
      <div className="rounded-xl bg-indigo-600 text-white p-4 mb-4">
        <p className="text-xs font-bold uppercase opacity-90">Anuncio</p>
        <p className="text-sm mt-1">Mensaje del sistema (placeholder).</p>
      </div>
      <Link to="/app/vista-general" className="text-accent text-sm font-semibold">
        Cerrar
      </Link>
    </div>
  )
}

export function DemoTutorial() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm text-ink-600">Overlay de tutorial: paso 1 de 4.</p>
      <Link to="/app/vista-general" className="text-accent text-sm font-semibold">
        Saltar
      </Link>
    </div>
  )
}

export function DemoBackup() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm text-ink-600">Exportar o respaldar datos (mock).</p>
      <button type="button" className="w-full py-3 rounded-xl bg-ink-100 font-semibold text-sm">
        Descargar copia
      </button>
    </div>
  )
}

export function DemoTheme() {
  return (
    <div className="px-4 py-4 space-y-4">
      <Card className="flex justify-between items-center">
        <span className="text-sm">Tema oscuro</span>
        <div className="w-12 h-7 rounded-full bg-ink-200 relative">
          <div className="absolute right-1 top-1 w-5 h-5 rounded-full bg-white shadow" />
        </div>
      </Card>
      <Card className="flex justify-between items-center">
        <span className="text-sm">Ocultar montos</span>
        <div className="w-12 h-7 rounded-full bg-accent relative">
          <div className="absolute right-1 top-1 w-5 h-5 rounded-full bg-white shadow" />
        </div>
      </Card>
    </div>
  )
}

export function DemoInstall() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm text-ink-600">Añadir a la pantalla de inicio para uso como app.</p>
      <button type="button" className="w-full py-3 rounded-xl bg-accent text-white font-semibold">
        Instalar
      </button>
    </div>
  )
}

export function DemoTransaction() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm font-semibold">Nueva transacción</p>
      <div className="h-12 rounded-xl border border-ink-200 px-3 flex items-center text-ink-400">Monto</div>
      <div className="h-12 rounded-xl border border-ink-200 px-3 flex items-center text-ink-400">Categoría</div>
      <Link to="/app/vista-general" className="block w-full py-3 rounded-xl bg-accent text-white text-center font-semibold">
        Guardar (mock)
      </Link>
    </div>
  )
}

export function DemoTransfer() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm font-semibold">Transferir entre cuentas</p>
      <Card className="text-sm text-ink-600">Origen → Destino · mismo titular</Card>
      <Link to="/app/vista-general" className="text-accent text-sm font-semibold">
        Cancelar
      </Link>
    </div>
  )
}

export function DemoPremium() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-lg font-bold">Desbloquea Premium</p>
      <Card>Lista de beneficios (mock).</Card>
      <Link to="/app/vista-general" className="block w-full py-3 rounded-xl bg-accent text-white text-center font-semibold">
        Cerrar
      </Link>
    </div>
  )
}

export function DemoReferrals() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm text-ink-600">Invita amigos · código de referido (mock).</p>
      <Card className="font-mono text-center text-lg">CTRL-2026</Card>
    </div>
  )
}

export function DemoChat() {
  return (
    <div className="px-4 py-4 flex flex-col min-h-[50dvh]">
      <Card className="flex-1 text-sm text-ink-600 mb-4">Asistente: ¿En qué te ayudo con tus finanzas?</Card>
      <div className="h-11 rounded-xl border border-ink-200 px-3 flex items-center text-ink-400 text-sm">Escribe un mensaje…</div>
    </div>
  )
}

export function DemoSubscriptionAlert() {
  return (
    <div className="px-4 py-4">
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 mb-4">
        <p className="text-sm font-bold text-amber-900">Tu prueba vence pronto</p>
        <p className="text-xs text-amber-800 mt-1">Activa un plan para no perder Premium.</p>
      </div>
      <Link to="/premium" className="text-accent font-semibold text-sm">
        Ver planes
      </Link>
    </div>
  )
}

export function AdminScreen() {
  return (
    <div className="px-4 py-4 space-y-3">
      <p className="text-xs text-ink-500">Vista condensada para móvil.</p>
      <Card>
        <p className="text-sm font-semibold">Usuarios activos (24h)</p>
        <p className="text-2xl font-bold text-ink-900 mt-1">1.284</p>
      </Card>
      <Card className="text-sm text-ink-600">Radar, funnel, membresías, salud, difusión, categorías, legal, bitácora, mantenimiento — navegar desde menú Más en app real.</Card>
    </div>
  )
}

export function AdminConsentsScreen() {
  return (
    <div className="px-4 py-4 space-y-4">
      <p className="text-sm text-ink-600">Gestión de consentimientos legales (mock).</p>
      <Card className="text-sm">Listado de versiones aceptadas</Card>
    </div>
  )
}
