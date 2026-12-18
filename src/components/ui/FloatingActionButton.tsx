// =====================================================
// CONTROLAT - Floating Action Button (FAB)
// Quick access to add transactions from any page
// =====================================================

import { useState } from 'react'
import { Plus, X, Receipt, CreditCard, Target, ShoppingBag, Bot } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { haptics } from '../../utils/haptics'
import { useProfile } from '../../context/ProfileContext'

interface FABAction {
    icon: typeof Plus
    label: string
    color: string
    onClick: () => void
}

export function FloatingActionButton() {
    const [isOpen, setIsOpen] = useState(false)
    const navigate = useNavigate()

    const toggleMenu = () => {
        haptics.tap()
        setIsOpen(!isOpen)
    }

    const { isPremium } = useProfile()

    const actions: FABAction[] = [
        {
            icon: Receipt,
            label: 'Nueva Transacción',
            color: 'bg-emerald-500 hover:bg-emerald-600',
            onClick: () => {
                haptics.impact()
                window.dispatchEvent(new CustomEvent('open-transaction-modal'))
                setIsOpen(false)
            }
        },
        {
            icon: CreditCard,
            label: 'Nueva Deuda',
            color: 'bg-blue-500 hover:bg-blue-600',
            onClick: () => {
                haptics.impact()
                navigate('/debts?action=new')
                setIsOpen(false)
            }
        },
        ...(isPremium ? [
            {
                icon: Target,
                label: 'Nueva Meta',
                color: 'bg-purple-500 hover:bg-purple-600',
                onClick: () => {
                    haptics.impact()
                    navigate('/goals?action=new')
                    setIsOpen(false)
                }
            },
            {
                icon: ShoppingBag,
                label: 'Lista de Compras',
                color: 'bg-amber-500 hover:bg-amber-600',
                onClick: () => {
                    haptics.impact()
                    navigate('/shopping')
                    setIsOpen(false)
                }
            },
            {
                icon: Bot,
                label: 'Asistente IA',
                color: 'bg-indigo-500 hover:bg-indigo-600',
                onClick: () => {
                    haptics.impact()
                    window.dispatchEvent(new CustomEvent('open-chat-assistant'))
                    setIsOpen(false)
                }
            }
        ] : []),
    ]

    return (
        <>
            {/* Backdrop */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/30 z-40 backdrop-blur-sm transition-opacity"
                    onClick={() => setIsOpen(false)}
                />
            )}

            {/* FAB Container */}
            <div className="fixed bottom-20 right-4 z-50 flex flex-col-reverse items-end gap-3">

                {/* Action Buttons */}
                {isOpen && actions.map((action, index) => (
                    <div
                        key={action.label}
                        className="flex items-center gap-3 animate-fade-in-up"
                        style={{ animationDelay: `${index * 50}ms` }}
                    >
                        {/* Label */}
                        <span className="px-3 py-1.5 bg-slate-900 text-white text-sm font-medium rounded-lg shadow-lg whitespace-nowrap">
                            {action.label}
                        </span>

                        {/* Button */}
                        <button
                            onClick={action.onClick}
                            className={`
                                w-12 h-12 ${action.color} text-white rounded-full shadow-lg
                                flex items-center justify-center
                                transition-all hover:scale-110 active:scale-95
                            `}
                        >
                            <action.icon size={22} />
                        </button>
                    </div>
                ))}

                {/* Main FAB Button */}
                <button
                    onClick={toggleMenu}
                    className={`
                        w-14 h-14 rounded-full shadow-xl
                        flex items-center justify-center
                        transition-all duration-300 ease-out
                        ${isOpen
                            ? 'bg-slate-800 rotate-45'
                            : 'bg-emerald-600 hover:bg-emerald-700 hover:scale-105'
                        }
                        active:scale-95
                    `}
                >
                    {isOpen ? (
                        <X size={24} className="text-white" />
                    ) : (
                        <Plus size={28} className="text-white" />
                    )}
                </button>
            </div>
        </>
    )
}
