import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Plus, Edit2, Trash2, Check } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { transactionService } from '../../services/transactions'
import { useAuth } from '../../context/AuthContext'
import type { Category } from '../../types'
import toast from 'react-hot-toast'
import { isDefaultCategoryName, DEFAULT_CATEGORY_NAME_ERROR, deduplicateAndStandardizeCategories } from '../../constants/defaultCategories'
import { getCategoryEmoji } from '../../utils/categoryIcon'

const ICON_OPTIONS = [
    '🍔', '🍕', '☕', '🛒', '🛍️', '💊', '🚗', '🚕', '✈️', '🏠', '💡', '📱',
    '🎮', '🎬', '🏋️', '📚', '🎁', '🐾', '💰', '💸', '💳', '🔧', '👶', '❤️',
    '🎓', '🏥', '🚌', '🍽️', '👗', '💇', '💻', '🔌', '📡', '🧼', '🧹', '🚬',
]

interface CategoryManageModalProps {
    isOpen: boolean
    onClose: () => void
    type: 'income' | 'expense'
    onChanged?: () => void
}

function deduplicateByType(categories: Category[], type: 'income' | 'expense', currentUserId: string): Category[] {
    return deduplicateAndStandardizeCategories(categories, currentUserId).filter(c => c.type === type)
}

