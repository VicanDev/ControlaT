import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Newspaper,
  Calendar,
  Sparkles,
  ExternalLink,
  Search,
  CheckCircle2,
  Clock,
  EyeOff,
  RefreshCw,
  Copy,
  Check,
  AlertCircle,
  Zap,
} from 'lucide-react'
import { blogCmsService, type BlogCmsPost, type BlogPostStatus } from '@/services/blogCmsService'
import { BLOG_CATEGORIES } from '@/data/blogPosts'
import { Switch } from '@/components/ui/Switch'
import { todayLocal } from '@/utils/dateParser'
import { toast } from 'react-hot-toast'
import { cn } from '@/lib/utils'

export function BlogManager() {
  const [posts, setPosts] = useState<BlogCmsPost[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | BlogPostStatus>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null)
  const [updatingSlug, setUpdatingSlug] = useState<string | null>(null)

  const today = todayLocal()

  const loadPosts = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true)
    else setLoading(true)

    try {
      const data = await blogCmsService.getAllPostsForAdmin()
      setPosts(data)
      if (isManualRefresh) {
        toast.success('Cronograma del blog sincronizado', { id: 'blog-refresh' })
      }
    } catch (err: any) {
      console.error(err)
      toast.error('Error al cargar artículos del blog')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadPosts()
  }, [])

  // Métricas
  const stats = useMemo(() => {
    const total = posts.length
    const published = posts.filter(
      (p) => p.is_force_published || p.status === 'published' || (p.status === 'scheduled' && p.publish_date <= today)
    ).length
    const scheduled = posts.filter(
      (p) => !p.is_force_published && p.status === 'scheduled' && p.publish_date > today
    ).length
    const drafts = posts.filter((p) => p.status === 'draft').length

    return { total, published, scheduled, drafts }
  }, [posts, today])

  // Filtrado
  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchesSearch =
        searchQuery.trim() === '' ||
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.slug.toLowerCase().includes(searchQuery.toLowerCase())

      const isLive =
        post.is_force_published || post.status === 'published' || (post.status === 'scheduled' && post.publish_date <= today)
      const isPending = !post.is_force_published && post.status === 'scheduled' && post.publish_date > today
      const isDraft = post.status === 'draft'

      let matchesStatus = true
      if (statusFilter === 'published') matchesStatus = isLive
      else if (statusFilter === 'scheduled') matchesStatus = isPending
      else if (statusFilter === 'draft') matchesStatus = isDraft

      const matchesCategory = categoryFilter === 'all' || post.category === categoryFilter

      return matchesSearch && matchesStatus && matchesCategory
    })
  }, [posts, searchQuery, statusFilter, categoryFilter, today])

  // Manejar cambio del Switch (Superpoder de Forzado)
  const handleToggleSwitch = async (post: BlogCmsPost) => {
    setUpdatingSlug(post.slug)
    const willForce = !post.is_force_published

    try {
      // Optimistic update
      setPosts((prev) =>
        prev.map((p) => {
          if (p.slug === post.slug) {
            return {
              ...p,
              is_force_published: willForce,
              status: willForce ? 'published' : (p.publish_date <= today ? 'published' : 'scheduled'),
            }
          }
          return p
        })
      )

      await blogCmsService.toggleForcePublish(post)

      if (willForce) {
        toast.success(`⚡ ¡Superpoder activado! "${post.title.substring(0, 35)}..." ahora está EN VIVO.`)
      } else {
        toast('Artículo vuelto a modo calendario / automático', { icon: '📅' })
      }
    } catch (err: any) {
      toast.error('No se pudo actualizar en Supabase. ¿Ya ejecutaste la migración en la base de datos?')
      await loadPosts()
    } finally {
      setUpdatingSlug(null)
    }
  }

  // Manejar cambio de estado directo
  const handleStatusChange = async (slug: string, newStatus: BlogPostStatus) => {
    setUpdatingSlug(slug)
    try {
      setPosts((prev) =>
        prev.map((p) =>
          p.slug === slug
            ? { ...p, status: newStatus, is_force_published: newStatus === 'published' }
            : p
        )
      )

      await blogCmsService.changeStatus(slug, newStatus)
      toast.success('Estado actualizado')
    } catch (err: any) {
      toast.error('Error al actualizar estado en Supabase')
      await loadPosts()
    } finally {
      setUpdatingSlug(null)
    }
  }

  // Manejar cambio de fecha programada
  const handleDateChange = async (slug: string, newDate: string) => {
    if (!newDate) return
    setUpdatingSlug(slug)
    try {
      setPosts((prev) =>
        prev.map((p) => (p.slug === slug ? { ...p, publish_date: newDate } : p))
      )
      await blogCmsService.changePublishDate(slug, newDate)
      toast.success(`Fecha reprogramada al ${newDate}`)
    } catch (err: any) {
      toast.error('Error al guardar fecha')
      await loadPosts()
    } finally {
      setUpdatingSlug(null)
    }
  }

  const handleCopyLink = (slug: string) => {
    const url = `https://controla-t.vercel.app/blog/${slug}`
    navigator.clipboard.writeText(url)
    setCopiedSlug(slug)
    toast.success('Enlace copiado al portapapeles')
    setTimeout(() => setCopiedSlug(null), 2000)
  }

  const getCategoryBadgeClass = (category: string) => {
    switch (category) {
      case 'Ahorro':
        return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
      case 'Presupuesto':
        return 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30'
      case 'Deudas':
        return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
      case 'Finanzas en pareja':
        return 'bg-pink-500/15 text-pink-600 dark:text-pink-400 border-pink-500/30'
      case 'Control de gastos':
        return 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30'
      case 'Salud financiera':
        return 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30'
      default:
        return 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30'
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Banner Superior con Acciones y Explicación */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-850 to-indigo-950 p-6 sm:p-8 text-white shadow-xl border border-slate-700/60">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
              <Sparkles size={14} /> Panel Editorial & Auto-Publicación
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white font-outfit">
              Gestión de Artículos del Blog
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Administra las fechas de publicación cada 5 días. Utiliza el switch de <strong className="text-amber-300 font-bold">Superpoder</strong> para forzar publicaciones en vivo inmediatamente o pausar artículos con un clic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => loadPosts(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-white text-xs font-bold transition-all border border-white/10 disabled:opacity-50"
            >
              <RefreshCw size={14} className={cn(refreshing && 'animate-spin')} />
              {refreshing ? 'Sincronizando...' : 'Actualizar'}
            </button>
            <a
              href="/blog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-500/20"
            >
              <ExternalLink size={14} />
              Ver Blog Público
            </a>
          </div>
        </div>

        {/* Tarjetas de Métricas Resumen */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-700/50">
          <div className="bg-slate-800/60 backdrop-blur rounded-2xl p-4 border border-slate-700/60">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Total Artículos</span>
              <Newspaper size={16} className="text-slate-400" />
            </div>
            <p className="text-2xl font-black text-white mt-1">{stats.total}</p>
          </div>

          <div className="bg-slate-800/60 backdrop-blur rounded-2xl p-4 border border-emerald-500/30">
            <div className="flex items-center justify-between text-emerald-400 text-xs font-medium">
              <span>En Vivo (Públicos)</span>
              <CheckCircle2 size={16} className="text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-emerald-400 mt-1">{stats.published}</p>
          </div>

          <div className="bg-slate-800/60 backdrop-blur rounded-2xl p-4 border border-amber-500/30">
            <div className="flex items-center justify-between text-amber-400 text-xs font-medium">
              <span>Programados (Auto)</span>
              <Clock size={16} className="text-amber-400" />
            </div>
            <p className="text-2xl font-black text-amber-400 mt-1">{stats.scheduled}</p>
          </div>

          <div className="bg-slate-800/60 backdrop-blur rounded-2xl p-4 border border-slate-700/60">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Borradores / Ocultos</span>
              <EyeOff size={16} className="text-slate-400" />
            </div>
            <p className="text-2xl font-black text-slate-300 mt-1">{stats.drafts}</p>
          </div>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por título, palabra clave o slug..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs font-medium bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filtro de Estado */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2.5 rounded-xl text-xs font-bold bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 focus:outline-none cursor-pointer"
          >
            <option value="all">Todos los estados ({stats.total})</option>
            <option value="published">🟢 En Vivo ({stats.published})</option>
            <option value="scheduled">🟡 Programados ({stats.scheduled})</option>
            <option value="draft">⚪ Borradores ({stats.drafts})</option>
          </select>

          {/* Filtro de Categoría */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl text-xs font-bold bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 focus:outline-none cursor-pointer"
          >
            <option value="all">Todas las categorías</option>
            {BLOG_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de Artículos */}
      {loading ? (
        <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-slate-800">
          <RefreshCw size={28} className="animate-spin mx-auto text-indigo-500 mb-3" />
          <p className="text-sm font-bold text-gray-600 dark:text-slate-400">Cargando cronograma editorial...</p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-slate-800">
          <AlertCircle size={32} className="mx-auto text-gray-400 mb-3" />
          <p className="text-sm font-bold text-gray-600 dark:text-slate-300">No se encontraron artículos con los filtros aplicados</p>
          <button
            onClick={() => {
              setSearchQuery('')
              setStatusFilter('all')
              setCategoryFilter('all')
            }}
            className="mt-3 text-xs font-bold text-indigo-500 hover:underline"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post, idx) => {
            const isLive =
              post.is_force_published ||
              post.status === 'published' ||
              (post.status === 'scheduled' && post.publish_date <= today)
            const isScheduledFuture =
              !post.is_force_published && post.status === 'scheduled' && post.publish_date > today
            const isDraft = post.status === 'draft'
            const isUpdating = updatingSlug === post.slug

            return (
              <motion.div
                key={post.slug}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15, delay: Math.min(idx * 0.015, 0.2) }}
                className={cn(
                  "relative bg-white dark:bg-slate-900/90 rounded-2xl p-4 sm:p-5 border transition-all shadow-sm hover:shadow-md",
                  isLive
                    ? "border-emerald-200/80 dark:border-emerald-950/70 hover:border-emerald-400/50"
                    : isScheduledFuture
                    ? "border-amber-200/80 dark:border-amber-950/70 hover:border-amber-400/50"
                    : "border-gray-200 dark:border-slate-800 hover:border-gray-300"
                )}
              >
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  {/* Bloque Izquierdo: Portada + Info Editorial */}
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    {/* Portada 16:9 con Preview */}
                    <div className="w-24 sm:w-36 aspect-[16/10] rounded-xl overflow-hidden bg-slate-800 border border-slate-200 dark:border-slate-700/80 shrink-0 relative group shadow-sm flex items-center justify-center">
                      <img
                        src={post.cover_image || `/blog/covers/${post.slug}.png`}
                        alt={post.title}
                        className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                        onError={(e) => {
                          const target = e.currentTarget
                          target.style.display = 'none'
                        }}
                      />
                      <a
                        href={`/blog/${post.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-1 text-xs font-bold"
                      >
                        <ExternalLink size={14} />
                      </a>
                    </div>

                    {/* Texto y Badges */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
                        {/* Badge de Estado */}
                        {isLive && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            {post.is_force_published ? 'EN VIVO (Forzado)' : 'EN VIVO'}
                          </span>
                        )}
                        {isScheduledFuture && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800">
                            <Clock size={11} /> Auto en {post.publish_date}
                          </span>
                        )}
                        {isDraft && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 border border-gray-300 dark:border-slate-700">
                            <EyeOff size={11} /> Borrador / Oculto
                          </span>
                        )}

                        {/* Badge de Categoría con Color Dedicado */}
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-bold border",
                          getCategoryBadgeClass(post.category)
                        )}>
                          {post.category}
                        </span>

                        <span className="text-[11px] text-gray-400 dark:text-slate-500 font-medium">
                          • {post.read_time || '6 min'}
                        </span>
                      </div>

                      {/* Título Legible */}
                      <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white leading-snug line-clamp-2">
                        {post.title}
                      </h3>

                      {/* Enlaces de Acción Rápida */}
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-gray-500 dark:text-slate-400">
                        <code className="bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded-md text-gray-600 dark:text-slate-300 font-mono text-[10px] border border-gray-200 dark:border-slate-700/60 truncate max-w-[260px]">
                          /blog/{post.slug}
                        </code>
                        <button
                          onClick={() => handleCopyLink(post.slug)}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1 font-semibold p-0.5"
                          title="Copiar enlace público"
                        >
                          {copiedSlug === post.slug ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          <span>{copiedSlug === post.slug ? 'Copiado' : 'Copiar'}</span>
                        </button>
                        <span>•</span>
                        <a
                          href={`/blog/${post.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1 font-semibold"
                        >
                          Ver artículo <ExternalLink size={11} />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Bloque Derecho: Barra de Controles y Superpoder */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-3 xl:pt-0 border-t xl:border-t-0 border-gray-100 dark:border-slate-800/80 justify-start xl:justify-end shrink-0">
                    {/* Selector de Fecha */}
                    <div className="flex items-center gap-2 bg-gray-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700/80">
                      <Calendar size={14} className="text-gray-400 shrink-0" />
                      <div className="flex flex-col">
                        <span className="text-[8px] font-black uppercase tracking-wider text-gray-400 dark:text-slate-400 leading-none mb-0.5">
                          Fecha Auto
                        </span>
                        <input
                          type="date"
                          value={post.publish_date}
                          disabled={isUpdating}
                          onChange={(e) => handleDateChange(post.slug, e.target.value)}
                          className="text-xs font-semibold bg-transparent text-gray-800 dark:text-slate-200 focus:outline-none cursor-pointer p-0"
                        />
                      </div>
                    </div>

                    {/* Selector de Estado Manual */}
                    <div className="flex items-center bg-gray-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700/80">
                      <div className="flex flex-col">
                        <span className="text-[8px] font-black uppercase tracking-wider text-gray-400 dark:text-slate-400 leading-none mb-0.5">
                          Estado
                        </span>
                        <select
                          value={post.status}
                          disabled={isUpdating}
                          onChange={(e) => handleStatusChange(post.slug, e.target.value as any)}
                          className="text-xs font-bold bg-transparent text-gray-700 dark:text-slate-200 focus:outline-none cursor-pointer p-0 pr-1"
                        >
                          <option value="published" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">🟢 Publicado (En vivo)</option>
                          <option value="scheduled" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">🟡 Programado (Auto)</option>
                          <option value="draft" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">⚪ Borrador (Oculto)</option>
                        </select>
                      </div>
                    </div>

                    {/* Switch de Superpoder (Forzar Publicación Inmediata) */}
                    <div className={cn(
                      "flex items-center gap-3 px-3.5 py-1.5 rounded-xl border transition-all",
                      post.is_force_published
                        ? "bg-amber-500/10 border-amber-500/50 text-amber-600 dark:text-amber-400 shadow-sm shadow-amber-500/10"
                        : "bg-gray-50 dark:bg-slate-800/70 border-gray-200 dark:border-slate-700/80 text-gray-600 dark:text-slate-300"
                    )}>
                      <div className="flex flex-col text-right">
                        <span className="text-[10px] font-black uppercase tracking-wider flex items-center justify-end gap-1">
                          <Zap size={11} className={cn(post.is_force_published ? 'text-amber-500 fill-amber-500 animate-pulse' : 'text-gray-400')} />
                          Superpoder
                        </span>
                        <span className="text-[9px] font-medium opacity-85">
                          {post.is_force_published ? 'Forzado ON' : 'Normal'}
                        </span>
                      </div>
                      <Switch
                        checked={post.is_force_published}
                        disabled={isUpdating}
                        onCheckedChange={() => handleToggleSwitch(post)}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
