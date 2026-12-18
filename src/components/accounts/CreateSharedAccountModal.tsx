// =====================================================
// CREATE SHARED ACCOUNT MODAL
// Modal para crear una cuenta bancaria compartida
// =====================================================

import { useState, useEffect } from 'react'
import { X, Users, DollarSign, Building2, Loader2, Info } from 'lucide-react'
import { sharedAccountsService } from '../../services/sharedAccountsService'
import type { CreateSharedAccountInput } from '../../types/jointAccount'
import toast from 'react-hot-toast'

interface CreateSharedAccountModalProps {
    isOpen: boolean
    onClose: () => void
    onSuccess: () => void
}

export default function CreateSharedAccountModal({ isOpen, onClose, onSuccess }: CreateSharedAccountModalProps) {
    const [loading, setLoading] = useState(false)
    const [loadingJointUsers, setLoadingJointUsers] = useState(true)
    const [jointUsers, setJointUsers] = useState<Array<{ id: string, email: string, full_name: string | null }>>([])

    const [formData, setFormData] = useState<CreateSharedAccountInput>({
        account_name: '',
        account_type: 'savings', // Valores en inglés para DB
        bank_name: '',
        initial_balance: 0,
        currency: 'PEN',
        co_owner_user_id: ''
    })

    // Cargar usuarios mancomunados disponibles
    useEffect(() => {
        if (isOpen) {
            loadJointUsers()
        }
    }, [isOpen])

    const loadJointUsers = async () => {
        setLoadingJointUsers(true)
        const result = await sharedAccountsService.getAvailableJointUsers()
        if (result.success && result.data) {
            setJointUsers(result.data)
        } else {
            toast.error('Error al cargar usuarios mancomunados')
        }
        setLoadingJointUsers(false)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        // Validaciones
        if (!formData.account_name.trim()) {
            toast.error('Ingresa un nombre para la cuenta')
            return
        }

        if (!formData.co_owner_user_id) {
            toast.error('Selecciona con quién compartir la cuenta')
            return
        }

        if (formData.initial_balance < 0) {
            toast.error('El saldo inicial no puede ser negativo')
            return
        }

        setLoading(true)

        try {
            const result = await sharedAccountsService.createSharedAccount(formData)

            if (result.success) {
                toast.success('¡Cuenta mancomunada creada exitosamente!')
                onSuccess()
                handleClose()
            } else {
                toast.error(result.error || 'Error al crear la cuenta')
            }
        } catch (error) {
            console.error('Error creating shared account:', error)
            toast.error('Error inesperado al crear la cuenta')
        } finally {
            setLoading(false)
        }
    }

    const handleClose = () => {
        setFormData({
            account_name: '',
            account_type: 'savings',
            bank_name: '',
            initial_balance: 0,
            currency: 'PEN',
            co_owner_user_id: ''
        })
        onClose()
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="sticky top-0 bg-gradient-to-r from-blue-500 to-purple-600 text-white p-6 rounded-t-2xl">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="flex items-center gap-3">
                                <Users className="w-8 h-8" />
                                <h2 className="text-2xl font-bold">Nueva Cuenta Mancomunada</h2>
                            </div>
                            <p className="text-blue-100 mt-2">
                                Crea una cuenta bancaria mancomunada con saldo compartido
                            </p>
                        </div>
                        <button
                            onClick={handleClose}
                            className="text-white/80 hover:text-white transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    {/* Co-owner Selection */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            <Users className="w-4 h-4 inline mr-2" />
                            Compartir con
                        </label>

                        {loadingJointUsers ? (
                            <div className="flex items-center justify-center py-8">
                                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                            </div>
                        ) : jointUsers.length === 0 ? (
                            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                                <p className="text-sm text-amber-800 dark:text-amber-200">
                                    No tienes usuarios mancomunados disponibles. Primero debes invitar a alguien a tu cuenta mancomunada.
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-3">
                                {jointUsers.map((user) => (
                                    <label
                                        key={user.id}
                                        className={`flex items-center gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all ${formData.co_owner_user_id === user.id
                                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                                            }`}
                                    >
                                        <input
                                            type="radio"
                                            name="co_owner"
                                            value={user.id}
                                            checked={formData.co_owner_user_id === user.id}
                                            onChange={(e) => setFormData({ ...formData, co_owner_user_id: e.target.value })}
                                            className="w-4 h-4 text-blue-600"
                                        />
                                        <div className="flex-1">
                                            <p className="font-medium text-gray-900 dark:text-white">
                                                {user.full_name || 'Sin nombre'}
                                            </p>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                                {user.email}
                                            </p>
                                        </div>
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Account Name */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Nombre de la Cuenta *
                        </label>
                        <input
                            type="text"
                            value={formData.account_name}
                            onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                            placeholder="Ej: Gastos del Hogar"
                            className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                            required
                        />
                    </div>

                    {/* Bank and Account Type */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                <Building2 className="w-4 h-4 inline mr-2" />
                                Banco (Opcional)
                            </label>
                            <input
                                type="text"
                                value={formData.bank_name}
                                onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                                placeholder="Ej: BCP, BBVA"
                                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Tipo de Cuenta
                            </label>
                            <select
                                value={formData.account_type}
                                onChange={(e) => setFormData({ ...formData, account_type: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                            >
                                <option value="savings">Ahorros</option>
                                <option value="debit">Corriente</option>
                                <option value="cash">Efectivo</option>
                                <option value="credit">Tarjeta de Crédito</option>
                            </select>
                        </div>
                    </div>

                    {/* Initial Balance and Currency */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                    <DollarSign className="w-4 h-4 inline mr-1" />
                                    Saldo Inicial
                                </label>
                                <div className="group relative cursor-pointer inline-flex items-center text-xs text-amber-600 dark:text-amber-400 font-normal">
                                    <Info size={13} className="mr-1" />
                                    <div className="absolute right-0 bottom-full mb-2 hidden group-hover:flex w-64 p-2.5 bg-slate-900 text-white text-[11px] rounded-xl shadow-xl z-50 border border-slate-700 leading-tight">
                                        Punto de partida contable. No genera un movimiento ni afecta ingresos/gastos mensuales.
                                    </div>
                                </div>
                            </div>
                            <input
                                type="number"
                                step="0.01"
                                value={formData.initial_balance}
                                onChange={(e) => setFormData({ ...formData, initial_balance: parseFloat(e.target.value) || 0 })}
                                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                            />
                            <p className="text-[10px] text-gray-400 mt-1">💡 Punto de partida (no genera movimiento).</p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Moneda
                            </label>
                            <select
                                value={formData.currency}
                                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                            >
                                <option value="PEN">Soles (S/)</option>
                                <option value="USD">Dólares ($)</option>
                            </select>
                        </div>
                    </div>

                    {/* Info Box */}
                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                        <p className="text-sm text-blue-800 dark:text-blue-200">
                            💡 <strong>Cuenta Mancomunada:</strong> Ambos propietarios pueden ver y registrar transacciones.
                            El saldo es compartido y se actualiza automáticamente. Se registrará quién creó cada transacción para auditoría.
                        </p>
                    </div>

                    {/* Buttons */}
                    <div className="flex gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="flex-1 px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                            disabled={loading}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={loading || jointUsers.length === 0}
                            className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Creando...
                                </>
                            ) : (
                                <>
                                    <Users className="w-5 h-5" />
                                    Crear Cuenta Mancomunada
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
