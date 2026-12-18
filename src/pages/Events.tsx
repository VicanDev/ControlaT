import { useState, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Sparkles, Lock } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { EventCard } from '../components/events/EventCard'
import { EventForm } from '../components/events/EventForm'
import { EventDetailsModal } from '../components/events/EventDetailsModal'
import { PremiumModal } from '../components/PremiumModal'
import { eventService } from '../services/events'
import toast from 'react-hot-toast'
import type { Event, CreateEventDTO } from '../types/events'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useAccountProfiles } from '../hooks/useJointAccount'
import { useGamification } from '../features/gamification/context/GamificationContext'
import { InfoBadge } from '../components/ui/InfoBadge'
import { HelpCircle } from 'lucide-react'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '@/context/WorldContext'
import { UserCircle, ShieldCheck, Users } from 'lucide-react'

type EventsVariant = 'default' | 'next'

export default function Events({ variant = 'default' }: { variant?: EventsVariant }) {
    const isNext = variant === 'next'
    const queryClient = useQueryClient()
    const { isPremium } = useProfile()
    const { checkMission } = useGamification()
    const { user: authUser } = useAuth()
    const [events, setEvents] = useState<Event[]>([])
    const [loading, setLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingEvent, setEditingEvent] = useState<Event | undefined>(undefined)
    const [selectedEvent, setSelectedEvent] = useState<Event | undefined>(undefined)
    const [isDetailsOpen, setIsDetailsOpen] = useState(false)
    const [showPremiumModal, setShowPremiumModal] = useState(false)
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    const [identityFilter, setIdentityFilter] = useState<'all' | 'mine' | 'spouse' | 'shared'>('all')
    const { data: familyProfiles } = useAccountProfiles(authUser?.id)

    const myProfile = familyProfiles?.find(p => p.id === authUser?.id)
    const partnerProfile = familyProfiles?.find(p => p.id !== authUser?.id)
    const myName = myProfile?.full_name?.split(' ')[0] || authUser?.user_metadata?.full_name?.split(' ')[0] || 'Tú'
    const spouseName = partnerProfile?.full_name?.split(' ')[0] || 'Pareja'

    const loadEvents = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true)
            const data = await eventService.getEvents(mode)
            setEvents(data)
        } catch (error) {
            if (!silent) toast.error('Error al cargar eventos')
            console.error(error)
        } finally {
            if (!silent) setLoading(false)
        }
    }, [mode])

    useEffect(() => {
        void loadEvents()
        checkMission('VISIT_EVENTS')
    }, [loadEvents, checkMission])

    // Sincronizar vista con el mundo global
    useEffect(() => {
        // evitar overlays colgados
        setIsModalOpen(false)
        setIsDetailsOpen(false)
        setSelectedEvent(undefined)
        setEditingEvent(undefined)
    }, [mode])

    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['events'] })
        }
        if (isIOS()) {
            const t = setTimeout(run, 400)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [queryClient])

    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void loadEvents(true)
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [loadEvents])


    const handleSave = async (data: CreateEventDTO) => {
        try {
            if (editingEvent) {
                await eventService.updateEvent(editingEvent.id, data)
                toast.success('Evento actualizado')
            } else {
                await eventService.createEvent(data)
                toast.success('Evento creado')
            }
            setIsModalOpen(false)
            setEditingEvent(undefined)
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['events', authUser.id] })
            }
            void loadEvents()
        } catch (error: any) {
            console.error(error)
            // Mostrar error específico (Zod o Supabase)
            toast.error(error.message || 'Error al guardar evento')
        }
    }

    const handleDelete = async (event: Event) => {
        if (!window.confirm(`¿Estás seguro de que deseas eliminar "${event.name}"? Se perderá la asociación con sus transacciones.`)) return

        try {
            await eventService.deleteEvent(event.id)
            toast.success('Evento eliminado')
            setIsDetailsOpen(false)
            setSelectedEvent(undefined)
            if (authUser?.id) {
                queryClient.invalidateQueries({ queryKey: ['events', authUser.id] })
            }
            void loadEvents()
        } catch (error) {
            console.error(error)
            toast.error('Error al eliminar evento')
        }
    }

    const openDetails = (event: Event) => {
        setSelectedEvent(event)
        setIsDetailsOpen(true)
    }

    const handleEditFromDetails = (event: Event) => {
        setIsDetailsOpen(false)
        setEditingEvent(event)
        setIsModalOpen(true)
    }

    const filteredEvents = events.filter(event => {
        if (mode === 'personal' && event.user_id !== authUser?.id) return false
        
        // Identity Filter (only relevant in joint mode)
        if (mode === 'joint') {
            if (identityFilter === 'mine') return event.user_id === authUser?.id && event.world !== 'joint'
            if (identityFilter === 'spouse') return event.user_id !== authUser?.id && event.world !== 'joint'
            if (identityFilter === 'shared') return event.world === 'joint'
        }
        
        return true
    })

    const eventsInfoBadge = (
        <InfoBadge
            title={isJointWorld ? 'Eventos y proyectos (COMPARTIDO)' : 'Eventos y Proyectos'}
            description={
                isJointWorld
                    ? 'Organiza gastos del hogar/equipo por viajes, proyectos u ocasiones (mundo COMPARTIDO).'
                    : 'Organiza tus gastos por propósitos específicos como viajes, remodelaciones o festividades para un control granular.'
            }
            bulletPoints={[
                "Agrupación Inteligente: Asocia gastos de diferentes categorías a un mismo proyecto.",
                "Presupuesto por Evento: Define cuánto quieres gastar en total y monitorea el avance.",
                "Compartir Eventos: Colabora con otros miembros en proyectos compartidos.",
                "Resumen de Costos: Visualiza automáticamente el costo total acumulado del evento."
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-0 pb-24">
            {isNext ? (
                <ScreenHeader
                    title="Eventos y proyectos"
                    subtitle="Agrupa gastos para viajes, obras o celebraciones."
                    showBack
                    icon={<Sparkles size={22} strokeWidth={2.25} />}
                    actions={eventsInfoBadge}
                />
            ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                    <div>
                        <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                            <div className="p-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                                <Sparkles className="text-blue-600 dark:text-blue-400" size={22} />
                            </div>
                            Eventos y Proyectos
                            {eventsInfoBadge}
                        </h1>
                        <p className="text-gray-400 dark:text-gray-500 text-sm mt-0.5">
                            Agrupa tus gastos para viajes, obras o celebraciones. 🚀
                        </p>
                    </div>
                </div>
            )}

            {/* Sticky/Modern Toolbar: Search & Action Button */}
            <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Identity Filters Bar (Only in Joint Mode) */}
                    {mode === 'joint' && (
                        <div className="flex items-center gap-1.5 p-1 bg-gray-100/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-gray-200/50 dark:border-white/5 overflow-x-auto custom-scrollbar w-full sm:w-auto">
                            {[
                                { id: 'all', label: 'TODOS', icon: Users, color: 'text-gray-700 dark:text-gray-300' },
                                { id: 'mine', label: myName.toUpperCase(), icon: UserCircle, color: 'text-blue-600 dark:text-blue-400' },
                                { id: 'spouse', label: spouseName.toUpperCase(), icon: UserCircle, color: 'text-purple-600 dark:text-purple-400' },
                                { id: 'shared', label: 'COMPARTIDO', icon: ShieldCheck, color: 'text-indigo-600 dark:text-indigo-400' }
                            ].map((btn) => (
                                <button
                                    key={btn.id}
                                    onClick={() => setIdentityFilter(btn.id as any)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black tracking-tight transition-all duration-200 whitespace-nowrap ${
                                        identityFilter === btn.id
                                            ? 'bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-sm scale-[1.02]'
                                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    <btn.icon size={14} />
                                    {btn.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Action Button */}
                    <div className="w-full sm:w-auto flex justify-end">
                        {isPremium ? (
                            <Button
                                onClick={() => {
                                    setEditingEvent(undefined)
                                    setIsModalOpen(true)
                                }}
                                className={
                                    isNext
                                        ? 'w-full sm:w-auto bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-500/20 rounded-xl py-5 sm:py-2 text-sm font-bold px-6'
                                        : 'w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20 rounded-xl py-5 sm:py-2 text-sm font-bold px-6'
                                }
                            >
                                <Plus size={18} className="mr-2" />
                                {isNext ? 'Nuevo proyecto' : 'Nuevo Evento'}
                            </Button>
                        ) : (
                            <Button
                                onClick={() => setShowPremiumModal(true)}
                                className="w-full sm:w-auto bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-gray-500 cursor-pointer rounded-xl py-5 sm:py-2 text-sm font-bold border border-dashed border-gray-300 dark:border-slate-600 hover:border-blue-400 hover:text-blue-500 transition-colors px-6"
                            >
                                <Lock size={16} className="mr-2" />
                                Nuevo Evento
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                </div>
            ) : filteredEvents.length === 0 ? (
                <div className="text-center py-20 bg-gray-50/50 dark:bg-slate-900/30 rounded-3xl border-2 border-dashed border-gray-200 dark:border-slate-800">
                    <div className="mx-auto w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-6">
                        <Plus className="h-10 w-10 text-blue-600" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Aún no hay proyectos aquí</h3>
                    <p className="text-gray-500 mb-8 max-w-md mx-auto">Prueba cambiando los filtros o crea un nuevo evento especial para hacer un seguimiento detallado.</p>
                    <Button
                        onClick={() => {
                            if (!isPremium) { setShowPremiumModal(true); return }
                            setEditingEvent(undefined)
                            setIsModalOpen(true)
                        }}
                        className={`shadow-lg ${isPremium ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20' : 'bg-gray-100 dark:bg-slate-800 text-gray-400 border border-dashed border-gray-300 dark:border-slate-600'}`}
                    >
                        {isPremium ? 'Crear Primer Evento' : <><Lock className="mr-1.5 h-4 w-4 inline" /> Crear Primer Evento</>}
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredEvents.map(event => {
                        const isMine = !event.user_id || event.user_id === authUser?.id
                        const ownerProfile = familyProfiles?.find(p => p.id === event.user_id)
                        return (
                            <EventCard
                                key={event.id}
                                event={event}
                                ownerName={ownerProfile?.full_name}
                                isMine={isMine}
                                isJointWorld={isJointWorld}
                                onClick={() => openDetails(event)}
                            />
                        )
                    })}
                </div>
            )}

            <Modal
                title={editingEvent ? "Editar Evento" : "Nuevo Evento"}
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false)
                    setEditingEvent(undefined)
                }}
            >
                <EventForm
                    initialData={editingEvent}
                    onSubmit={handleSave}
                    onCancel={() => {
                        setIsModalOpen(false)
                        setEditingEvent(undefined)
                    }}
                />
            </Modal>

            <EventDetailsModal
                event={selectedEvent}
                isOpen={isDetailsOpen}
                isReadOnly={mode === 'joint' && !!selectedEvent && selectedEvent.user_id !== authUser?.id && selectedEvent.world !== 'joint'}
                ownerName={selectedEvent ? familyProfiles?.find(p => p.id === selectedEvent.user_id)?.full_name : undefined}
                onClose={() => setIsDetailsOpen(false)}
                onEdit={isPremium ? handleEditFromDetails : (() => setShowPremiumModal(true))}
                onDelete={handleDelete}
            />

            <PremiumModal
                isOpen={showPremiumModal}
                onClose={() => setShowPremiumModal(false)}
            />
        </div>
    )
}
