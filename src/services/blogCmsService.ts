import { supabase } from './supabase'
import { BLOG_POSTS, type BlogPostMeta } from '../data/blogPosts'
import { todayLocal } from '../utils/dateParser'

export type BlogPostStatus = 'published' | 'scheduled' | 'draft'

export interface BlogCmsPost {
  id?: string
  slug: string
  title: string
  description?: string
  category: string
  cover_image?: string
  read_time?: string
  publish_date: string // YYYY-MM-DD
  status: BlogPostStatus
  is_force_published: boolean
  created_at?: string
  updated_at?: string
}

// Lista inicial de respaldo en caso de que la tabla aún no se haya ejecutado en Supabase
const FALLBACK_SCHEDULED_POSTS: BlogCmsPost[] = [
  {
    slug: 'reto-de-las-52-semanas-ahorro-guia',
    title: 'El reto del ahorro de las 52 semanas: Guía paso a paso para cultivar el hábito del ahorro',
    description: 'Micro-ahorro progresivo, psicología del hábito y automatización de metas financieras paso a paso con constancia.',
    category: 'Ahorro',
    cover_image: '/blog/covers/reto-de-las-52-semanas-ahorro-guia.png',
    read_time: '7 min',
    publish_date: '2026-10-27',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'fugas-silenciosas-auditar-suscripciones',
    title: 'Fugas silenciosas de dinero: Cómo auditar tus suscripciones y servicios olvidados',
    description: 'Detección de cobros recurrentes fantasma, apps olvidadas y optimización para blindar tus ahorros.',
    category: 'Control de gastos',
    cover_image: '/blog/covers/fugas-silenciosas-auditar-suscripciones.png',
    read_time: '6 min',
    publish_date: '2026-11-01',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'contentamiento-finanzas-evitar-inflacion-estilo-vida',
    title: 'Contentamiento y finanzas: Por qué gastamos más al ganar más y cómo mantener la sencillez',
    description: 'La trampa del consumo por estatus, la tranquilidad de vivir bajo tus posibilidades y cómo cuidar los aumentos de sueldo.',
    category: 'Salud financiera',
    cover_image: '/blog/covers/contentamiento-finanzas-evitar-inflacion-estilo-vida.png',
    read_time: '7 min',
    publish_date: '2026-11-06',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'metodo-avalancha-vs-bola-de-nieve-deudas',
    title: 'Avalancha vs. Bola de Nieve: Estrategias prácticas y ordenadas para salir de deudas',
    description: 'Comparativa entre liquidar deudas de mayor interés vs victorias psicológicas rápidas con orden.',
    category: 'Deudas',
    cover_image: '/blog/covers/metodo-avalancha-vs-bola-de-nieve-deudas.png',
    read_time: '8 min',
    publish_date: '2026-11-11',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'metas-de-ahorro-smart-guia-financiera',
    title: 'Metas de Ahorro S.M.A.R.T.: Cómo planificar objetivos familiares con orden y claridad',
    description: 'Aprende a formular metas específicas, medibles y alcanzables para la casa, educación o viajes.',
    category: 'Ahorro',
    cover_image: '/blog/covers/metas-de-ahorro-smart-guia-financiera.png',
    read_time: '7 min',
    publish_date: '2026-11-16',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'gastos-ocultos-en-pareja-transparencia-confianza',
    title: 'Gastos ocultos en pareja: Cómo fortalecer la transparencia y la confianza mutua con el dinero',
    description: 'Acuerdos de dinero en el hogar, comunicación sincera sin juicios y cómo evitar deudas secretas.',
    category: 'Finanzas en pareja',
    cover_image: '/blog/covers/gastos-ocultos-en-pareja-transparencia-confianza.png',
    read_time: '7 min',
    publish_date: '2026-11-21',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'presupuesto-semanal-como-organizar-gastos',
    title: 'El presupuesto semanal: Cómo organizar tus gastos para no quedarte sin liquidez a fin de mes',
    description: 'La técnica para dividir el mes en 4 bloques manejables y evitar desbalances a mitad de quincena.',
    category: 'Presupuesto',
    cover_image: '/blog/covers/presupuesto-semanal-como-organizar-gastos.png',
    read_time: '6 min',
    publish_date: '2026-11-26',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'prestamos-e-inversiones-deuda-buena-vs-mala',
    title: 'Préstamos e inversiones: Cómo discernir entre un financiamiento productivo y una deuda innecesaria',
    description: 'Aprende a evaluar créditos para educación o trabajo frente a compras impulsivas depreciables.',
    category: 'Salud financiera',
    cover_image: '/blog/covers/prestamos-e-inversiones-deuda-buena-vs-mala.png',
    read_time: '6 min',
    publish_date: '2026-12-01',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'inteligencia-artificial-finanzas-personales-seguridad',
    title: 'Inteligencia Artificial y finanzas personales: Cómo aprovecharla cuidando siempre tu privacidad',
    description: 'Herramientas inteligentes para ordenar presupuestos sin compartir credenciales de banco ni exponer tus datos.',
    category: 'Control de gastos',
    cover_image: '/blog/covers/inteligencia-artificial-finanzas-personales-seguridad.png',
    read_time: '7 min',
    publish_date: '2026-12-06',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'ahorro-bimonetario-proteger-presupuesto-dolares',
    title: 'Ahorro bimonetario: Cómo proteger tu presupuesto y diversificar con prudencia',
    description: 'Estrategias de equilibrio entre moneda local y dólares para afrontar la inflación en América Latina.',
    category: 'Ahorro',
    cover_image: '/blog/covers/ahorro-bimonetario-proteger-presupuesto-dolares.png',
    read_time: '7 min',
    publish_date: '2026-12-11',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'fondo-de-reserva-familiar-imprevistos-prudencia',
    title: 'Fondo de Reserva Familiar: Cómo calcular tu respaldo para imprevistos con prudencia',
    description: 'Calcula cuántos meses de gastos básicos necesita tu familia como escudo ante emergencias médicas o laborales.',
    category: 'Salud financiera',
    cover_image: '/blog/covers/fondo-de-reserva-familiar-imprevistos-prudencia.png',
    read_time: '8 min',
    publish_date: '2026-12-16',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'compras-fin-de-ano-presupuesto-regalos-cenas',
    title: 'Compras de fin de año con sabiduría: Cómo planificar regalos y cenas sin endeudarte',
    description: 'Guía para celebrar Navidad y Año Nuevo con generosidad, orden y sin resaca financiera en enero.',
    category: 'Presupuesto',
    cover_image: '/blog/covers/compras-fin-de-ano-presupuesto-regalos-cenas.png',
    read_time: '6 min',
    publish_date: '2026-12-21',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'cierre-ano-financiero-balance-aprender-errores',
    title: 'Cierre de año financiero: Cómo hacer un balance de tus números y aprender de los errores',
    description: 'Revisión anual compasiva: logros alcanzados, gastos a corregir y preparación para el nuevo ciclo.',
    category: 'Control de gastos',
    cover_image: '/blog/covers/cierre-ano-financiero-balance-aprender-errores.png',
    read_time: '7 min',
    publish_date: '2026-12-26',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'propositos-financieros-ano-nuevo-plan-real',
    title: 'Propósitos financieros de Año Nuevo: Cómo pasar de las buenas intenciones a planes reales',
    description: 'Convierte metas abstractas en hábitos automáticos y pequeños pasos diarios que no se abandonan en febrero.',
    category: 'Ahorro',
    cover_image: '/blog/covers/propositos-financieros-ano-nuevo-plan-real.png',
    read_time: '6 min',
    publish_date: '2026-12-31',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'cuesta-de-enero-estrategias-serenidad-orden',
    title: 'La cuesta de enero: Estrategias prácticas para empezar el año con serenidad y orden',
    description: 'Cómo reorganizar los pagos prioritarios y estabilizar la economía del hogar tras los gastos festivos.',
    category: 'Presupuesto',
    cover_image: '/blog/covers/cuesta-de-enero-estrategias-serenidad-orden.png',
    read_time: '6 min',
    publish_date: '2027-01-05',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'regla-48-horas-evitar-compras-impulsivas',
    title: 'La regla de las 48 horas: El filtro de tiempo para evitar compras impulsivas',
    description: 'Un sencillo hábito de pausa que te ahorra miles de soles en compras innecesarias guiadas por la emoción.',
    category: 'Salud financiera',
    cover_image: '/blog/covers/regla-48-horas-evitar-compras-impulsivas.png',
    read_time: '5 min',
    publish_date: '2027-01-10',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'hablar-de-dinero-con-hijos-ejemplo-ahorro',
    title: 'Cómo hablar de dinero con tus hijos: Enseñando el valor del trabajo y el ahorro con el ejemplo',
    description: 'Educación financiera familiar positiva: desde la alcancía infantil hasta las primeras decisiones responsables.',
    category: 'Finanzas en pareja',
    cover_image: '/blog/covers/hablar-de-dinero-con-hijos-ejemplo-ahorro.png',
    read_time: '7 min',
    publish_date: '2027-01-15',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'consolidacion-de-deudas-cuando-conviene',
    title: 'Consolidación de deudas: Cuándo conviene juntar tus pagos en un solo banco y cuándo no',
    description: 'Analiza tasas efectivas anuales (TCEA), comisiones ocultas y los riesgos de alargar plazos innecesariamente.',
    category: 'Deudas',
    cover_image: '/blog/covers/consolidacion-de-deudas-cuando-conviene.png',
    read_time: '7 min',
    publish_date: '2027-01-20',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'menu-semanal-planificado-ahorro-supermercado',
    title: 'El menú semanal planificado: Cómo reducir el desperdicio de comida y ahorrar en el supermercado',
    description: 'El impacto de la lista de compras exacta en tu presupuesto familiar: menos comida a la basura, más ahorro.',
    category: 'Control de gastos',
    cover_image: '/blog/covers/menu-semanal-planificado-ahorro-supermercado.png',
    read_time: '6 min',
    publish_date: '2027-01-25',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'ahorro-metas-educativas-estudios-hijos',
    title: 'Ahorro para metas educativas: Cómo planificar los estudios escolares o universitarios con anticipación',
    description: 'Estrategias de inversión y previsión familiar para asegurar la educación superior sin asfixias económicas.',
    category: 'Ahorro',
    cover_image: '/blog/covers/ahorro-metas-educativas-estudios-hijos.png',
    read_time: '7 min',
    publish_date: '2027-01-30',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'peligro-cuotas-sin-intereses-tarjeta-credito',
    title: 'El peligro de las cuotas sin intereses mal administradas: Por qué se acumulan sin darte cuenta',
    description: 'La trampa del consumo fraccionado: cómo 5 compras pequeñas terminan armando una cuota mensual insostenible.',
    category: 'Salud financiera',
    cover_image: '/blog/covers/peligro-cuotas-sin-intereses-tarjeta-credito.png',
    read_time: '6 min',
    publish_date: '2027-02-04',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'presupuesto-trabajadores-independientes-ingresos-variables',
    title: 'Presupuesto para trabajadores independientes: Cómo gestionar ingresos variables mes a mes',
    description: 'El método del sueldo fijo autoasignado y la cuenta amortiguadora para freelancers y emprendedores.',
    category: 'Presupuesto',
    cover_image: '/blog/covers/presupuesto-trabajadores-independientes-ingresos-variables.png',
    read_time: '8 min',
    publish_date: '2027-02-09',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'celebraciones-y-finanzas-aniversarios-sin-deudas',
    title: 'Celebraciones y finanzas: Cómo festejar aniversarios y fechas especiales sin salirte de presupuesto',
    description: 'Ideas creativas para agasajar a quienes amas con experiencias memorables sin depender de deudas.',
    category: 'Finanzas en pareja',
    cover_image: '/blog/covers/celebraciones-y-finanzas-aniversarios-sin-deudas.png',
    read_time: '6 min',
    publish_date: '2027-02-14',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'llamadas-de-cobranza-derechos-negociar-deudas',
    title: 'Qué hacer ante una llamada de cobranza: Conoce tus derechos y cómo negociar con calma',
    description: 'Cómo afrontar momentos difíciles de liquidez con honestidad, acuerdos realistas y sin dejarte intimidar.',
    category: 'Deudas',
    cover_image: '/blog/covers/llamadas-de-cobranza-derechos-negociar-deudas.png',
    read_time: '7 min',
    publish_date: '2027-02-19',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'mantenimiento-preventivo-hogar-ahorro-invisible',
    title: 'Mantenimiento preventivo del hogar y auto: El ahorro invisible que evita gastos gigantes',
    description: 'Por qué cambiar un filtro o reparar una tubería a tiempo te ahorra el 80% de una reparación de emergencia.',
    category: 'Control de gastos',
    cover_image: '/blog/covers/mantenimiento-preventivo-hogar-ahorro-invisible.png',
    read_time: '6 min',
    publish_date: '2027-02-24',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'microahorro-diario-pequenos-montos-habito',
    title: 'El microahorro diario: El poder de juntar monedas y pequeños montos que nadie nota',
    description: 'Cómo el efecto compuesto de apartar 3 o 5 soles diarios se transforma en un capital valioso a fin de año.',
    category: 'Ahorro',
    cover_image: '/blog/covers/microahorro-diario-pequenos-montos-habito.png',
    read_time: '6 min',
    publish_date: '2027-03-01',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'proteger-familia-seguros-basicos-prevision',
    title: 'Cómo proteger a tu familia: La importancia de los seguros básicos y la previsión',
    description: 'Separar la especulación de la verdadera protección familiar: salud, vida y desastres imprevistos.',
    category: 'Salud financiera',
    cover_image: '/blog/covers/proteger-familia-seguros-basicos-prevision.png',
    read_time: '7 min',
    publish_date: '2027-03-06',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'fondo-gastos-anuales-impuestos-seguros-matriculas',
    title: 'El fondo para gastos anuales: Cómo prepararte para impuestos, seguros y matrículas escolares',
    description: 'El truco de dividir gastos anuales entre 12 para que los meses de marzo o julio no te tomen por sorpresa.',
    category: 'Presupuesto',
    cover_image: '/blog/covers/fondo-gastos-anuales-impuestos-seguros-matriculas.png',
    read_time: '6 min',
    publish_date: '2027-03-11',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'cuentas-bancarias-matrimonio-juntas-o-separadas',
    title: 'Cuentas bancarias en el matrimonio: ¿Juntas, separadas o modelo mixto? Guía de armonía',
    description: 'Pros y contras de cada sistema bancario familiar y cómo diseñar acuerdos donde ambos se sientan valorados.',
    category: 'Finanzas en pareja',
    cover_image: '/blog/covers/cuentas-bancarias-matrimonio-juntas-o-separadas.png',
    read_time: '8 min',
    publish_date: '2027-03-16',
    status: 'scheduled',
    is_force_published: false,
  },
  {
    slug: 'auditoria-mensual-15-minutos-extractos-bancarios',
    title: 'Auditoría mensual de 15 minutos: Cómo revisar tus extractos bancarios y detectar cobros indebidos',
    description: 'Una rutina rápida para conciliar saldos, reclamar comisiones fantasmas y tener la mente tranquila.',
    category: 'Control de gastos',
    cover_image: '/blog/covers/auditoria-mensual-15-minutos-extractos-bancarios.png',
    read_time: '6 min',
    publish_date: '2027-03-21',
    status: 'scheduled',
    is_force_published: false,
  },
]

