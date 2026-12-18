/**
 * Lista de artículos del blog para SEO (controla-t.vercel.app/blog).
 * Cada slug debe coincidir con el archivo en public/blog/{slug}.md
 */
export const BLOG_CATEGORIES = [
  'Control de gastos',
  'Ahorro',
  'Presupuesto',
  'Deudas',
  'Finanzas en pareja',
  'Salud financiera',
] as const

export type BlogCategory = (typeof BLOG_CATEGORIES)[number]

export interface BlogPostMeta {
  slug: string
  title: string
  description: string
  date: string // YYYY-MM-DD
  category: BlogCategory
  coverImage: string
  readTime: string
}

export const BLOG_POSTS: BlogPostMeta[] = [
  {
    slug: 'auditoria-mensual-15-minutos-extractos-bancarios',
    title: 'Auditoría mensual de 15 minutos: Cómo revisar tus extractos bancarios y detectar cobros indebidos',
    description:
      'Descubre cómo auditar tus estados de cuenta en 15 minutos: detecta comisiones no avisadas, cargos dobles y protege tu patrimonio familiar.',
    date: '2027-03-21',
    category: 'Control de gastos',
    coverImage: '/blog/covers/auditoria-mensual-15-minutos-extractos-bancarios.png',
    readTime: '7 min',
  },
  {
    slug: 'cuentas-bancarias-matrimonio-juntas-o-separadas',
    title: 'Cuentas bancarias en el matrimonio: ¿Juntas, separadas o modelo mixto? Guía de armonía',
    description:
      'Compara los 3 modelos bancarios en pareja y aprende a implementar el dinero discrecional personal para eliminar discusiones en el hogar.',
    date: '2027-03-16',
    category: 'Finanzas en pareja',
    coverImage: '/blog/covers/cuentas-bancarias-matrimonio-juntas-o-separadas.png',
    readTime: '8 min',
  },
  {
    slug: 'fondo-gastos-anuales-impuestos-seguros-matriculas',
    title: 'El fondo para gastos anuales: Cómo prepararte para impuestos, seguros y matrículas escolares',
    description:
      'Aprende a prorratear los compromisos de gran impacto anual (seguros, prediales, matrículas) en cuotas mensuales y elimina los sobresaltos.',
    date: '2027-03-11',
    category: 'Presupuesto',
    coverImage: '/blog/covers/fondo-gastos-anuales-impuestos-seguros-matriculas.png',
    readTime: '7 min',
  },
  {
    slug: 'proteger-familia-seguros-basicos-prevision',
    title: 'Cómo proteger a tu familia: La importancia de los seguros básicos y la previsión',
    description:
      'Conoce cuáles son las pólizas indispensables para blindar tu patrimonio contra catástrofes y cuáles representan un gasto innecesario.',
    date: '2027-03-06',
    category: 'Salud financiera',
    coverImage: '/blog/covers/proteger-familia-seguros-basicos-prevision.png',
    readTime: '8 min',
  },
  {
    slug: 'microahorro-diario-pequenos-montos-habito',
    title: 'El microahorro diario: El poder de juntar monedas y pequeños montos que nadie nota',
    description:
      'Descubre cómo separar pequeñas sumas cotidianas crea el hábito del ahorro y acumula un capital significativo con el paso de los meses.',
    date: '2027-03-01',
    category: 'Ahorro',
    coverImage: '/blog/covers/microahorro-diario-pequenos-montos-habito.png',
    readTime: '6 min',
  },
  {
    slug: 'mantenimiento-preventivo-hogar-ahorro-invisible',
    title: 'Mantenimiento preventivo del hogar y auto: El ahorro invisible que evita gastos gigantes',
    description:
      'Aprende a anticipar averías críticas en tu vehículo y vivienda mediante un chequeo programado que previene pérdidas financieras dolorosas.',
    date: '2027-02-24',
    category: 'Control de gastos',
    coverImage: '/blog/covers/mantenimiento-preventivo-hogar-ahorro-invisible.png',
    readTime: '7 min',
  },
  {
    slug: 'llamadas-de-cobranza-derechos-negociar-deudas',
    title: 'Qué hacer ante una llamada de cobranza: Conoce tus derechos y cómo negociar con calma',
    description:
      'Protocolo práctico para afrontar gestiones de cobranza con serenidad, conociendo el marco legal de protección y negociando acuerdos viables.',
    date: '2027-02-19',
    category: 'Deudas',
    coverImage: '/blog/covers/llamadas-de-cobranza-derechos-negociar-deudas.png',
    readTime: '8 min',
  },
  {
    slug: 'celebraciones-y-finanzas-aniversarios-sin-deudas',
    title: 'Celebraciones y finanzas: Cómo festejar aniversarios y fechas especiales sin salirte de presupuesto',
    description:
      'Descubre cómo celebrar aniversarios, cumpleaños y fechas románticas sin recurrir a tarjetas de crédito ni comprometer la tranquilidad de tu hogar.',
    date: '2027-02-14',
    category: 'Finanzas en pareja',
    coverImage: '/blog/covers/celebraciones-y-finanzas-aniversarios-sin-deudas.png',
    readTime: '6 min',
  },
  {
    slug: 'presupuesto-trabajadores-independientes-ingresos-variables',
    title: 'Presupuesto para trabajadores independientes: Cómo gestionar ingresos variables mes a mes',
    description:
      'Aprende a presupuestar si eres freelancer, comerciante o independiente. El método del sueldo fijo artificial y el colchón amortiguador.',
    date: '2027-02-09',
    category: 'Presupuesto',
    coverImage: '/blog/covers/presupuesto-trabajadores-independientes-ingresos-variables.png',
    readTime: '8 min',
  },
  {
    slug: 'peligro-cuotas-sin-intereses-tarjeta-credito',
    title: 'El peligro de las cuotas sin intereses mal administradas: Por qué se acumulan sin darte cuenta',
    description:
      'Las cuotas sin intereses parecen inofensivas, pero pueden asfixiar tu sueldo futuro. Aprende a usarlas con prudencia y poner un límite seguro.',
    date: '2027-02-04',
    category: 'Salud financiera',
    coverImage: '/blog/covers/peligro-cuotas-sin-intereses-tarjeta-credito.png',
    readTime: '7 min',
  },
  {
    slug: 'ahorro-metas-educativas-estudios-hijos',
    title: 'Ahorro para metas educativas: Cómo planificar los estudios escolares o universitarios con anticipación',
    description:
      'La educación de los hijos es una de las mayores inversiones del hogar. Descubre cómo proyectar costos universitarios y escolares sin endeudarte.',
    date: '2027-01-30',
    category: 'Ahorro',
    coverImage: '/blog/covers/ahorro-metas-educativas-estudios-hijos.png',
    readTime: '8 min',
  },
  {
    slug: 'menu-semanal-planificado-ahorro-supermercado',
    title: 'El menú semanal planificado: Cómo reducir el desperdicio de comida y ahorrar en el supermercado',
    description:
      'La cocina es la mayor fuga de dinero del hogar. Descubre el método para planificar comidas, hacer compras inteligentes y ahorrar hasta 30% mensual.',
    date: '2027-01-25',
    category: 'Control de gastos',
    coverImage: '/blog/covers/menu-semanal-planificado-ahorro-supermercado.png',
    readTime: '7 min',
  },
  {
    slug: 'consolidacion-de-deudas-cuando-conviene',
    title: 'Consolidación de deudas: Cuándo conviene juntar tus pagos en un solo banco y cuándo no',
    description:
      'Descubre la verdad sobre la compra de deuda. Cuándo reduce tu tasa de interés y cuándo es una trampa que alarga el pago por años.',
    date: '2027-01-20',
    category: 'Deudas',
    coverImage: '/blog/covers/consolidacion-de-deudas-cuando-conviene.png',
    readTime: '8 min',
  },
  {
    slug: 'hablar-de-dinero-con-hijos-ejemplo-ahorro',
    title: 'Cómo hablar de dinero con tus hijos: Enseñando el valor del trabajo y el ahorro con el ejemplo',
    description:
      'Estrategias prácticas por edades para inculcar mayordomía financiera, esfuerzo y gratitud en los niños y adolescentes sin crear temores.',
    date: '2027-01-15',
    category: 'Finanzas en pareja',
    coverImage: '/blog/covers/hablar-de-dinero-con-hijos-ejemplo-ahorro.png',
    readTime: '8 min',
  },
  {
    slug: 'regla-48-horas-evitar-compras-impulsivas',
    title: 'La regla de las 48 horas: El filtro de tiempo para evitar compras impulsivas',
    description:
      'Aprende a enfriar la dopamina del consumo inmediato. Cómo una simple pausa de dos días ahorra cientos de soles en compras innecesarias.',
    date: '2027-01-10',
    category: 'Salud financiera',
    coverImage: '/blog/covers/regla-48-horas-evitar-compras-impulsivas.png',
    readTime: '6 min',
  },
  {
    slug: 'cuesta-de-enero-estrategias-serenidad-orden',
    title: 'La cuesta de enero: Estrategias prácticas para empezar el año con serenidad y orden',
    description:
      'Cómo sobrellevar el mes más austero del año tras los gastos de diciembre. Menús económicos, desintoxicación de compras y control diario con ControlaT.',
    date: '2027-01-05',
    category: 'Presupuesto',
    coverImage: '/blog/covers/cuesta-de-enero-estrategias-serenidad-orden.png',
    readTime: '7 min',
  },
  {
    slug: 'propositos-financieros-ano-nuevo-plan-real',
    title: 'Propósitos financieros de Año Nuevo: Cómo pasar de las buenas intenciones a planes reales',
    description:
      'Descubre por qué el 90% de las resoluciones de Año Nuevo fracasan en febrero y cómo diseñar un sistema sostenible de metas financieras paso a paso.',
    date: '2026-12-31',
    category: 'Ahorro',
    coverImage: '/blog/covers/propositos-financieros-ano-nuevo-plan-real.png',
    readTime: '7 min',
  },
  {
    slug: 'cierre-ano-financiero-balance-aprender-errores',
    title: 'Cierre de año financiero: Cómo hacer un balance de tus números y aprender de los errores',
    description:
      'Una guía para auditar tus finanzas anuales con honestidad y sin culpa. Evalúa tu patrimonio neto, tus gastos mayores y prepárate para un nuevo comienzo.',
    date: '2026-12-26',
    category: 'Control de gastos',
    coverImage: '/blog/covers/cierre-ano-financiero-balance-aprender-errores.png',
    readTime: '8 min',
  },
  {
    slug: 'compras-fin-de-ano-presupuesto-regalos-cenas',
    title: 'Compras de fin de año con sabiduría: Cómo planificar regalos y cenas sin endeudarte',
    description:
      'Estrategias prácticas para disfrutar las fiestas de fin de año y cenas familiares cuidando tu dinero. Evita la resaca financiera de enero con anticipación.',
    date: '2026-12-21',
    category: 'Presupuesto',
    coverImage: '/blog/covers/compras-fin-de-ano-presupuesto-regalos-cenas.png',
    readTime: '7 min',
  },
  {
    slug: 'fondo-de-reserva-familiar-imprevistos-prudencia',
    title: 'Fondo de Reserva Familiar: Cómo calcular tu respaldo para imprevistos con prudencia',
    description:
      'Aprende a calcular el monto ideal de tu fondo de reserva familiar para proteger a tu hogar ante imprevistos laborales o médicos con sabiduría y previsión.',
    date: '2026-12-16',
    category: 'Salud financiera',
    coverImage: '/blog/covers/fondo-de-reserva-familiar-imprevistos-prudencia.png',
    readTime: '8 min',
  },
  {
    slug: 'ahorro-bimonetario-proteger-presupuesto-dolares',
    title: 'Ahorro bimonetario: Cómo proteger tu presupuesto y diversificar con prudencia',
    description:
      'Aprende a gestionar tus ingresos y ahorros en dos monedas (soles y dólares). Cómo cubrirte ante la inflación y fluctuaciones cambiarias con sensatez.',
    date: '2026-12-11',
    category: 'Ahorro',
    coverImage: '/blog/covers/ahorro-bimonetario-proteger-presupuesto-dolares.png',
    readTime: '7 min',
  },
  {
    slug: 'inteligencia-artificial-finanzas-personales-seguridad',
    title: 'Inteligencia Artificial y finanzas personales: Cómo aprovecharla cuidando siempre tu privacidad',
    description:
      'Aprende a utilizar la IA para clasificar gastos y presupuestar sin exponer tus datos bancarios ni contraseñas. Seguridad y privacidad ante todo.',
    date: '2026-12-06',
    category: 'Control de gastos',
    coverImage: '/blog/covers/inteligencia-artificial-finanzas-personales-seguridad.png',
    readTime: '7 min',
  },
  {
    slug: 'prestamos-e-inversiones-deuda-buena-vs-mala',
    title: 'Préstamos e inversiones: Cómo discernir entre un financiamiento productivo y una deuda innecesaria',
    description:
      'Aprende a diferenciar el endeudamiento productivo que genera valor futuro del consumo destructivo que drena tus ingresos. Claves de discernimiento financiero.',
    date: '2026-12-01',
    category: 'Salud financiera',
    coverImage: '/blog/covers/prestamos-e-inversiones-deuda-buena-vs-mala.png',
    readTime: '8 min',
  },
  {
    slug: 'presupuesto-semanal-como-organizar-gastos',
    title: 'El presupuesto semanal: Cómo organizar tus gastos para no quedarte sin liquidez a fin de mes',
    description:
      'Descubre cómo dividir tu presupuesto mensual en 4 semanas manejables. Controla el ritmo del gasto, evita quedarte corto y mantén la tranquilidad hasta el día de cobro.',
    date: '2026-11-26',
    category: 'Presupuesto',
    coverImage: '/blog/covers/presupuesto-semanal-como-organizar-gastos.png',
    readTime: '7 min',
  },
  {
    slug: 'gastos-ocultos-en-pareja-transparencia-confianza',
    title: 'Gastos ocultos en pareja: Cómo fortalecer la transparencia y la confianza mutua con el dinero',
    description:
      'Aprende a prevenir y superar los gastos no comunicados en el matrimonio o noviazgo. Construye transparencia, metas compartidas y acuerdos de libertad individual.',
    date: '2026-11-21',
    category: 'Finanzas en pareja',
    coverImage: '/blog/covers/gastos-ocultos-en-pareja-transparencia-confianza.png',
    readTime: '8 min',
  },
  {
    slug: 'metas-de-ahorro-smart-guia-financiera',
    title: 'Metas de Ahorro S.M.A.R.T.: Cómo planificar objetivos familiares con orden y claridad',
    description:
      'Aprende a definir metas financieras familiares con el método S.M.A.R.T. Transforma deseos difusos en planes concretos, medibles y alcanzables con ControlaT.',
    date: '2026-11-16',
    category: 'Ahorro',
    coverImage: '/blog/covers/metas-de-ahorro-smart-guia-financiera.png',
    readTime: '7 min',
  },
  {
    slug: 'metodo-avalancha-vs-bola-de-nieve-deudas',
    title: 'Avalancha vs. Bola de Nieve: Estrategias prácticas y ordenadas para salir de deudas',
    description:
      'Comparativa entre el método de la Bola de Nieve y la Avalancha. Aprende a liquidar deudas con victoria emocional o ahorro de intereses paso a paso.',
    date: '2026-11-11',
    category: 'Deudas',
    coverImage: '/blog/covers/metodo-avalancha-vs-bola-de-nieve-deudas.png',
    readTime: '8 min',
  },
  {
    slug: 'contentamiento-finanzas-evitar-inflacion-estilo-vida',
    title: 'Contentamiento y finanzas: Por qué gastamos más al ganar más y cómo mantener la sencillez',
    description:
      'Descubre cómo evitar la trampa de la inflación del estilo de vida (lifestyle creep). Aprende a cuidar tus aumentos de sueldo y vivir con contentamiento y sencillez.',
    date: '2026-11-06',
    category: 'Salud financiera',
    coverImage: '/blog/covers/contentamiento-finanzas-evitar-inflacion-estilo-vida.png',
    readTime: '7 min',
  },
  {
    slug: 'fugas-silenciosas-auditar-suscripciones',
    title: 'Fugas silenciosas de dinero: Cómo auditar tus suscripciones y servicios olvidados',
    description:
      'Aprende a auditar tus suscripciones y débitos automáticos. Identifica cobros fantasma, elimina apps inactivas y recupera tu liquidez mensual con ControlaT.',
    date: '2026-11-01',
    category: 'Control de gastos',
    coverImage: '/blog/covers/fugas-silenciosas-auditar-suscripciones.png',
    readTime: '6 min',
  },
  {
    slug: 'reto-de-las-52-semanas-ahorro-guia',
    title: 'El reto del ahorro de las 52 semanas: Guía paso a paso para cultivar el hábito del ahorro',
    description:
      'Aprende a aplicar el reto del ahorro de las 52 semanas paso a paso. Descubre cómo juntar dinero con micro-hábitos progresivos y automatizar tus metas en ControlaT.',
    date: '2026-10-27',
    category: 'Ahorro',
    coverImage: '/blog/covers/reto-de-las-52-semanas-ahorro-guia.png',
    readTime: '7 min',
  },
  {
    slug: 'como-dividir-gastos-en-pareja-sin-discutir',
    title: 'Cómo dividir los gastos en pareja sin discutir: Los 3 métodos más efectivos',
    description:
      'Aprende a dividir los gastos en pareja sin pelear por dinero. Descubre el método 50/50, el proporcional según sueldos y cómo proteger tu independencia financiera.',
    date: '2026-10-20',
    category: 'Finanzas en pareja',
    coverImage: '/blog/covers/como-dividir-gastos-en-pareja-sin-discutir.png',
    readTime: '7 min',
  },
  {
    slug: 'presupuesto-base-cero-metodo-guia-practica',
    title: 'Presupuesto Base Cero: El método para que cada sol o dólar tenga un propósito',
    description:
      'Aprende a aplicar el Presupuesto Base Cero paso a paso. Asigna una misión a cada ingreso, elimina los gastos fantasma y ahorra con disciplina en ControlaT.',
    date: '2026-10-12',
    category: 'Presupuesto',
    coverImage: '/blog/covers/presupuesto-base-cero-metodo-guia-practica.png',
    readTime: '8 min',
  },
  {
    slug: 'el-metodo-de-los-sobres-digitales',
    title: 'El método de los sobres digitales: Cómo presupuestar por categorías sin depender de efectivo',
    description:
      'Aprende a aplicar el método de los sobres digitales (cash stuffing moderno). Organiza tus ingresos por categorías, evita gastar de más y ahorra con ControlaT.',
    date: '2026-10-09',
    category: 'Presupuesto',
    coverImage: '/blog/covers/el-metodo-de-los-sobres-digitales.png',
    readTime: '7 min',
  },
  {
    slug: 'tarjeta-de-credito-como-usarla-sin-pagar-intereses',
    title: 'Tarjeta de crédito: Cómo usarla a tu favor sin pagar un centavo de intereses',
    description:
      'Aprende a usar tu tarjeta de crédito a tu favor sin pagar intereses. Descubre cómo dominar la fecha de corte, fecha de pago y evitar la trampa del pago mínimo.',
    date: '2026-09-27',
    category: 'Deudas',
    coverImage: '/blog/covers/tarjeta-de-credito-como-usarla-sin-pagar-intereses.png',
    readTime: '7 min',
  },
  {
    slug: 'la-regla-50-30-20-como-dividir-tu-sueldo',
    title: 'La Regla 50/30/20: Cómo dividir tu sueldo sin complicarte la vida',
    description:
      'Aprende a aplicar la regla 50/30/20 para organizar tus ingresos netos. Divide tus necesidades, gustos y ahorros con números reales y sin estrés.',
    date: '2026-09-24',
    category: 'Presupuesto',
    coverImage: '/blog/covers/la-regla-50-30-20-como-dividir-tu-sueldo.png',
    readTime: '6 min',
  },
  {
    slug: 'la-psicologia-del-gasto-por-que-compramos-lo-que-no-necesitamos',
    title: 'La psicología del gasto: Por qué compramos lo que no necesitamos',
    description:
      'Descubre las trampas mentales de las compras impulsivas y aprende 4 estrategias prácticas para frenar el gasto emocional y ganar salud financiera.',
    date: '2026-09-12',
    category: 'Salud financiera',
    coverImage: '/blog/covers/la-psicologia-del-gasto-por-que-compramos-lo-que-no-necesitamos.png',
    readTime: '6 min',
  },
  {
    slug: 'ahorro-inteligente-crear-fondo-emergencia',
    title: 'Ahorro inteligente: Cómo crear tu fondo de emergencia este año',
    description:
      'Descubre cómo crear tu fondo de emergencia paso a paso. Una guía práctica para calcular tu meta, elegir dónde guardarlo y ganar paz mental hoy.',
    date: '2026-06-22',
    category: 'Ahorro',
    coverImage: '/blog/covers/ahorro-inteligente-crear-fondo-emergencia.png',
    readTime: '6 min',
  },
  {
    slug: 'como-salir-de-deudas-rapido-metodo-bola-nieve',
    title: 'Cómo salir de deudas rápido: El método bola de nieve',
    description:
      'Aprende a usar el método de la bola de nieve para pagar deudas rápido. Paso a paso para liquidar saldos pequeños y ganar salud financiera sin agobios.',
    date: '2026-05-27',
    category: 'Deudas',
    coverImage: '/blog/covers/como-salir-de-deudas-rapido-metodo-bola-nieve.png',
    readTime: '6 min',
  },
  {
    slug: 'gastos-hormiga-deteccion-gastos-invisibles',
    title: 'Gastos hormiga: Cómo detectarlos antes de que vacíen tu cuenta',
    description:
      'Detecta y elimina los gastos hormiga que drenan tu presupuesto. Guía práctica para identificar gastos invisibles y mejorar tu ahorro mensual con ControlaT.',
    date: '2026-05-01',
    category: 'Salud financiera',
    coverImage: '/blog/covers/gastos-hormiga-deteccion-gastos-invisibles.png',
    readTime: '6 min',
  },
  {
    slug: 'regla-de-los-2-minutos-control-gastos',
    title: 'La regla de los 2 minutos: Cómo controlar tus gastos sin que sea una carga',
    description:
      'Aprende la regla de los 2 minutos para el control de gastos. Un hábito financiero rápido para registrar tus finanzas sin esfuerzo y mejorar tu salud financiera hoy.',
    date: '2026-04-21',
    category: 'Control de gastos',
    coverImage: '/blog/covers/regla-de-los-2-minutos-control-gastos.png',
    readTime: '5 min',
  },
  {
    slug: 'soles-y-dolares-presupuesto-multimoneda',
    title: 'Soles y Dólares: Cómo manejar un presupuesto multimoneda hoy',
    description:
      'Aprende a manejar un presupuesto multimoneda con soles, dólares y euros sin complicaciones. Guía para ahorristas que quieren orden hoy.',
    date: '2026-04-15',
    category: 'Salud financiera',
    coverImage: '/blog/covers/soles-y-dolares-presupuesto-multimoneda.png',
    readTime: '6 min',
  },
  {
    slug: 'en-que-gasto-mi-dinero',
    title: 'En qué gasto mi dinero: cómo saberlo sin adivinar',
    description:
      'Cómo saber en qué gastas el dinero: registro por categorías, control de gastos mensual y errores que impiden ver la foto real. Guía práctica en español.',
    date: '2026-03-27',
    category: 'Control de gastos',
    coverImage: '/blog/covers/en-que-gasto-mi-dinero.png',
    readTime: '7 min',
  },
  {
    slug: 'no-llegar-fin-de-mes-que-hacer',
    title: 'No llegar a fin de mes: qué hacer cuando el dinero no alcanza',
    description:
      'Qué hacer si no llegas a fin de mes: pasos prácticos para ordenar urgencias, registrar gastos, un recorte sostenible y cuándo pasar a metas de ahorro.',
    date: '2026-03-24',
    category: 'Salud financiera',
    coverImage: '/blog/covers/no-llegar-fin-de-mes-que-hacer.png',
    readTime: '6 min',
  },
  {
    slug: 'como-controlar-gastos',
    title: 'Cómo controlar tus gastos en 5 pasos (sin planilla complicada)',
    description: 'Llegar a fin de mes sin saber en qué se fue el dinero es común. Aprende 5 pasos simples para tener control sin Excel ni complicarte.',
    date: '2025-03-11',
    category: 'Control de gastos',
    coverImage: '/blog/covers/como-controlar-gastos.png',
    readTime: '5 min',
  },
  {
    slug: 'app-para-ahorrar-dinero',
    title: 'App para ahorrar dinero: cómo elegirla y usarla de verdad',
    description: 'Qué debe tener una app para ahorrar dinero, cómo usarla para que el ahorro sea real y errores que conviene evitar. Guía práctica en español.',
    date: '2025-03-16',
    category: 'Ahorro',
    coverImage: '/blog/covers/app-para-ahorrar-dinero.png',
    readTime: '6 min',
  },
  {
    slug: 'control-de-gastos-mensual',
    title: 'Control de gastos mensual: guía definitiva para no perder un peso',
    description:
      'Aprende a llevar un control de gastos mensual efectivo: categorías clave, cómo ajustar tu presupuesto y herramientas para no fallar en el intento.',
    date: '2026-04-01',
    category: 'Control de gastos',
    coverImage: '/blog/covers/control-de-gastos-mensual.png',
    readTime: '8 min',
  },
  {
    slug: 'el-fin-de-las-planillas-excel',
    title: 'El fin de las planillas: por qué en 2026 ya no se llevan los gastos en Excel',
    description:
      'Descubre por qué las hojas de cálculo son lentas y propensas a errores para tus finanzas personales en 2026 y cómo dar el salto a un control inteligente.',
    date: '2026-04-06',
    category: 'Salud financiera',
    coverImage: '/blog/covers/el-fin-de-las-planillas-excel.png',
    readTime: '7 min',
  },
  {
    slug: 'finanzas-en-pareja-control-gastos',
    title: 'Finanzas en pareja: Olvida el cuaderno compartido y sincroniza tu ahorro',
    description:
      'Control de gastos en pareja sin peleas: por qué el cuaderno compartido suele fallar y cómo la tecnología ayuda a sincronizar ahorros manteniendo tu privacidad.',
    date: '2026-04-10',
    category: 'Finanzas en pareja',
    coverImage: '/blog/covers/finanzas-en-pareja-control-gastos.png',
    readTime: '6 min',
  },
]

// Guardas de calidad para mantener el blog consistente al crecer.
const seenSlugs = new Set<string>()
for (const post of BLOG_POSTS) {
  if (seenSlugs.has(post.slug)) {
    throw new Error(`Slug duplicado en BLOG_POSTS: ${post.slug}`)
  }
  seenSlugs.add(post.slug)

  if (!BLOG_CATEGORIES.includes(post.category)) {
    throw new Error(`Categoría inválida en BLOG_POSTS: ${post.category}`)
  }
}

export function getPostBySlug(slug: string): BlogPostMeta | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug)
}

/** URL para `<img>` de portadas: evita caché obsoleto (navegador o SW) al añadir o cambiar un SVG. */
export function blogCoverSrc(post: BlogPostMeta): string {
  const sep = post.coverImage.includes('?') ? '&' : '?'
  return `${post.coverImage}${sep}v=${post.date}`
}
