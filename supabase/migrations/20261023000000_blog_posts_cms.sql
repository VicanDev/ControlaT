-- Migración: Sistema de Gestión Editorial y Auto-Publicación del Blog (ControlaT)
-- Fecha: 2026-10-23
-- Descripción:
-- 1. Tabla 'public.blog_posts' para controlar visibilidad, auto-publicación por fecha y switches de forzado/anulación manual.
-- 2. Políticas RLS para lectura pública de artículos publicados y administración total solo para is_admin = true.
-- 3. Sembrado inicial con los 18 artículos existentes y los 30 artículos programados nuevos (publicaciones cada 5 días).

CREATE TABLE IF NOT EXISTS public.blog_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    cover_image TEXT,
    read_time TEXT DEFAULT '5 min',
    publish_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'scheduled', 'draft')),
    is_force_published BOOLEAN NOT NULL DEFAULT false, -- El switch con 'superpoder': si es true, se muestra inmediatamente sin importar la fecha
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Comentarios explicativos de arquitectura
COMMENT ON TABLE public.blog_posts IS 'Catálogo y control de estados de publicación del Blog de ControlaT';
COMMENT ON COLUMN public.blog_posts.status IS 'Estado del artículo: published (en vivo), scheduled (auto-publicación por fecha), draft (oculto)';
COMMENT ON COLUMN public.blog_posts.is_force_published IS 'Superpoder de anulación manual desde el panel admin. Si es true, se publica antes de tiempo saltándose la fecha programada';

-- Habilitar RLS
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

-- 1. Política de lectura pública:
-- Cualquier visitante (anónimo o logueado) puede ver artículos que:
-- a) Tienen el switch de forzado activado (is_force_published = true), O
-- b) Tienen status = 'published', O
-- c) Tienen status = 'scheduled' y su fecha de publicación ya se cumplió (publish_date <= CURRENT_DATE).
DROP POLICY IF EXISTS "Public read blog posts" ON public.blog_posts;
CREATE POLICY "Public read blog posts"
ON public.blog_posts
FOR SELECT
TO public
USING (
    is_force_published = true 
    OR status = 'published'
    OR (status = 'scheduled' AND publish_date <= CURRENT_DATE)
);

-- 2. Política de administración total:
-- Solo administradores (public.profiles.is_admin = true) pueden ver todos los artículos (incluidos borradores y programados futuros) y modificarlos.
DROP POLICY IF EXISTS "Admins full blog posts access" ON public.blog_posts;
CREATE POLICY "Admins full blog posts access"
ON public.blog_posts
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
          AND profiles.is_admin = true
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
          AND profiles.is_admin = true
    )
);

-- Trigger para updated_at automático
CREATE OR REPLACE FUNCTION public.handle_blog_posts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_blog_posts_updated_at ON public.blog_posts;
CREATE TRIGGER trigger_blog_posts_updated_at
BEFORE UPDATE ON public.blog_posts
FOR EACH ROW
EXECUTE FUNCTION public.handle_blog_posts_updated_at();