function getLocalFallbackPosts(): BlogCmsPost[] {
  const existingPublished: BlogCmsPost[] = BLOG_POSTS.map((p) => ({
    slug: p.slug,
    title: p.title,
    description: p.description,
    category: p.category,
    cover_image: p.coverImage,
    read_time: p.readTime,
    publish_date: p.date,
    status: 'published',
    is_force_published: true,
  }))

  return [...existingPublished, ...FALLBACK_SCHEDULED_POSTS]
}

export const blogCmsService = {
  /**
   * Obtiene todos los artículos para el panel administrativo.
   * Si la tabla en Supabase no existe o está vacía, devuelve el catálogo combinado con estados locales.
   */
  async getAllPostsForAdmin(): Promise<BlogCmsPost[]> {
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .select('*')
        .order('publish_date', { ascending: false })

      if (error || !data || data.length === 0) {
        if (error) {
          console.warn('Supabase blog_posts table not yet available, using fallback:', error.message)
        }
        return getLocalFallbackPosts()
      }

      return data as BlogCmsPost[]
    } catch (err) {
      console.warn('Error fetching blog posts from Supabase:', err)
      return getLocalFallbackPosts()
    }
  },

  /**
   * Actualiza el estado, switch de forzado o fecha de un artículo en Supabase.
   */
  async updatePost(slug: string, updates: Partial<BlogCmsPost>): Promise<BlogCmsPost> {
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .update(updates)
        .eq('slug', slug)
        .select()
        .single()

      if (error) {
        // Si la tabla no existe en la BD remota, lanzamos el error para avisar al admin
        throw error
      }

      return data as BlogCmsPost
    } catch (err) {
      console.error('Error updating blog post in Supabase:', err)
      throw err
    }
  },

  /**
   * Cambia el switch del "superpoder":
   * - Si se activa (force = true): queda en vivo inmediatamente ('published').
   * - Si se desactiva (force = false): vuelve al estado programado ('scheduled') o borrador ('draft').
   */
  async toggleForcePublish(post: BlogCmsPost): Promise<BlogCmsPost> {
    const nextForce = !post.is_force_published
    const today = todayLocal()

    let nextStatus: BlogPostStatus = post.status
    if (nextForce) {
      nextStatus = 'published'
    } else {
      // Si se desactiva el forzado, depende de si su fecha ya llegó o es futura
      nextStatus = post.publish_date <= today ? 'published' : 'scheduled'
    }

    return this.updatePost(post.slug, {
      is_force_published: nextForce,
      status: nextStatus,
    })
  },

  /**
   * Cambia directamente el estado ('published' | 'scheduled' | 'draft').
   */
  async changeStatus(slug: string, newStatus: BlogPostStatus): Promise<BlogCmsPost> {
    const isForce = newStatus === 'published'
    return this.updatePost(slug, {
      status: newStatus,
      is_force_published: isForce,
    })
  },

  /**
   * Cambia la fecha de publicación programada.
   */
  async changePublishDate(slug: string, newDate: string): Promise<BlogCmsPost> {
    return this.updatePost(slug, {
      publish_date: newDate,
    })
  },

  /**
   * Obtiene los artículos visibles para los lectores públicos.
   */
  async getPublicPosts(): Promise<BlogPostMeta[]> {
    try {
      const today = todayLocal()
      const { data, error } = await supabase
        .from('blog_posts')
        .select('*')
        .or(`is_force_published.eq.true,status.eq.published,and(status.eq.scheduled,publish_date.lte.${today})`)
        .order('publish_date', { ascending: false })

      if (error || !data || data.length === 0) {
        // Fallback a BLOG_POSTS si Supabase no responde
        return BLOG_POSTS
      }

      return (data as BlogCmsPost[]).map((p) => ({
        slug: p.slug,
        title: p.title,
        description: p.description || '',
        date: p.publish_date,
        category: p.category as any,
        coverImage: p.cover_image || `/blog/covers/${p.slug}.png`,
        readTime: p.read_time || '5 min',
      }))
    } catch {
      return BLOG_POSTS
    }
  },
}
