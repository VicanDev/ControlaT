import { useEffect, useState } from 'react'
import { supabase } from '@/services/supabase'
import { Clock, MousePointer, Map, Layout, Zap, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { todayLocal } from '@/utils/dateParser'

interface AnalyticsEvent {
    id: string
    event_name: string
    path: string
    metadata: any
    created_at: string
    user_id?: string
}

export function BehaviorAnalytics() {
    const [events, setEvents] = useState<AnalyticsEvent[]>([])
    const [loading, setLoading] = useState(true)
    const [period, setPeriod] = useState<'today' | 'week' | 'all'>('week')

    useEffect(() => {
        fetchAnalytics()
    }, [period])

    const fetchAnalytics = async () => {
        try {
            setLoading(true)
            let query = supabase
                .from('analytics_events')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(500) // Limit for performance

            if (period === 'today') {
                const today = todayLocal()
                query = query.gte('created_at', today)
            } else if (period === 'week') {
                const lastWeek = new Date()
                lastWeek.setDate(lastWeek.getDate() - 7)
                query = query.gte('created_at', lastWeek.toISOString())
            }

            const { data, error } = await query

            if (error) throw error
            setEvents(data || [])
        } catch (error) {
            console.error('Error fetching analytics:', error)
        } finally {
            setLoading(false)
        }
    }

    // Process Data
    const pageViews = events.filter(e => e.event_name === 'page_view')
    const clicks = events.filter(e => e.event_name === 'click' || e.event_name === 'feature_use')

    // Top Pages
    const topPages = Object.entries(pageViews.reduce((acc, curr) => {
        const path = curr.path || 'unknown'
        acc[path] = (acc[path] || 0) + 1
        return acc
    }, {} as Record<string, number>))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)



    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="animate-spin text-primary-500" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-end gap-2">
                <button
                    onClick={() => setPeriod('today')}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${period === 'today' ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600'}`}
                >
                    Hoy
                </button>
                <button
                    onClick={() => setPeriod('week')}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${period === 'week' ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600'}`}
                >
                    7 Días
                </button>
                <button
                    onClick={() => setPeriod('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${period === 'all' ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600'}`}
                >
                    Todo
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* KPI Cards */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                            <Layout size={20} />
                        </div>
                        <span className="text-gray-500 text-sm font-medium">Vistas de Página</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{pageViews.length}</h3>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                            <MousePointer size={20} />
                        </div>
                        <span className="text-gray-500 text-sm font-medium">Interacciones</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{clicks.length}</h3>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                            <Zap size={20} />
                        </div>
                        <span className="text-gray-500 text-sm font-medium">Eventos Recientes</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{events.length}</h3>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Pages List */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                        <Map size={18} className="text-gray-400" />
                        Páginas Más Visitadas
                    </h3>
                    <div className="space-y-3">
                        {topPages.map(([path, count], idx) => (
                            <div key={path} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800/50 rounded-xl">
                                <div className="flex items-center gap-3">
                                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white dark:bg-slate-700 text-xs font-bold text-gray-500">
                                        {idx + 1}
                                    </span>
                                    <span className="font-medium text-gray-700 dark:text-gray-300 text-sm">{path}</span>
                                </div>
                                <span className="font-bold text-gray-900 dark:text-white">{count}</span>
                            </div>
                        ))}
                        {topPages.length === 0 && <p className="text-gray-500 text-sm">Sin datos aún.</p>}
                    </div>
                </div>

                {/* Recent Feed */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                        <Clock size={18} className="text-gray-400" />
                        Actividad Reciente (Bitácora)
                    </h3>
                    <div className="space-y-0 divide-y divide-gray-100 dark:divide-slate-800 overflow-y-auto max-h-[300px]">
                        {events.slice(0, 15).map((event) => (
                            <div key={event.id} className="py-3 px-1 flex items-start gap-3 text-sm">
                                <div className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${event.event_name === 'page_view' ? 'bg-blue-400' : 'bg-emerald-400'}`} />
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-gray-900 dark:text-white truncate">
                                        {event.event_name === 'page_view' ? 'Vio página' : event.event_name}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                        {event.path}
                                        {event.metadata && Object.keys(event.metadata).length > 0 && (
                                            <span className="ml-1 opacity-70">
                                                {JSON.stringify(event.metadata)}
                                            </span>
                                        )}
                                    </p>
                                </div>
                                <span className="text-xs text-gray-400 whitespace-nowrap">
                                    {format(new Date(event.created_at), 'HH:mm', { locale: es })}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    )
}
