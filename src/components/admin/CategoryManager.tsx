import { useState, useEffect } from 'react'
import { adminService } from '../../services/admin'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Tag, Edit2, Check, X, Plus } from 'lucide-react'
import { toast } from 'react-hot-toast'
import type { Category } from '../../types'

export function CategoryManager() {
    const [categories, setCategories] = useState<Category[]>([])
    const [loading, setLoading] = useState(true)
    const [editingId, setEditingId] = useState<string | null>(null)

    // Edit form state
    const [editName, setEditName] = useState('')
    const [editIcon, setEditIcon] = useState('')
    const [editColor, setEditColor] = useState('')

    // New form state
    const [isCreating, setIsCreating] = useState(false)
    const [newName, setNewName] = useState('')
    const [newIcon, setNewIcon] = useState('🏷️')
    const [newColor, setNewColor] = useState('#6366f1')
    const [newType, setNewType] = useState<'expense' | 'income'>('expense')

    useEffect(() => {
        loadCategories()
    }, [])

    const loadCategories = async () => {
        setLoading(true)
        const data = await adminService.getGlobalCategories()
        setCategories(data)
        setLoading(false)
    }

    const startEdit = (cat: Category) => {
        setEditingId(cat.id)
        setEditName(cat.name)
        setEditIcon(cat.icon)
        setEditColor(cat.color)
    }

    const cancelEdit = () => {
        setEditingId(null)
    }

    const saveEdit = async (id: string) => {
        try {
            await adminService.updateCategory(id, {
                name: editName,
                icon: editIcon,
                color: editColor
            })
            toast.success('Categoría actualizada')
            setCategories(prev => prev.map(c => c.id === id ? { ...c, name: editName, icon: editIcon, color: editColor } : c))
            setEditingId(null)
        } catch (error) {
            toast.error('Error al guardar')
        }
    }

    const handleCreate = async () => {
        if (!newName.trim()) return
        try {
            const newCat = await adminService.createGlobalCategory({
                name: newName,
                icon: newIcon,
                color: newColor,
                type: newType
            })
            // Refresh full list as we need the ID
            // Optimistic update? No, we need ID.
            // Just reload or append if returned data is correct type (it is usually incomplete from Supabase insert select sometimes if types mismatch, but here it matches)
            if (newCat) {
                // We need to cast or ensure it matches Category type (user_id null)
                // Let's just reload to be safe
                loadCategories()
            }
            toast.success('Categoría creada')
            setIsCreating(false)
            setNewName('')
            setNewIcon('🏷️')
        } catch (error) {
            toast.error('Error al crear')
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white/50 dark:bg-slate-900/50 p-4 rounded-2xl border border-gray-100 dark:border-slate-800">
                <div>
                    <h3 className="text-lg font-bold flex items-center gap-2">
                        <Tag className="text-primary-600" />
                        Categorías Globales
                    </h3>
                    <p className="text-xs text-gray-500">Estas categorías aparecen por defecto para todos los usuarios.</p>
                </div>
                <Button onClick={() => setIsCreating(!isCreating)} variant={isCreating ? "ghost" : "primary"} size="sm">
                    {isCreating ? "Cancelar" : <><Plus size={16} className="mr-2" /> Nueva</>}
                </Button>
            </div>

            {isCreating && (
                <div className="p-4 bg-primary-50 dark:bg-primary-900/10 border border-primary-100 dark:border-primary-800 rounded-xl animate-in fade-in slide-in-from-top-2">
                    <h4 className="font-bold text-sm mb-3">Nueva Categoría</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
                        <div className="col-span-2 md:col-span-1">
                            <label className="text-xs font-semibold text-gray-500">Nombre</label>
                            <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ej: Streaming" />
                        </div>
                        <div>
                            <label className="text-xs font-semibold text-gray-500">Tipo</label>
                            <select
                                value={newType}
                                onChange={(e) => setNewType(e.target.value as any)}
                                className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                            >
                                <option value="expense">Gasto</option>
                                <option value="income">Ingreso</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-semibold text-gray-500">Icono (Emoji)</label>
                            <Input value={newIcon} onChange={e => setNewIcon(e.target.value)} className="text-center" />
                        </div>
                        <div>
                            <label className="text-xs font-semibold text-gray-500">Color</label>
                            <div className="flex items-center gap-2 h-10 w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2">
                                <input type="color" value={newColor} onChange={e => setNewColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent p-0" />
                                <span className="text-xs text-gray-500">{newColor}</span>
                            </div>
                        </div>
                        <Button onClick={handleCreate} disabled={!newName}>Guardar</Button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-2 scrollbar-thin">
                {loading ? (
                    <div className="col-span-2 text-center py-8 text-gray-400">Cargando categorías...</div>
                ) : categories.map(cat => (
                    <div key={cat.id} className="group flex items-center gap-3 p-3 bg-white dark:bg-slate-900 rounded-xl border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-all">
                        {editingId === cat.id ? (
                            <>
                                <div className="w-10">
                                    <Input value={editIcon} onChange={e => setEditIcon(e.target.value)} className="text-center h-9 px-0" />
                                </div>
                                <div className="flex-1">
                                    <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-9" autoFocus />
                                </div>
                                <div>
                                    <input type="color" value={editColor} onChange={e => setEditColor(e.target.value)} className="w-8 h-8 rounded" />
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => saveEdit(cat.id)} className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg hover:bg-emerald-200"><Check size={16} /></button>
                                    <button onClick={cancelEdit} className="p-1.5 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"><X size={16} /></button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="h-10 w-10 rounded-lg flex items-center justify-center text-xl bg-gray-50 dark:bg-slate-800" style={{ color: cat.color }}>
                                    {cat.icon}
                                </div>
                                <div className="flex-1">
                                    <p className="font-medium text-sm text-gray-900 dark:text-white">{cat.name}</p>
                                    <p className="text-xs text-gray-400 capitalize">{cat.type === 'expense' ? 'Gasto' : 'Ingreso'}</p>
                                </div>
                                <button onClick={() => startEdit(cat)} className="opacity-0 group-hover:opacity-100 p-2 text-gray-400 hover:text-primary-600 transition-all">
                                    <Edit2 size={16} />
                                </button>
                            </>
                        )}
                    </div>
                ))}
            </div>
        </div>
    )
}