-- Poblado de datos inicial: 18 Artículos ya completados (En vivo) + 30 Artículos nuevos programados (Cada 5 días)
INSERT INTO public.blog_posts (slug, title, description, category, cover_image, read_time, publish_date, status, is_force_published)
VALUES
    -- 18 Artículos existentes (En vivo)
    ('como-dividir-gastos-en-pareja-sin-discutir', 'Cómo dividir los gastos en pareja sin discutir: Los 3 métodos más efectivos', 'Aprende a dividir los gastos en pareja sin pelear por dinero. Descubre el método 50/50, el proporcional según sueldos y cómo proteger tu independencia financiera.', 'Finanzas en pareja', '/blog/covers/como-dividir-gastos-en-pareja-sin-discutir.png', '7 min', '2026-10-20', 'published', true),
    ('presupuesto-base-cero-metodo-guia-practica', 'Presupuesto Base Cero: El método para que cada sol o dólar tenga un propósito', 'Aprende a aplicar el Presupuesto Base Cero paso a paso. Asigna una misión a cada ingreso, elimina los gastos fantasma y ahorra con disciplina en ControlaT.', 'Presupuesto', '/blog/covers/presupuesto-base-cero-metodo-guia-practica.png', '8 min', '2026-10-12', 'published', true),
    ('el-metodo-de-los-sobres-digitales', 'El método de los sobres digitales: Cómo presupuestar por categorías sin depender de efectivo', 'Aprende a aplicar el método de los sobres digitales (cash stuffing moderno). Organiza tus ingresos por categorías, evita gastar de más y ahorra con ControlaT.', 'Presupuesto', '/blog/covers/el-metodo-de-los-sobres-digitales.png', '7 min', '2026-10-09', 'published', true),
    ('tarjeta-de-credito-como-usarla-sin-pagar-intereses', 'Tarjeta de crédito: Cómo usarla a tu favor sin pagar un centavo de intereses', 'Aprende a usar tu tarjeta de crédito a tu favor sin pagar intereses. Descubre cómo dominar la fecha de corte, fecha de pago y evitar la trampa del pago mínimo.', 'Deudas', '/blog/covers/tarjeta-de-credito-como-usarla-sin-pagar-intereses.png', '7 min', '2026-09-27', 'published', true),
    ('la-regla-50-30-20-como-dividir-tu-sueldo', 'La Regla 50/30/20: Cómo dividir tu sueldo sin complicarte la vida', 'Aprende a aplicar la regla 50/30/20 para organizar tus ingresos netos. Divide tus necesidades, gustos y ahorros con números reales y sin estrés.', 'Presupuesto', '/blog/covers/la-regla-50-30-20-como-dividir-tu-sueldo.png', '6 min', '2026-09-24', 'published', true),
    ('la-psicologia-del-gasto-por-que-compramos-lo-que-no-necesitamos', 'La psicología del gasto: Por qué compramos lo que no necesitamos', 'Descubre las trampas mentales de las compras impulsivas y aprende 4 estrategias prácticas para frenar el gasto emocional y ganar salud financiera.', 'Salud financiera', '/blog/covers/la-psicologia-del-gasto-por-que-compramos-lo-que-no-necesitamos.png', '6 min', '2026-09-12', 'published', true),
    ('ahorro-inteligente-crear-fondo-emergencia', 'Ahorro inteligente: Cómo crear tu fondo de emergencia este año', 'Descubre cómo crear tu fondo de emergencia paso a paso. Una guía práctica para calcular tu meta, elegir dónde guardarlo y ganar paz mental hoy.', 'Ahorro', '/blog/covers/ahorro-inteligente-crear-fondo-emergencia.png', '6 min', '2026-06-22', 'published', true),
    ('como-salir-de-deudas-rapido-metodo-bola-nieve', 'Cómo salir de deudas rápido: El método bola de nieve', 'Aprende a usar el método de la bola de nieve para pagar deudas rápido. Paso a paso para liquidar saldos pequeños y ganar salud financiera sin agobios.', 'Deudas', '/blog/covers/como-salir-de-deudas-rapido-metodo-bola-nieve.png', '6 min', '2026-05-27', 'published', true),
    ('gastos-hormiga-deteccion-gastos-invisibles', 'Gastos hormiga: Cómo detectarlos antes de que vacíen tu cuenta', 'Detecta y elimina los gastos hormiga que drenan tu presupuesto. Guía práctica para identificar gastos invisibles y mejorar tu ahorro mensual con ControlaT.', 'Salud financiera', '/blog/covers/gastos-hormiga-deteccion-gastos-invisibles.png', '6 min', '2026-05-01', 'published', true),
    ('regla-de-los-2-minutos-control-gastos', 'La regla de los 2 minutos: Cómo controlar tus gastos sin que sea una carga', 'Aprende la regla de los 2 minutos para el control de gastos. Un hábito financiero rápido para registrar tus finanzas sin esfuerzo y mejorar tu salud financiera hoy.', 'Control de gastos', '/blog/covers/regla-de-los-2-minutos-control-gastos.png', '5 min', '2026-04-21', 'published', true),
    ('soles-y-dolares-presupuesto-multimoneda', 'Soles y Dólares: Cómo manejar un presupuesto multimoneda hoy', 'Aprende a manejar un presupuesto multimoneda con soles, dólares y euros sin complicaciones. Guía para ahorristas que quieren orden hoy.', 'Salud financiera', '/blog/covers/soles-y-dolares-presupuesto-multimoneda.png', '6 min', '2026-04-15', 'published', true),
    ('en-que-gasto-mi-dinero', 'En qué gasto mi dinero: cómo saberlo sin adivinar', 'Cómo saber en qué gastas el dinero: registro por categorías, control de gastos mensual y errores que impiden ver la foto real. Guía práctica en español.', 'Control de gastos', '/blog/covers/en-que-gasto-mi-dinero.png', '7 min', '2026-03-27', 'published', true),
    ('no-llegar-fin-de-mes-que-hacer', 'No llegar a fin de mes: qué hacer cuando el dinero no alcanza', 'Qué hacer si no llegas a fin de mes: pasos prácticos para ordenar urgencias, registrar gastos, un recorte sostenible y cuándo pasar a metas de ahorro.', 'Salud financiera', '/blog/covers/no-llegar-fin-de-mes-que-hacer.png', '6 min', '2026-03-24', 'published', true),
    ('como-controlar-gastos', 'Cómo controlar tus gastos en 5 pasos (sin planilla complicada)', 'Llegar a fin de mes sin saber en qué se fue el dinero es común. Aprende 5 pasos simples para tener control sin Excel ni complicarte.', 'Control de gastos', '/blog/covers/como-controlar-gastos.png', '5 min', '2025-03-11', 'published', true),
    ('app-para-ahorrar-dinero', 'App para ahorrar dinero: cómo elegirla y usarla de verdad', 'Qué debe tener una app para ahorrar dinero, cómo usarla para que el ahorro sea real y errores que conviene evitar. Guía práctica en español.', 'Ahorro', '/blog/covers/app-para-ahorrar-dinero.png', '6 min', '2025-03-16', 'published', true),
    ('control-de-gastos-mensual', 'Control de gastos mensual: guía definitiva para no perder un peso', 'Aprende a llevar un control de gastos mensual efectivo: categorías clave, cómo ajustar tu presupuesto y herramientas para no fallar en el intento.', 'Control de gastos', '/blog/covers/control-de-gastos-mensual.png', '8 min', '2026-04-01', 'published', true),
    ('el-fin-de-las-planillas-excel', 'El fin de las planillas: por qué en 2026 ya no se llevan los gastos en Excel', 'Descubre por qué las hojas de cálculo son lentas y propensas a errores para tus finanzas personales en 2026 y cómo dar el salto a un control inteligente.', 'Salud financiera', '/blog/covers/el-fin-de-las-planillas-excel.png', '7 min', '2026-04-06', 'published', true),
    ('finanzas-en-pareja-control-gastos', 'Finanzas en pareja: Olvida el cuaderno compartido y sincroniza tu ahorro', 'Control de gastos en pareja sin peleas: por qué el cuaderno compartido suele fallar y cómo la tecnología ayuda a sincronizar ahorros manteniendo tu privacidad.', 'Finanzas en pareja', '/blog/covers/finanzas-en-pareja-control-gastos.png', '6 min', '2026-04-10', 'published', true),

    -- 30 Artículos NUEVOS Programados (Espaciados cada 5 días para auto-publicación)
    ('reto-de-las-52-semanas-ahorro-guia', 'El reto del ahorro de las 52 semanas: Guía paso a paso para cultivar el hábito del ahorro', 'Micro-ahorro progresivo, psicología del hábito y automatización de metas financieras paso a paso con constancia.', 'Ahorro', '/blog/covers/reto-de-las-52-semanas-ahorro-guia.png', '7 min', '2026-10-27', 'scheduled', false),
    ('fugas-silenciosas-auditar-suscripciones', 'Fugas silenciosas de dinero: Cómo auditar tus suscripciones y servicios olvidados', 'Detección de cobros recurrentes fantasma, apps olvidadas y optimización para blindar tus ahorros.', 'Control de gastos', '/blog/covers/fugas-silenciosas-auditar-suscripciones.png', '6 min', '2026-11-01', 'scheduled', false),
    ('contentamiento-finanzas-evitar-inflacion-estilo-vida', 'Contentamiento y finanzas: Por qué gastamos más al ganar más y cómo mantener la sencillez', 'La trampa del consumo por estatus, la tranquilidad de vivir bajo tus posibilidades y cómo cuidar los aumentos de sueldo.', 'Salud financiera', '/blog/covers/contentamiento-finanzas-evitar-inflacion-estilo-vida.png', '7 min', '2026-11-06', 'scheduled', false),
    ('metodo-avalancha-vs-bola-de-nieve-deudas', 'Avalancha vs. Bola de Nieve: Estrategias prácticas y ordenadas para salir de deudas', 'Comparativa entre liquidar deudas de mayor interés vs victorias psicológicas rápidas con orden.', 'Deudas', '/blog/covers/metodo-avalancha-vs-bola-de-nieve-deudas.png', '8 min', '2026-11-11', 'scheduled', false),
    ('metas-de-ahorro-smart-guia-financiera', 'Metas de Ahorro S.M.A.R.T.: Cómo planificar objetivos familiares con orden y claridad', 'Aprende a formular metas específicas, medibles y alcanzables para la casa, educación o viajes.', 'Ahorro', '/blog/covers/metas-de-ahorro-smart-guia-financiera.png', '7 min', '2026-11-16', 'scheduled', false),
    ('gastos-ocultos-en-pareja-transparencia-confianza', 'Gastos ocultos en pareja: Cómo fortalecer la transparencia y la confianza mutua con el dinero', 'Acuerdos de dinero en el hogar, comunicación sincera sin juicios y cómo evitar deudas secretas.', 'Finanzas en pareja', '/blog/covers/gastos-ocultos-en-pareja-transparencia-confianza.png', '7 min', '2026-11-21', 'scheduled', false),
    ('presupuesto-semanal-como-organizar-gastos', 'El presupuesto semanal: Cómo organizar tus gastos para no quedarte sin liquidez a fin de mes', 'La técnica para dividir el mes en 4 bloques manejables y evitar desbalances a mitad de quincena.', 'Presupuesto', '/blog/covers/presupuesto-semanal-como-organizar-gastos.png', '6 min', '2026-11-26', 'scheduled', false),
    ('prestamos-e-inversiones-deuda-buena-vs-mala', 'Préstamos e inversiones: Cómo discernir entre un financiamiento productivo y una deuda innecesaria', 'Aprende a evaluar créditos para educación o trabajo frente a compras impulsivas depreciables.', 'Salud financiera', '/blog/covers/prestamos-e-inversiones-deuda-buena-vs-mala.png', '6 min', '2026-12-01', 'scheduled', false),
    ('inteligencia-artificial-finanzas-personales-seguridad', 'Inteligencia Artificial y finanzas personales: Cómo aprovecharla cuidando siempre tu privacidad', 'Herramientas inteligentes para ordenar presupuestos sin compartir credenciales de banco ni exponer tus datos.', 'Control de gastos', '/blog/covers/inteligencia-artificial-finanzas-personales-seguridad.png', '7 min', '2026-12-06', 'scheduled', false),
    ('ahorro-bimonetario-proteger-presupuesto-dolares', 'Ahorro bimonetario: Cómo proteger tu presupuesto y diversificar con prudencia', 'Estrategias de equilibrio entre moneda local y dólares para afrontar la inflación en América Latina.', 'Ahorro', '/blog/covers/ahorro-bimonetario-proteger-presupuesto-dolares.png', '7 min', '2026-12-11', 'scheduled', false),
    ('fondo-de-reserva-familiar-imprevistos-prudencia', 'Fondo de Reserva Familiar: Cómo calcular tu respaldo para imprevistos con prudencia', 'Calcula cuántos meses de gastos básicos necesita tu familia como escudo ante emergencias médicas o laborales.', 'Salud financiera', '/blog/covers/fondo-de-reserva-familiar-imprevistos-prudencia.png', '8 min', '2026-12-16', 'scheduled', false),
    ('compras-fin-de-ano-presupuesto-regalos-cenas', 'Compras de fin de año con sabiduría: Cómo planificar regalos y cenas sin endeudarte', 'Guía para celebrar Navidad y Año Nuevo con generosidad, orden y sin resaca financiera en enero.', 'Presupuesto', '/blog/covers/compras-fin-de-ano-presupuesto-regalos-cenas.png', '6 min', '2026-12-21', 'scheduled', false),
    ('cierre-ano-financiero-balance-aprender-errores', 'Cierre de año financiero: Cómo hacer un balance de tus números y aprender de los errores', 'Revisión anual compasiva: logros alcanzados, gastos a corregir y preparación para el nuevo ciclo.', 'Control de gastos', '/blog/covers/cierre-ano-financiero-balance-aprender-errores.png', '7 min', '2026-12-26', 'scheduled', false),
    ('propositos-financieros-ano-nuevo-plan-real', 'Propósitos financieros de Año Nuevo: Cómo pasar de las buenas intenciones a planes reales', 'Convierte metas abstractas en hábitos automáticos y pequeños pasos diarios que no se abandonan en febrero.', 'Ahorro', '/blog/covers/propositos-financieros-ano-nuevo-plan-real.png', '6 min', '2026-12-31', 'scheduled', false),
    ('cuesta-de-enero-estrategias-serenidad-orden', 'La cuesta de enero: Estrategias prácticas para empezar el año con serenidad y orden', 'Cómo reorganizar los pagos prioritarios y estabilizar la economía del hogar tras los gastos festivos.', 'Presupuesto', '/blog/covers/cuesta-de-enero-estrategias-serenidad-orden.png', '6 min', '2027-01-05', 'scheduled', false),
    ('regla-48-horas-evitar-compras-impulsivas', 'La regla de las 48 horas: El filtro de tiempo para evitar compras impulsivas', 'Un sencillo hábito de pausa que te ahorra miles de soles en compras innecesarias guiadas por la emoción.', 'Salud financiera', '/blog/covers/regla-48-horas-evitar-compras-impulsivas.png', '5 min', '2027-01-10', 'scheduled', false),
    ('hablar-de-dinero-con-hijos-ejemplo-ahorro', 'Cómo hablar de dinero con tus hijos: Enseñando el valor del trabajo y el ahorro con el ejemplo', 'Educación financiera familiar positiva: desde la alcancía infantil hasta las primeras decisiones responsables.', 'Finanzas en pareja', '/blog/covers/hablar-de-dinero-con-hijos-ejemplo-ahorro.png', '7 min', '2027-01-15', 'scheduled', false),
    ('consolidacion-de-deudas-cuando-conviene', 'Consolidación de deudas: Cuándo conviene juntar tus pagos en un solo banco y cuándo no', 'Analiza tasas efectivas anuales (TCEA), comisiones ocultas y los riesgos de alargar plazos innecesariamente.', 'Deudas', '/blog/covers/consolidacion-de-deudas-cuando-conviene.png', '7 min', '2027-01-20', 'scheduled', false),
    ('menu-semanal-planificado-ahorro-supermercado', 'El menú semanal planificado: Cómo reducir el desperdicio de comida y ahorrar en el supermercado', 'El impacto de la lista de compras exacta en tu presupuesto familiar: menos comida a la basura, más ahorro.', 'Control de gastos', '/blog/covers/menu-semanal-planificado-ahorro-supermercado.png', '6 min', '2027-01-25', 'scheduled', false),
    ('ahorro-metas-educativas-estudios-hijos', 'Ahorro para metas educativas: Cómo planificar los estudios escolares o universitarios con anticipación', 'Estrategias de inversión y previsión familiar para asegurar la educación superior sin asfixias económicas.', 'Ahorro', '/blog/covers/ahorro-metas-educativas-estudios-hijos.png', '7 min', '2027-01-30', 'scheduled', false),
    ('peligro-cuotas-sin-intereses-tarjeta-credito', 'El peligro de las cuotas sin intereses mal administradas: Por qué se acumulan sin darte cuenta', 'La trampa del consumo fraccionado: cómo 5 compras pequeñas terminan armando una cuota mensual insostenible.', 'Salud financiera', '/blog/covers/peligro-cuotas-sin-intereses-tarjeta-credito.png', '6 min', '2027-02-04', 'scheduled', false),
    ('presupuesto-trabajadores-independientes-ingresos-variables', 'Presupuesto para trabajadores independientes: Cómo gestionar ingresos variables mes a mes', 'El método del sueldo fijo autoasignado y la cuenta amortiguadora para freelancers y emprendedores.', 'Presupuesto', '/blog/covers/presupuesto-trabajadores-independientes-ingresos-variables.png', '8 min', '2027-02-09', 'scheduled', false),
    ('celebraciones-y-finanzas-aniversarios-sin-deudas', 'Celebraciones y finanzas: Cómo festejar aniversarios y fechas especiales sin salirte de presupuesto', 'Ideas creativas para agasajar a quienes amas con experiencias memorables sin depender de deudas.', 'Finanzas en pareja', '/blog/covers/celebraciones-y-finanzas-aniversarios-sin-deudas.png', '6 min', '2027-02-14', 'scheduled', false),
    ('llamadas-de-cobranza-derechos-negociar-deudas', 'Qué hacer ante una llamada de cobranza: Conoce tus derechos y cómo negociar con calma', 'Cómo afrontar momentos difíciles de liquidez con honestidad, acuerdos realistas y sin dejarte intimidar.', 'Deudas', '/blog/covers/llamadas-de-cobranza-derechos-negociar-deudas.png', '7 min', '2027-02-19', 'scheduled', false),
    ('mantenimiento-preventivo-hogar-ahorro-invisible', 'Mantenimiento preventivo del hogar y auto: El ahorro invisible que evita gastos gigantes', 'Por qué cambiar un filtro o reparar una tubería a tiempo te ahorra el 80% de una reparación de emergencia.', 'Control de gastos', '/blog/covers/mantenimiento-preventivo-hogar-ahorro-invisible.png', '6 min', '2027-02-24', 'scheduled', false),
    ('microahorro-diario-pequenos-montos-habito', 'El microahorro diario: El poder de juntar monedas y pequeños montos que nadie nota', 'Cómo el efecto compuesto de apartar 3 o 5 soles diarios se transforma en un capital valioso a fin de año.', 'Ahorro', '/blog/covers/microahorro-diario-pequenos-montos-habito.png', '6 min', '2027-03-01', 'scheduled', false),
    ('proteger-familia-seguros-basicos-prevision', 'Cómo proteger a tu familia: La importancia de los seguros básicos y la previsión', 'Separar la especulación de la verdadera protección familiar: salud, vida y desastres imprevistos.', 'Salud financiera', '/blog/covers/proteger-familia-seguros-basicos-prevision.png', '7 min', '2027-03-06', 'scheduled', false),
    ('fondo-gastos-anuales-impuestos-seguros-matriculas', 'El fondo para gastos anuales: Cómo prepararte para impuestos, seguros y matrículas escolares', 'El truco de dividir gastos anuales entre 12 para que los meses de marzo o julio no te tomen por sorpresa.', 'Presupuesto', '/blog/covers/fondo-gastos-anuales-impuestos-seguros-matriculas.png', '6 min', '2027-03-11', 'scheduled', false),
    ('cuentas-bancarias-matrimonio-juntas-o-separadas', 'Cuentas bancarias en el matrimonio: ¿Juntas, separadas o modelo mixto? Guía de armonía', 'Pros y contras de cada sistema bancario familiar y cómo diseñar acuerdos donde ambos se sientan valorados.', 'Finanzas en pareja', '/blog/covers/cuentas-bancarias-matrimonio-juntas-o-separadas.png', '8 min', '2027-03-16', 'scheduled', false),
    ('auditoria-mensual-15-minutos-extractos-bancarios', 'Auditoría mensual de 15 minutos: Cómo revisar tus extractos bancarios y detectar cobros indebidos', 'Una rutina rápida para conciliar saldos, reclamar comisiones fantasmas y tener la mente tranquila.', 'Control de gastos', '/blog/covers/auditoria-mensual-15-minutos-extractos-bancarios.png', '6 min', '2027-03-21', 'scheduled', false)
ON CONFLICT (slug) DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    category = EXCLUDED.category,
    cover_image = EXCLUDED.cover_image,
    read_time = EXCLUDED.read_time,
    publish_date = EXCLUDED.publish_date,
    status = EXCLUDED.status,
    is_force_published = EXCLUDED.is_force_published;
