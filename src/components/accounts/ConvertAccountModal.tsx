import { useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { PrivacyMask } from '../ui/PrivacyMask'
import { useCurrency } from '../../context/CurrencyContext'
import type { Account, CurrencyCode } from '../../types'
import { AlertTriangle, UserCheck, Landmark } from 'lucide-react'

interface ConvertAccountModalProps {
    isOpen: boolean
    onClose: () => void
    account: Account | null
    onConfirm: (accountId: string) => Promise<void>
}

export function ConvertAccountModal({ isOpen, onClose, account, onConfirm }: ConvertAccountModalProps) {
    const { formatExplicit } = useCurrency()
    const [isSubmitting, setIsSubmitting] = useState(false)

    if (!account) return null

    const handleConfirm = async () => {
        setIsSubmitting(true)
        try {
            await onConfirm(account.id)
            onClose()
        } catch (error) {
            console.error('Error al convertir cuenta:', error)
        } finally {
            setIsSubmitting(false)
        }
    }

    const accountTypeLabel = account.type === 'credit'
        ? 'Tarjeta de Crédito'
        : account.type === 'savings'
            ? 'Cuenta de Ahorros'
            : account.type === 'cash'
                ? 'Efectivo'
                : 'Cuenta de Débito'

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Convertir a Cuenta Personal"
        >
            <div className="space-y-6 pt-1">
                {/* Info Card de la Cuenta */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                                <Landmark size={20} />
                            </div>
                            <div>
                                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                                    {account.name}
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {accountTypeLabel} • {account.currency || 'PEN'}
                                </p>
                            </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                            En Pausa
                        </span>
                    </div>

                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Saldo Actual:
                        </span>
                        <span className="text-base font-black text-slate-900 dark:text-white">
                            <PrivacyMask>
                                {formatExplicit(account.balance ?? 0, (account.currency || 'PEN') as CurrencyCode)}
                            </PrivacyMask>
                        </span>
                    </div>
                </div>

                {/* Explicación y Advertencia */}
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={20} />
                        <div className="space-y-1.5">
                            <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                                ¿Qué pasará al convertir esta cuenta?
                            </p>
                            <ul className="text-xs text-amber-800 dark:text-amber-300/90 space-y-2 leading-relaxed">
                                <li className="flex items-start gap-1.5">
                                    <span className="font-bold">•</span>
                                    <span>La cuenta saldrá de la bóveda de pausa y pasará a estar <strong>activa en tu lista de Cuentas Personales</strong>.</span>
                                </li>
                                <li className="flex items-start gap-1.5">
                                    <span className="font-bold">•</span>
                                    <span>Todos los movimientos y gastos registrados en esta cuenta pasarán a ser <strong>100% de tu historial personal</strong>.</span>
                                </li>
                                <li className="flex items-start gap-1.5">
                                    <span className="font-bold">•</span>
                                    <span>Esta acción es <strong>irreversible</strong>: desvincula la cuenta de la pareja anterior de forma definitiva.</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Botones de acción */}
                <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                        Cancelar y mantener en pausa
                    </Button>
                    <Button
                        type="button"
                        onClick={handleConfirm}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-500/20"
                    >
                        {isSubmitting ? (
                            'Convirtiendo...'
                        ) : (
                            <>
                                <UserCheck size={18} className="mr-2" />
                                Sí, convertir a Personal
                            </>
                        )}
                    </Button>
                </div>
            </div>
        </Modal>
    )
}
