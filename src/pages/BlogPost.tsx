import { useState, useEffect, useMemo, type ReactNode } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Clock3, List } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { BLOG_POSTS, blogCoverSrc, getPostBySlug } from '../data/blogPosts'
import { parseDateLocal } from '../utils/dateParser'
import { Footer } from '../components/layout/Footer'
import { toSafeJsonLd } from '../utils/structuredData'
import { cn } from '@/lib/utils'
// Imágenes hero por slug: SVG embebido como data URI (dev y build sin rutas frágiles)
import svgAhorrarRaw from '../assets/blog/app-ahorrar-dinero-meta.svg?raw'
import svgFinMesRaw from '../assets/blog/no-llegar-fin-de-mes-meta.svg?raw'
import svgEnQueGastoHeroRaw from '../assets/blog/en-que-gasto-mi-dinero-hero.svg?raw'
import svgControlMensualRaw from '../assets/blog/control-de-gastos-mensual-meta.svg?raw'
import svgFinExcelRaw from '../assets/blog/el-fin-de-las-planillas-excel-meta.svg?raw'
import svgParejaRaw from '../assets/blog/finanzas-en-pareja-meta.svg?raw'
import svgMultimonedaRaw from '../assets/blog/soles-y-dolares-meta.svg?raw'
import svgHormigaRaw from '../assets/blog/gastos-hormiga-meta.svg?raw'
import svg2MinRaw from '../assets/blog/regla-de-los-2-minutos-meta.svg?raw'
import svgDeudasRaw from '../assets/blog/como-salir-de-deudas-rapido-meta.svg?raw'
import svgEmergenciaRaw from '../assets/blog/ahorro-inteligente-crear-fondo-emergencia-meta.svg?raw'
import svgPsicologiaRaw from '../assets/blog/la-psicologia-del-gasto-meta.svg?raw'
import svg503020Raw from '../assets/blog/la-regla-50-30-20-meta.svg?raw'

const SITE_URL = 'https://controla-t.vercel.app'

const BLOG_POST_HERO: Record<string, { src: string; alt: string }> = {
  'la-regla-50-30-20-como-dividir-tu-sueldo': {
    src: `data:image/svg+xml,${encodeURIComponent(svg503020Raw)}`,
    alt: 'Distribución porcentual de ingresos en 50% necesidades, 30% gustos y 20% ahorro',
  },
  'la-psicologia-del-gasto-por-que-compramos-lo-que-no-necesitamos': {
    src: `data:image/svg+xml,${encodeURIComponent(svgPsicologiaRaw)}`,
    alt: 'Mente consciente analizando un impulso de compra con un foco verde de decisión',
  },
  'app-para-ahorrar-dinero': {
    src: `data:image/svg+xml,${encodeURIComponent(svgAhorrarRaw)}`,
    alt: 'Meta de ahorro con progreso visible en una app de finanzas',
  },
  'no-llegar-fin-de-mes-que-hacer': {
    src: `data:image/svg+xml,${encodeURIComponent(svgFinMesRaw)}`,
    alt: 'Resumen de ingreso del mes, gastos esenciales y margen restante',
  },
  'en-que-gasto-mi-dinero': {
    src: `data:image/svg+xml,${encodeURIComponent(svgEnQueGastoHeroRaw)}`,
    alt: 'Comparacion entre gastos sueltos sin orden y totales claros por categoria',
  },
  'control-de-gastos-mensual': {
    src: `data:image/svg+xml,${encodeURIComponent(svgControlMensualRaw)}`,
    alt: 'Resumen mensual con barras de progreso para ingresos y gastos',
  },
  'el-fin-de-las-planillas-excel': {
    src: `data:image/svg+xml,${encodeURIComponent(svgFinExcelRaw)}`,
    alt: 'Comparativo visual entre una planilla gris y una app moderna esmeralda',
  },
  'finanzas-en-pareja-control-gastos': {
    src: `data:image/svg+xml,${encodeURIComponent(svgParejaRaw)}`,
    alt: 'Dos circulos sincronizados representando la union financiera en pareja',
  },
  'soles-y-dolares-presupuesto-multimoneda': {
    src: `data:image/svg+xml,${encodeURIComponent(svgMultimonedaRaw)}`,
    alt: 'Simbolos de dolar, euro y sol con un check de verificacion verde',
  },
  'regla-de-los-2-minutos-control-gastos': {
    src: `data:image/svg+xml,${encodeURIComponent(svg2MinRaw)}`,
    alt: 'Reloj marcando el tiempo y un check de exito para habitos rapidos',
  },
  'gastos-hormiga-deteccion-gastos-invisibles': {
    src: `data:image/svg+xml,${encodeURIComponent(svgHormigaRaw)}`,
    alt: 'Una lupa enfocando pequeñas monedas rojas representando gastos invisibles',
  },
  'como-salir-de-deudas-rapido-metodo-bola-nieve': {
    src: `data:image/svg+xml,${encodeURIComponent(svgDeudasRaw)}`,
    alt: 'Una bola de nieve rodando cuesta arriba representando el pago progresivo de deudas',
  },
  'ahorro-inteligente-crear-fondo-emergencia': {
    src: `data:image/svg+xml,${encodeURIComponent(svgEmergenciaRaw)}`,
    alt: 'Un paraguas protegiendo monedas de la lluvia representando seguridad y fondo de emergencia',
  },
}

