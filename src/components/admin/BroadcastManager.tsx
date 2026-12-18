import { useState, useEffect } from 'react'
import { adminService, type Announcement } from '../../services/admin'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Megaphone, Trash2, Power, Plus, Bell } from 'lucide-react'
import { toast } from 'react-hot-toast'

export function BroadcastManager() {
    const [announcements, setAnnouncements] = useState<Announcement[]>([])
    const [loading, setLoading] = useState(true)
    const [newMessage, setNewMessage] = useState('')
    const [newType, setNewType] = useState<'info' | 'warning' | 'success'>('info')
    const [submitting, setSubmitting] = useState(false)

    useEffect(() => {
        loadAnnouncements()
    }, [])

    const loadAnnouncements = async () => {
        setLoading(true)
        const data = await adminService.getAnnouncements()
        setAnnouncements(data)
        setLoading(false)
    }

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newMessage.trim()) return

        setSubmitting(true)
        try {
            await adminService.createAnnouncement(newMessage, newType)
            toast.success('Anuncio creado')
            setNewMessage('')
            loadAnnouncements()
        } catch (error) {
            toast.error('Error al crear anuncio')
        } finally {
            setSubmitting(false)
        }
    }

    const handleToggle = async (id: string, currentStatus: boolean) => {
        try {
            await adminService.toggleAnnouncement(id, !currentStatus)
            setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, active: !currentStatus } : a))
            toast.success(currentStatus ? 'Anuncio desactivado' : 'Anuncio activado')
        } catch (error) {
            toast.error('Error al actualizar')
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('¿Eliminar este anuncio?')) return
        try {
            await adminService.deleteAnnouncement(id)
            setAnnouncements(prev => prev.filter(a => a.id !== id))
            toast.success('Eliminado')
        } catch (error) {
            toast.error('Error al eliminar')
        }
    }

    return (
        <div className="space-y-6">
            <div className="bg-white/50 dark:bg-slate-900/50 p-6 rounded-2xl border border-gray-100 dark:border-slate-800 backdrop-blur-sm">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <Megaphone className="text-primary-600" />
                    Crear Nuevo Anuncio
                </h3>
                <form onSubmit={handleCreate} className="flex gap-4 items-end">
                    <div className="flex-1 space-y-2">
                        <label className="text-xs font-semibold text-gray-500 uppercase">Mensaje</label>
                        <Input
                            value={newMessage}
                            onChange={e => setNewMessage(e.target.value)}
                            placeholder="Ej: Mantenimiento programado..."
                            className="bg-white dark:bg-slate-800"
                        />
                    </div>
                    <div className="w-32 space-y-2">
                        <label className="text-xs font-semibold text-gray-500 uppercase">Tipo</label>
                        <select
                            value={newType}
                            onChange={(e) => setNewType(e.target.value as any)}
                            className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                        >
                            <option value="info">Info ℹ️</option>
                            <option value="warning">Alerta ⚠️</option>
                            <option value="success">Éxito ✅</option>
                        </select>
                    </div>
                    <Button type="submit" disabled={submitting || !newMessage} className="h-10 mb-0.5" variant="primary">
                        <Plus size={18} className="mr-2" /> Publicar
                    </Button>
                </form>
            </div>

            <div className="space-y-3">
                <h4 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Historial de Anuncios</h4>
                {loading ? (
                    <div className="text-center py-8 text-gray-400">Cargando...</div>
                ) : announcements.length === 0 ? (
                    <div className="text-center py-8 bg-gray-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-gray-200 dark:border-slate-700 text-gray-400">
                        No hay anuncios registrados
                    </div>
                ) : (
                    announcements.map(ann => (
                        <div key={ann.id} className={`flex items-center justify-between p-4 rounded-xl border transition-all ${ann.active ? 'bg-white dark:bg-slate-900 border-primary-200 dark:border-primary-900 shadow-sm' : 'bg-gray-50 dark:bg-slate-950/50 border-gray-100 dark:border-slate-800 opacity-75'}`}>
                            <div className="flex items-center gap-4">
                                <div className={`h-10 w-10 rounded-full flex items-center justify-center ${ann.type === 'warning' ? 'bg-yellow-100 text-yellow-600' :
                                        ann.type === 'success' ? 'bg-emerald-100 text-emerald-600' :
                                            'bg-blue-100 text-blue-600'
                                    }`}>
                                    <Bell size={20} />
                                </div>
                                <div>
                                    <p className="font-medium text-gray-900 dark:text-white">{ann.message}</p>
                                    <p className="text-xs text-gray-500">
                                        {new Date(ann.created_at).toLocaleDateString()} •
                                        {ann.active ? <span className="text-emerald-500 ml-1 font-bold">ACTIVO</span> : <span className="text-gray-400 ml-1">Inactivo</span>}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleToggle(ann.id, ann.active)}
                                    title={ann.active ? "Desactivar" : "Activar"}
                                    className={ann.active ? "text-emerald-600 border-emerald-200" : "text-gray-400"}
                                >
                                    <Power size={18} />
                                </Button>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDelete(ann.id)}
                                    className="text-red-400 hover:text-red-600 hover:bg-red-50"
                                >
                                    <Trash2 size={18} />
                                </Button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    )
}
