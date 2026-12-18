import { useState, useRef, useEffect } from 'react'
import { Bell, X, AlertCircle, Clock, Calendar, ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useNotifications, type Notification as NotificationType } from '../../hooks/useNotifications'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { getCurrencySymbol } from '../../context/CurrencyContext'
import { useWorld } from '../../context/WorldContext'

export function NotificationCenter() {
    const [isOpen, setIsOpen] = useState(false)
    const { notifications, counts, hasCritical } = useNotifications()
    const { toWorldPath } = useWorld()
    const dropdownRef = useRef<HTMLDivElement>(null)
    const navigate = useNavigate()

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside)
            return () => document.removeEventListener('mousedown', handleClickOutside)
        }
    }, [isOpen])

    const getNotificationIcon = (notification: NotificationType) => {
        switch (notification.type) {
            case 'debt_overdue':
            case 'subscription_overdue':
                return <AlertCircle className="w-5 h-5 text-red-500" />
            case 'debt_urgent':
            case 'subscription_due':
                return <Clock className="w-5 h-5 text-amber-500" />
            case 'custom_reminder':
                return <Calendar className="w-5 h-5 text-violet-500" />
            default:
                return <Bell className="w-5 h-5 text-blue-500" />
        }
    }

    const handleNotificationClick = (notification: NotificationType) => {
        navigate(toWorldPath(notification.link))
        setIsOpen(false)
    }

    return (
        <div className="relative" ref={dropdownRef}>
            {/* Bell Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Notificaciones"
            >
                <Bell className={`w-5 h-5 ${hasCritical ? 'text-red-500' : 'text-gray-600 dark:text-gray-400'}`} />

                {/* Badge */}
                {counts.total > 0 && (
                    <span className={`absolute -top-1 -right-1 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${hasCritical
                        ? 'bg-red-500 text-white animate-pulse'
                        : 'bg-blue-500 text-white'
                        }`}>
                        {counts.total > 9 ? '9+' : counts.total}
                    </span>
                )}
            </button>

            {/* Dropdown */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Mobile Backdrop to ensure outside click works and dims background */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/20 backdrop-blur-[1px] z-40 sm:hidden"
                            onClick={() => setIsOpen(false)}
                        />

                        <motion.div
                            initial={{ opacity: 0, y: -10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -10, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            className="fixed top-20 inset-x-0 mx-auto w-[95vw] max-w-[400px] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:left-auto sm:mx-0 sm:w-96 sm:max-w-none bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 overflow-hidden z-50 origin-top sm:origin-top-right"
                        >
                            {/* Header */}
                            <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
                                <div>
                                    <h3 className="font-bold text-gray-900 dark:text-white">
                                        Notificaciones
                                    </h3>
                                    {counts.total > 0 && (
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                            {counts.critical > 0 && `${counts.critical} crítica${counts.critical > 1 ? 's' : ''}`}
                                            {counts.critical > 0 && counts.high > 0 && ', '}
                                            {counts.high > 0 && `${counts.high} urgente${counts.high > 1 ? 's' : ''}`}
                                        </p>
                                    )}
                                </div>
                                <button
                                    onClick={() => setIsOpen(false)}
                                    className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                                >
                                    <X className="w-4 h-4 text-gray-500" />
                                </button>
                            </div>

                            {/* Notifications List */}
                            <div className="max-h-[60vh] sm:max-h-96 overflow-y-auto">
                                {notifications.length === 0 ? (
                                    <div className="p-8 text-center">
                                        <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-emerald-100 dark:bg-emerald-900/20 flex items-center justify-center">
                                            <Bell className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                                        </div>
                                        <p className="text-sm font-bold text-gray-900 dark:text-white mb-1">
                                            ¡Todo al día!
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            No tienes notificaciones pendientes
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100 dark:divide-slate-800">
                                        {notifications.map((notification) => (
                                            <motion.button
                                                key={notification.id}
                                                initial={{ opacity: 0, x: -20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                onClick={() => handleNotificationClick(notification)}
                                                className={`w-full p-4 text-left hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors border-l-4 ${notification.priority === 'critical'
                                                    ? 'border-red-500'
                                                    : notification.priority === 'high'
                                                        ? 'border-amber-500'
                                                        : 'border-blue-500'
                                                    }`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className="mt-0.5">
                                                        {getNotificationIcon(notification)}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-bold text-sm text-gray-900 dark:text-white mb-0.5">
                                                            {notification.title}
                                                        </p>
                                                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                                                            {notification.message}
                                                        </p>
                                                        {notification.amount && (
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-bold text-gray-900 dark:text-white">
                                                                    {getCurrencySymbol(notification.currency as any)} {notification.amount.toFixed(2)}
                                                                </span>
                                                                {notification.dueDate && (
                                                                    <>
                                                                        <span className="text-xs text-gray-400">•</span>
                                                                        <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                                                            <Calendar className="w-3 h-3" />
                                                                            {format(notification.dueDate, 'dd MMM', { locale: es })}
                                                                        </span>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
                                                </div>
                                            </motion.button>
                                        ))}
                                    </div>
                                )
                                }
                            </div>

                            {/* Footer (if has notifications) */}
                            {notifications.length > 0 && (
                                <div className="p-3 border-t border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50">
                                    <p className="text-[10px] text-center text-gray-500 dark:text-gray-400 uppercase tracking-wider font-bold">
                                        Click en una notificación para ir al panel
                                    </p>
                                </div>
                            )}
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    )
}