const PROSE_CLASSES_DEFAULT = {
  h1: 'text-3xl font-bold mt-8 mb-4 text-zinc-900 dark:text-white',
  h2: 'text-2xl font-bold mt-6 mb-3 text-slate-900 dark:text-emerald-200',
  h3: 'text-xl font-semibold mt-4 mb-2 text-emerald-800 dark:text-emerald-300',
  h4: 'text-lg font-bold mt-5 mb-2 text-slate-800 dark:text-emerald-300',
  h5: 'text-base font-bold mt-4 mb-1 text-slate-800 dark:text-emerald-200',
  p: 'mb-4 text-zinc-700 dark:text-zinc-300 leading-relaxed',
  ul: 'list-disc pl-6 mb-4 space-y-2 text-zinc-700 dark:text-zinc-300',
  ol: 'list-decimal pl-6 mb-4 space-y-2 text-zinc-700 dark:text-zinc-300',
  strong: 'font-semibold text-zinc-900 dark:text-white',
  blockquote:
    'my-5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-zinc-700 dark:text-zinc-200',
  a: 'text-emerald-600 dark:text-emerald-400 hover:underline font-medium',
  pre: 'my-6 rounded-2xl border border-slate-700/60 bg-slate-950 p-4 md:p-5 overflow-x-auto text-emerald-400 dark:text-emerald-300 font-mono text-xs md:text-sm leading-relaxed shadow-xl ring-1 ring-white/10',
  code: 'font-mono text-xs md:text-sm bg-emerald-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-md font-semibold',
  table: 'w-full my-6 text-sm text-left border-collapse rounded-xl overflow-hidden border border-zinc-200 dark:border-slate-700',
  th: 'bg-zinc-100 dark:bg-slate-800/90 text-zinc-900 dark:text-emerald-300 font-bold p-3.5 border-b border-zinc-200 dark:border-slate-700',
  td: 'p-3.5 border-b border-zinc-100 dark:border-slate-800 text-zinc-700 dark:text-zinc-300',
}

const PROSE_CLASSES_NEXT = {
  ...PROSE_CLASSES_DEFAULT,
  h2: 'text-2xl font-bold mt-6 mb-3 text-slate-900 dark:text-primary-200',
  h3: 'text-xl font-semibold mt-4 mb-2 text-primary-800 dark:text-primary-300',
  h4: 'text-lg font-bold mt-5 mb-2 text-slate-800 dark:text-primary-300',
  h5: 'text-base font-bold mt-4 mb-1 text-slate-800 dark:text-primary-200',
  blockquote:
    'my-5 rounded-xl border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/25 px-4 py-3 text-zinc-700 dark:text-zinc-200',
  a: 'text-primary-600 dark:text-primary-400 hover:underline font-medium',
  pre: 'my-6 rounded-2xl border border-slate-700/60 bg-slate-950 p-4 md:p-5 overflow-x-auto text-primary-400 dark:text-primary-300 font-mono text-xs md:text-sm leading-relaxed shadow-xl ring-1 ring-white/10',
  code: 'font-mono text-xs md:text-sm bg-primary-50 dark:bg-slate-800 text-primary-700 dark:text-primary-300 px-1.5 py-0.5 rounded-md font-semibold',
  th: 'bg-zinc-100 dark:bg-slate-800/90 text-zinc-900 dark:text-primary-300 font-bold p-3.5 border-b border-zinc-200 dark:border-slate-700',
}