export function CategoryManageModal({ isOpen, onClose, type, onChanged }: CategoryManageModalProps) {
    const { user } = useAuth()
    const [categories, setCategories] = useState<Category[]>([])
    const [loading, setLoading] = useState(false)
    const [newName, setNewName] = useState('')
    const [newIcon, setNewIcon] = useState('🔖')
    const [editingId, setEditingId] = useState<string | null>(null)
    const [editName, setEditName] = useState('')
    const [editIcon, setEditIcon] = useState('')

    const loadCategories = async () => {
        if (!user?.id) return
        try {
            const data = await transactionService.getCategories(user.id)
            setCategories(data)
        } catch {
            toast.error('Error al cargar categorías')
        }
    }

    useEffect(() => {
        if (isOpen && user?.id) loadCategories()
    }, [isOpen, user?.id])

    const list = deduplicateByType(categories, type, user?.id ?? '')

    const handleCreate = async () => {
        if (!user?.id || !newName.trim()) return
        if (isDefaultCategoryName(newName)) {
            toast.error(DEFAULT_CATEGORY_NAME_ERROR)
            return
        }
        setLoading(true)
        try {
            await transactionService.createCategory({
                name: newName.trim(),
                type,
                icon: newIcon,
                user_id: user.id,
            })
            toast.success('Categoría creada')
            setNewName('')
            setNewIcon('🔖')
            await loadCategories()
            onChanged?.()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear')
        } finally {
            setLoading(false)
        }
    }

    const startEdit = (cat: Category) => {
        setEditingId(cat.id)
        setEditName(cat.name)
        setEditIcon(cat.icon)
    }

    const cancelEdit = () => {
        setEditingId(null)
    }

    const handleUpdate = async () => {
        if (!editingId || !editName.trim()) return
        if (isDefaultCategoryName(editName)) {
            toast.error(DEFAULT_CATEGORY_NAME_ERROR)
            return
        }
        setLoading(true)
        try {
            await transactionService.updateCategory(editingId, { name: editName.trim(), icon: editIcon })
            toast.success('Categoría actualizada')
            setEditingId(null)
            await loadCategories()
            onChanged?.()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al actualizar')
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async (id: string, name: string) => {
        if (!confirm(`¿Eliminar la categoría "${name}"? Las transacciones que la usen quedarán sin categoría.`)) return
        setLoading(true)
        try {
            await transactionService.deleteCategory(id)
            toast.success('Categoría eliminada')
            if (editingId === id) setEditingId(null)
            await loadCategories()
            onChanged?.()
        } catch {
            toast.error('Error al eliminar')
        } finally {
            setLoading(false)
        }
    }

    const canManage = (cat: Category) => user?.id && cat.user_id === user.id

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-slate-900 w-full max-w-md max-h-[90vh] overflow-hidden rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 flex flex-col"
            >
                <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                        Gestionar categorías de {type === 'income' ? 'ingreso' : 'gasto'}
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* Nueva categoría */}
                    <div className="bg-gray-50 dark:bg-slate-800/50 p-4 rounded-xl space-y-3">
                        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Nueva categoría</h4>
                        <div className="flex gap-2 items-start">
                            <Input
                                placeholder="Nombre"
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                className="flex-1"
                            />
                            <div className="flex gap-1 flex-wrap">
                                {ICON_OPTIONS.slice(0, 8).map(icon => (
                                    <button
                                        key={icon}
                                        type="button"
                                        onClick={() => setNewIcon(icon)}
                                        className={`p-1.5 rounded-lg text-lg ${newIcon === icon ? 'bg-blue-100 dark:bg-blue-900/50 ring-2 ring-blue-500' : 'bg-white dark:bg-slate-700 hover:bg-gray-100 dark:hover:bg-slate-600'}`}
                                    >
                                        {icon}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {newName.trim() && isDefaultCategoryName(newName) && (
                            <p className="text-xs text-amber-600 dark:text-amber-400">{DEFAULT_CATEGORY_NAME_ERROR}</p>
                        )}
                        <Button
                            onClick={handleCreate}
                            disabled={!newName.trim() || isDefaultCategoryName(newName) || loading}
                            size="sm"
                        >
                            <Plus size={14} className="mr-1" /> Crear
                        </Button>
                    </div>

                    {/* Lista */}
                    <div>
                        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Categorías existentes</h4>
                        <ul className="space-y-1">
                            <AnimatePresence mode="popLayout">
                                {list.map(cat => (
                                    <motion.li
                                        key={cat.id}
                                        layout
                                        className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700"
                                    >
                                        {editingId === cat.id ? (
                                            <>
                                                <input
                                                    type="text"
                                                    value={editName}
                                                    onChange={(e) => setEditName(e.target.value)}
                                                    className="flex-1 h-9 px-2 rounded-lg border border-gray-200 dark:border-slate-600 bg-gray-50 dark:bg-slate-900 text-sm"
                                                />
                                                <div className="flex gap-0.5">
                                                    {ICON_OPTIONS.slice(0, 6).map(icon => (
                                                        <button
                                                            key={icon}
                                                            type="button"
                                                            onClick={() => setEditIcon(icon)}
                                                            className={`p-1 rounded text-base ${editIcon === icon ? 'bg-blue-100 dark:bg-blue-900/50' : 'hover:bg-gray-100 dark:hover:bg-slate-700'}`}
                                                        >
                                                            {icon}
                                                        </button>
                                                    ))}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={handleUpdate}
                                                    disabled={!editName.trim() || isDefaultCategoryName(editName) || loading}
                                                    className="p-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg"
                                                >
                                                    <Check size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={cancelEdit}
                                                    className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <span className="text-xl">{getCategoryEmoji(cat.icon)}</span>
                                                <span className="flex-1 text-sm font-medium text-slate-800 dark:text-white truncate">
                                                    {cat.name}
                                                </span>
                                                {canManage(cat) && (
                                                    <div className="flex gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => startEdit(cat)}
                                                            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg"
                                                            title="Editar"
                                                        >
                                                            <Edit2 size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(cat.id, cat.name)}
                                                            disabled={loading}
                                                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                                                            title="Eliminar"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </motion.li>
                                ))}
                            </AnimatePresence>
                        </ul>
                    </div>
                </div>

                <div className="p-4 border-t border-gray-100 dark:border-slate-800">
                    <Button type="button" variant="outline" onClick={onClose} className="w-full">
                        Cerrar
                    </Button>
                </div>
            </motion.div>
        </div>
    )
}