function slugifyHeading(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

function childrenToText(children: ReactNode): string {
  return (Array.isArray(children) ? children : [children])
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') {
        return String(child)
      }
      if (child && typeof child === 'object' && 'props' in child) {
        return childrenToText((child as { props?: { children?: ReactNode } }).props?.children)
      }
      return ''
    })
    .join('')
}

interface BlogPostProps {
  variant?: 'default' | 'next'
}

export default function BlogPost({ variant = 'default' }: BlogPostProps) {
  const isNext = variant === 'next'
  const PROSE_CLASSES = isNext ? PROSE_CLASSES_NEXT : PROSE_CLASSES_DEFAULT
  const { slug } = useParams<{ slug: string }>()
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [activeSectionId, setActiveSectionId] = useState<string>('')
  const [readingProgress, setReadingProgress] = useState(0)
  const [isMobileTocOpen, setIsMobileTocOpen] = useState(false)

  const post = slug ? getPostBySlug(slug) : null

  useEffect(() => {
    if (!slug) {
      setLoading(false)
      return
    }
    fetch(`/blog/${slug}.md`)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('404'))))
      .then(setContent)
      .catch(() => setContent(''))
      .finally(() => setLoading(false))
  }, [slug])

  useEffect(() => {
    if (!post) return
    document.title = `${post.title} | ControlaT Blog`
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) metaDesc.setAttribute('content', post.description)

    const absoluteCover = `${SITE_URL}${post.coverImage}`
    const articleUrl = `${SITE_URL}/blog/${post.slug}`

    const addDynamicMeta = (attr: 'property' | 'name', key: string, content: string) => {
      const el = document.createElement('meta')
      el.setAttribute(attr, key)
      el.setAttribute('content', content)
      el.setAttribute('data-blog-og', '1')
      document.head.appendChild(el)
    }

    addDynamicMeta('property', 'og:title', post.title)
    addDynamicMeta('property', 'og:description', post.description)
    addDynamicMeta('property', 'og:image', absoluteCover)
    addDynamicMeta('property', 'og:url', articleUrl)
    addDynamicMeta('property', 'og:type', 'article')
    addDynamicMeta('name', 'twitter:card', 'summary_large_image')
    addDynamicMeta('name', 'twitter:title', post.title)
    addDynamicMeta('name', 'twitter:description', post.description)
    addDynamicMeta('name', 'twitter:image', absoluteCover)

    return () => {
      document.title = 'ControlaT - Finanzas Personales con IA'
      if (metaDesc) metaDesc.setAttribute('content', 'Toma el control de tu dinero con Inteligencia Artificial. Gestión de presupuestos, metas de ahorro y finanzas en pareja.')
      document.querySelectorAll('meta[data-blog-og="1"]').forEach((n) => n.remove())
    }
  }, [post])

  const breadcrumbSchema = useMemo(() => {
    if (!post) return null
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Inicio',
          item: `${SITE_URL}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Blog',
          item: `${SITE_URL}/blog`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: post.title,
          item: `${SITE_URL}/blog/${post.slug}`,
        },
      ],
    }
  }, [post])

  const articleSchema = useMemo(() => {
    if (!post) return null
    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.date,
      author: {
        '@type': 'Organization',
        name: 'ControlaT',
      },
      publisher: {
        '@type': 'Organization',
        name: 'ControlaT',
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/controlat-logo.svg`,
        },
      },
      image: [`${SITE_URL}${post.coverImage}`],
      mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
      articleSection: post.category,
      inLanguage: 'es',
    }
  }, [post])

  const sectionHeadings = useMemo(() => {
    if (!content) return []
    return content
      .split('\n')
      .filter((line) => line.startsWith('## '))
      .map((line) => line.replace(/^##\s+/, '').trim())
      .filter(Boolean)
      .map((title) => ({ title, id: slugifyHeading(title) }))
  }, [content])

  const recommendedPosts = useMemo(() => {
    if (!post) return []

    const sameCategory = BLOG_POSTS.filter(
      (candidate) => candidate.slug !== post.slug && candidate.category === post.category,
    ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    const fallback = BLOG_POSTS.filter(
      (candidate) => candidate.slug !== post.slug && candidate.category !== post.category,
    ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    return [...sameCategory, ...fallback].slice(0, 2)
  }, [post])

  useEffect(() => {
    if (sectionHeadings.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)

        if (visible[0]?.target?.id) {
          setActiveSectionId(visible[0].target.id)
        }
      },
      {
        rootMargin: '-20% 0px -65% 0px',
        threshold: [0.2, 0.4, 0.7],
      },
    )

    for (const heading of sectionHeadings) {
      const element = document.getElementById(heading.id)
      if (element) observer.observe(element)
    }

    return () => observer.disconnect()
  }, [sectionHeadings])

  useEffect(() => {
    const updateProgress = () => {
      const articleElement = document.getElementById('blog-article-content')
      if (!articleElement) return

      const rect = articleElement.getBoundingClientRect()
      const viewportHeight = window.innerHeight
      const totalScrollable = Math.max(1, rect.height - viewportHeight * 0.6)
      const consumed = Math.min(totalScrollable, Math.max(0, viewportHeight * 0.4 - rect.top))
      const percent = Math.round((consumed / totalScrollable) * 100)
      setReadingProgress(Math.max(0, Math.min(100, percent)))
    }

    updateProgress()
    window.addEventListener('scroll', updateProgress, { passive: true })
    window.addEventListener('resize', updateProgress)
    return () => {
      window.removeEventListener('scroll', updateProgress)
      window.removeEventListener('resize', updateProgress)
    }
  }, [content])

  if (!slug || !BLOG_POSTS.some((p) => p.slug === slug)) {
    return (
      <div
        className={cn(
          'min-h-screen bg-zinc-50 dark:bg-slate-900 flex flex-col items-center justify-center p-6',
          isNext && 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950',
        )}
      >
        <h1 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">Artículo no encontrado</h1>
        <Link
          to="/blog"
          className={cn(
            'hover:underline flex items-center gap-2',
            isNext ? 'text-primary-600 dark:text-primary-400' : 'text-emerald-600 dark:text-emerald-400',
          )}
        >
          <ArrowLeft size={18} />
          Volver al blog
        </Link>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'min-h-screen bg-zinc-50 dark:bg-slate-900 flex flex-col',
        isNext && 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950',
      )}
    >
      {breadcrumbSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toSafeJsonLd(breadcrumbSchema) }}
        />
      )}
      {articleSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toSafeJsonLd(articleSchema) }}
        />
      )}
      <header
        className={cn(
          'sticky top-0 z-10 bg-white dark:bg-slate-800 border-b border-zinc-200 dark:border-slate-700 shadow-sm',
          isNext && 'dark:bg-slate-900 dark:border-white/10',
        )}
      >
        <div className="max-w-4xl mx-auto px-6 py-4">
          <Link
            to="/blog"
            className={cn(
              'inline-flex items-center gap-2 transition-colors mb-3',
              isNext
                ? 'text-gray-600 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white',
            )}
          >
            <ArrowLeft size={18} />
            Volver al blog
          </Link>
          {post && (
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
              {post.title}
            </h1>
          )}
        </div>
        <div className="h-1 w-full bg-zinc-100 dark:bg-slate-700">
          <div
            className={cn('h-full transition-[width] duration-150', isNext ? 'bg-primary-600' : 'bg-emerald-500')}
            style={{ width: `${readingProgress}%` }}
          />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 flex-1">
        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="hidden lg:block lg:sticky lg:top-24 h-fit">
            {sectionHeadings.length > 0 && (
              <nav className="rounded-xl border border-zinc-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
                <p className="text-sm font-semibold text-zinc-900 dark:text-white mb-2 inline-flex items-center gap-2">
                  <List size={14} />
                  En este artículo
                </p>
                <ul className="space-y-1.5">
                  {sectionHeadings.map((heading) => {
                    const isActive = heading.id === activeSectionId
                    return (
                      <li key={heading.id}>
                        <a
                          href={`#${heading.id}`}
                          className={cn(
                            'text-sm inline-flex items-center gap-2 w-full rounded-md px-2 py-1.5 transition-colors',
                            isActive
                              ? isNext
                                ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : isNext
                                ? 'text-zinc-600 dark:text-zinc-300 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-zinc-50 dark:hover:bg-slate-700/60'
                                : 'text-zinc-600 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-zinc-50 dark:hover:bg-slate-700/60',
                          )}
                          title={heading.title}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                          <span className="truncate">{heading.title}</span>
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </nav>
            )}
          </aside>

          <div>
        {sectionHeadings.length > 0 && (
          <div className="mb-4 lg:hidden rounded-xl border border-zinc-200 dark:border-slate-700 bg-white dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setIsMobileTocOpen((prev) => !prev)}
              className="w-full px-4 py-3 text-left inline-flex items-center justify-between text-sm font-semibold text-zinc-900 dark:text-white"
            >
              <span className="inline-flex items-center gap-2">
                <List size={15} />
                En este artículo
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {isMobileTocOpen ? 'Ocultar' : 'Mostrar'}
              </span>
            </button>
            {isMobileTocOpen && (
              <ul className="px-3 pb-3 space-y-1.5">
                {sectionHeadings.map((heading) => {
                  const isActive = heading.id === activeSectionId
                  return (
                    <li key={heading.id}>
                      <a
                        href={`#${heading.id}`}
                        onClick={() => setIsMobileTocOpen(false)}
                        className={cn(
                          'text-sm inline-flex items-center gap-2 w-full rounded-md px-2 py-1.5 transition-colors',
                          isActive
                            ? isNext
                              ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : isNext
                              ? 'text-zinc-600 dark:text-zinc-300 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-zinc-50 dark:hover:bg-slate-700/60'
                              : 'text-zinc-600 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-zinc-50 dark:hover:bg-slate-700/60',
                        )}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                        <span className="truncate">{heading.title}</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {post && (
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-1 font-semibold',
                isNext
                  ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
              )}
            >
              {post.category}
            </span>
            <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              <CalendarDays size={14} />
              {parseDateLocal(post.date).toLocaleDateString('es', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
            <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              <Clock3 size={14} />
              {post.readTime} de lectura
            </span>
          </div>
        )}

        <article
          id="blog-article-content"
          className={cn(
            'bg-white dark:bg-slate-800 rounded-xl border border-zinc-200 dark:border-slate-700 p-6 md:p-8',
            isNext && 'dark:bg-slate-900 dark:border-white/10',
          )}
        >
          {loading ? (
            <div className="flex justify-center py-12">
              <div
                className={cn(
                  'animate-spin rounded-full h-12 w-12 border-b-2',
                  isNext ? 'border-primary-600' : 'border-emerald-600',
                )}
              />
            </div>
          ) : (
            <div className="prose prose-zinc dark:prose-invert max-w-none">
              {post && BLOG_POST_HERO[post.slug] && (
                <img
                  src={BLOG_POST_HERO[post.slug].src}
                  alt={BLOG_POST_HERO[post.slug].alt}
                  className="rounded-xl border border-zinc-200 dark:border-slate-600 my-4 w-full max-w-2xl mx-auto shadow-md"
                />
              )}
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ children }) => <h1 className={PROSE_CLASSES.h1}>{children}</h1>,
                  h2: ({ children }) => {
                    const text = childrenToText(children)
                    return (
                      <h2 id={slugifyHeading(text)} className={PROSE_CLASSES.h2}>
                        {children}
                      </h2>
                    )
                  },
                  h3: ({ children }) => {
                    const text = childrenToText(children)
                    return (
                      <h3 id={slugifyHeading(text)} className={PROSE_CLASSES.h3}>
                        {children}
                      </h3>
                    )
                  },
                  h4: ({ children }) => {
                    const text = childrenToText(children)
                    return (
                      <h4 id={slugifyHeading(text)} className={PROSE_CLASSES.h4}>
                        {children}
                      </h4>
                    )
                  },
                  h5: ({ children }) => {
                    const text = childrenToText(children)
                    return (
                      <h5 id={slugifyHeading(text)} className={PROSE_CLASSES.h5}>
                        {children}
                      </h5>
                    )
                  },
                  p: ({ children }) => <p className={PROSE_CLASSES.p}>{children}</p>,
                  ul: ({ children }) => <ul className={PROSE_CLASSES.ul}>{children}</ul>,
                  ol: ({ children }) => <ol className={PROSE_CLASSES.ol}>{children}</ol>,
                  strong: ({ children }) => <strong className={PROSE_CLASSES.strong}>{children}</strong>,
                  blockquote: ({ children }) => <blockquote className={PROSE_CLASSES.blockquote}>{children}</blockquote>,
                  hr: () => <hr className="border-zinc-200 dark:border-slate-700 my-6" />,
                  pre: ({ children }) => <pre className={PROSE_CLASSES.pre}>{children}</pre>,
                  code: ({ inline, className, children, ...props }: any) => {
                    if (inline) {
                      return <code className={PROSE_CLASSES.code} {...props}>{children}</code>
                    }
                    return <code className="font-mono text-xs md:text-sm text-emerald-400 dark:text-emerald-300 block leading-relaxed" {...props}>{children}</code>
                  },
                  table: ({ children }) => (
                    <div className="my-6 overflow-x-auto rounded-2xl border border-zinc-200 dark:border-slate-700 shadow-sm">
                      <table className={PROSE_CLASSES.table}>{children}</table>
                    </div>
                  ),
                  th: ({ children }) => <th className={PROSE_CLASSES.th}>{children}</th>,
                  td: ({ children }) => <td className={PROSE_CLASSES.td}>{children}</td>,
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noopener noreferrer" className={PROSE_CLASSES.a}>
                      {children}
                    </a>
                  ),
                  img: ({ src, alt }) => (
                    <img
                      src={src}
                      alt={alt ?? ''}
                      className="rounded-xl border border-zinc-200 dark:border-slate-600 my-4 w-full max-w-2xl mx-auto shadow-md"
                    />
                  ),
                }}
              >
                {content}
              </ReactMarkdown>
            </div>
          )}
        </article>

        {recommendedPosts.length > 0 && (
          <section className="mt-8">
            <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 mb-3">
              Siguiente lectura recomendada
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {recommendedPosts.map((nextPost) => (
                <Link
                  key={nextPost.slug}
                  to={`/blog/${nextPost.slug}`}
                  className={cn(
                    'rounded-xl border border-zinc-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors overflow-hidden',
                    isNext ? 'hover:border-primary-400 dark:bg-slate-900' : 'hover:border-emerald-400',
                  )}
                >
                  <div className="aspect-[16/9] bg-zinc-100 dark:bg-slate-700">
                    <img
                      src={blogCoverSrc(nextPost)}
                      alt={nextPost.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold mb-2',
                        isNext
                          ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
                      )}
                    >
                      {nextPost.category}
                    </span>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-white leading-snug">
                      {nextPost.title}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                      {nextPost.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* CTA fijo al final */}
        <div
          className={cn(
            'mt-8 p-6 rounded-xl text-center',
            isNext
              ? 'bg-primary-50 dark:bg-primary-950/25 border border-primary-200 dark:border-primary-800'
              : 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800',
          )}
        >
          <p className="text-zinc-800 dark:text-zinc-200 font-medium mb-3">
            ¿Quieres llevar el control en el celular sin planillas?
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
            ControlaT: en 2 minutos sabes en qué se te va la plata.
          </p>
          <Link
            to="/register"
            className="inline-flex items-center justify-center rounded-xl font-semibold px-6 py-3 bg-gradient-to-r from-primary-600 to-primary-800 text-white hover:from-primary-700 hover:to-primary-900 shadow-lg shadow-primary-500/25 transition-all duration-200 hover:-translate-y-0.5"
          >
            Probar ControlaT gratis
          </Link>
        </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
