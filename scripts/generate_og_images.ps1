[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseApprovedVerbs', '')]
param()

Add-Type -AssemblyName System.Drawing

$width = 1200
$height = 630

# Helper to create rounded rectangle path
function Get-RoundedRectanglePath([System.Drawing.RectangleF]$rect, [float]$radius) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $diameter = $radius * 2.0
    
  $arc = New-Object System.Drawing.RectangleF($rect.X, $rect.Y, $diameter, $diameter)
  $path.AddArc($arc, 180, 90)
    
  $arc.X = $rect.Right - $diameter
  $path.AddArc($arc, 270, 90)
    
  $arc.Y = $rect.Bottom - $diameter
  $path.AddArc($arc, 0, 90)
    
  $arc.X = $rect.Left
  $path.AddArc($arc, 90, 90)
    
  $path.CloseFigure()
  return $path
}

# Helper to convert hex color
function ConvertFrom-HexColor([string]$hex) {
  return [System.Drawing.ColorTranslator]::FromHtml($hex)
}

# Load Logo if exists
$logoPath = Join-Path $PSScriptRoot "..\public\controlat-logo.png"
$logoImg = $null
if (Test-Path $logoPath) {
  $logoImg = [System.Drawing.Image]::FromFile($logoPath)
}

# Output directories
$publicDir = Join-Path $PSScriptRoot "..\public"
$coversDir = Join-Path $publicDir "blog\covers"
if (-not (Test-Path $coversDir)) {
  New-Item -ItemType Directory -Force -Path $coversDir | Out-Null
}

# 1. Generate Master Open Graph Image (public/og-image.png)
function New-MasterOgImage() {
  $bmp = New-Object System.Drawing.Bitmap($width, $height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

  # Dark background gradient
  $bgRect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $bgRect,
    [System.Drawing.Color]::FromArgb(2, 6, 23), # slate-950
    [System.Drawing.Color]::FromArgb(6, 30, 36), # dark emerald-tinted slate
    45.0
  )
  $g.FillRectangle($bgBrush, $bgRect)
  $bgBrush.Dispose()

  # Subtle inner border
  $borderRect = New-Object System.Drawing.RectangleF(30, 30, 1140, 570)
  $borderPath = Get-RoundedRectanglePath $borderRect 20.0
  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 255, 255, 255), 2.0)
  $g.DrawPath($borderPen, $borderPath)
  $borderPen.Dispose()
  $borderPath.Dispose()

  # Draw Logo
  if ($logoImg) {
    $g.DrawImage($logoImg, 70, 65, 58, 58)
  }

  # Brand Title
  $brandFont = New-Object System.Drawing.Font("Segoe UI", 26, [System.Drawing.FontStyle]::Bold)
  $brandBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.DrawString("ControlaT", $brandFont, $brandBrush, 140, 70)
  $brandFont.Dispose()
  $brandBrush.Dispose()

  # Brand Sub-label
  $subFont = New-Object System.Drawing.Font("Segoe UI", 16, [System.Drawing.FontStyle]::Bold)
  $subBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(16, 185, 129)) # Emerald
  $g.DrawString("· contro.lat", $subFont, $subBrush, 305.0, 80.0)
  $subFont.Dispose()
  $subBrush.Dispose()

  # Top Tag Pill
  $tagRect = New-Object System.Drawing.RectangleF(70, 155, 340, 38)
  $tagPath = Get-RoundedRectanglePath $tagRect 19.0
  $tagBgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(40, 16, 185, 129))
  $tagPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(16, 185, 129), 2.0)
  $g.FillPath($tagBgBrush, $tagPath)
  $g.DrawPath($tagPen, $tagPath)
  $tagBgBrush.Dispose()
  $tagPen.Dispose()
  $tagPath.Dispose()

  $tagFont = New-Object System.Drawing.Font("Segoe UI", 12, [System.Drawing.FontStyle]::Bold)
  $tagTextBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(52, 211, 153))
  $g.DrawString("FINANZAS PERSONALES CON IA", $tagFont, $tagTextBrush, 92, 164)
  $tagFont.Dispose()
  $tagTextBrush.Dispose()

  # Main Heading
  $titleFont = New-Object System.Drawing.Font("Segoe UI", 36, [System.Drawing.FontStyle]::Bold)
  $titleBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $titleRect = New-Object System.Drawing.RectangleF(70, 220, 760, 160)
  $format = New-Object System.Drawing.StringFormat
  $format.LineAlignment = [System.Drawing.StringAlignment]::Near
  $g.DrawString("Toma el control real de tu dinero sin complicaciones", $titleFont, $titleBrush, $titleRect, $format)
  $titleFont.Dispose()
  $titleBrush.Dispose()

  # Subtitle
  $descFont = New-Object System.Drawing.Font("Segoe UI", 18, [System.Drawing.FontStyle]::Regular)
  $descBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(148, 163, 184)) # Slate-400
  $descRect = New-Object System.Drawing.RectangleF(70, 380, 760, 90)
  $g.DrawString("Registra gastos por voz o WhatsApp, proyecta tus ahorros y gestiona presupuestos solo o en pareja.", $descFont, $descBrush, $descRect, $format)
  $descFont.Dispose()
  $descBrush.Dispose()

  # Feature Badges on Bottom
  $features = @("Registro por Voz", "Vía WhatsApp", "Modo Pareja", "100% Privado")
  $fx = 70.0
  $fFont = New-Object System.Drawing.Font("Segoe UI", 12, [System.Drawing.FontStyle]::Bold)
  $fBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(226, 232, 240))
  foreach ($feat in $features) {
    $size = $g.MeasureString($feat, $fFont)
    $fRect = New-Object System.Drawing.RectangleF($fx, 500, ($size.Width + 30), 40)
    $fPath = Get-RoundedRectanglePath $fRect 10.0
    $fBgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(25, 255, 255, 255))
    $fPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(50, 255, 255, 255), 1.0)
    $g.FillPath($fBgBrush, $fPath)
    $g.DrawPath($fPen, $fPath)
    $g.DrawString($feat, $fFont, $fBrush, ($fx + 15), 510)
    $fx += $size.Width + 44
    $fBgBrush.Dispose()
    $fPen.Dispose()
    $fPath.Dispose()
  }
  $fFont.Dispose()
  $fBrush.Dispose()

  # Right Showcase Card
  $cardRect = New-Object System.Drawing.RectangleF(870, 140, 250, 400)
  $cardPath = Get-RoundedRectanglePath $cardRect 24.0
  $cardBgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(230, 15, 23, 42)) # Slate-900
  $cardPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(16, 185, 129), 2.0)
  $g.FillPath($cardBgBrush, $cardPath)
  $g.DrawPath($cardPen, $cardPath)
  $cardBgBrush.Dispose()
  $cardPen.Dispose()
  $cardPath.Dispose()

  # Card Content
  $cardCenterFormat = New-Object System.Drawing.StringFormat
  $cardCenterFormat.Alignment = [System.Drawing.StringAlignment]::Center

  $cTitleFont = New-Object System.Drawing.Font("Segoe UI", 18, [System.Drawing.FontStyle]::Bold)
  $cWhiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.DrawString("Tu Asistente", $cTitleFont, $cWhiteBrush, 995, 220, $cardCenterFormat)
  $g.DrawString("Financiero", $cTitleFont, $cWhiteBrush, 995, 255, $cardCenterFormat)
  $cTitleFont.Dispose()

  $cDescFont = New-Object System.Drawing.Font("Segoe UI", 12, [System.Drawing.FontStyle]::Regular)
  $cDescBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(56, 189, 248)) # Sky-400
  $g.DrawString("Disponible en Web y", $cDescFont, $cDescBrush, 995, 330, $cardCenterFormat)
  $g.DrawString("Google Play Store", $cDescFont, $cDescBrush, 995, 355, $cardCenterFormat)
  $cDescFont.Dispose()
  $cDescBrush.Dispose()

  # Button inside Card
  $btnRect = New-Object System.Drawing.RectangleF(915, 420, 160, 44)
  $btnPath = Get-RoundedRectanglePath $btnRect 12.0
  $btnBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(16, 185, 129))
  $g.FillPath($btnBrush, $btnPath)
  $btnFont = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
  $btnTextBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(2, 44, 34))
  $g.DrawString("Pruébalo Gratis", $btnFont, $btnTextBrush, 995, 431, $cardCenterFormat)
  $btnFont.Dispose()
  $btnTextBrush.Dispose()
  $btnBrush.Dispose()
  $btnPath.Dispose()

  # Save
  $outPath = Join-Path $publicDir "og-image.png"
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output "Generated master OG image: $outPath"
}

# 2. Generate Blog Post Covers
$posts = @(
  @{
    slug     = "auditoria-mensual-15-minutos-extractos-bancarios"
    title    = "Auditoría mensual de 15 minutos: Revisa tus extractos y detecta cobros indebidos"
    category = "Control de gastos"
    color    = "#06B6D4"
    subtitle = "Comisiones ocultas, membresías no deseadas y cargos duplicados bajo la lupa mensual"
  },
  @{
    slug     = "cuentas-bancarias-matrimonio-juntas-o-separadas"
    title    = "Cuentas bancarias en el matrimonio: ¿Juntas, separadas o modelo mixto?"
    category = "Finanzas en pareja"
    color    = "#F43F5E"
    subtitle = "Guía de armonía para definir la mejor estructura bancaria según la etapa de tu hogar"
  },
  @{
    slug     = "fondo-gastos-anuales-impuestos-seguros-matriculas"
    title    = "El fondo para gastos anuales: Prepárate para impuestos, seguros y matrículas"
    category = "Presupuesto"
    color    = "#8B5CF6"
    subtitle = "Provisiona mes a mes los compromisos de gran impacto anual y elimina los sobresaltos"
  },
  @{
    slug     = "proteger-familia-seguros-basicos-prevision"
    title    = "Cómo proteger a tu familia: La importancia de los seguros básicos y la previsión"
    category = "Salud financiera"
    color    = "#06B6D4"
    subtitle = "Salud, vida y bienes esenciales: distingue entre cobertura indispensable y pólizas innecesarias"
  },
  @{
    slug     = "microahorro-diario-pequenos-montos-habito"
    title    = "El microahorro diario: El poder de juntar monedas y pequeños montos que nadie nota"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Redondeo, alcancías y transferencias mínimas que construyen un capital sólido sin esfuerzo"
  },
  @{
    slug     = "mantenimiento-preventivo-hogar-ahorro-invisible"
    title    = "Mantenimiento preventivo del hogar y auto: El ahorro invisible que evita gastos gigantes"
    category = "Control de gastos"
    color    = "#06B6D4"
    subtitle = "Pequeñas revisiones técnicas periódicas que evitan averías críticas y reparaciones desorbitadas"
  },
  @{
    slug     = "llamadas-de-cobranza-derechos-negociar-deudas"
    title    = "Qué hacer ante una llamada de cobranza: Derechos y cómo negociar con calma"
    category = "Deudas"
    color    = "#F43F5E"
    subtitle = "Mantén la serenidad, conoce el marco legal y aprende a reestructurar saldos de forma realista"
  },
  @{
    slug     = "celebraciones-y-finanzas-aniversarios-sin-deudas"
    title    = "Celebraciones y finanzas: Cómo festejar aniversarios y fechas especiales sin deudas"
    category = "Finanzas en pareja"
    color    = "#F43F5E"
    subtitle = "Planificación con amor, detalles con propósito y presupuestos compartidos sin estrés"
  },
  @{
    slug     = "presupuesto-trabajadores-independientes-ingresos-variables"
    title    = "Presupuesto para independientes: Cómo gestionar ingresos variables"
    category = "Presupuesto"
    color    = "#8B5CF6"
    subtitle = "El sueldo fijo artificial, el colchón amortiguador y la separación de cuentas para freelancers"
  },
  @{
    slug     = "peligro-cuotas-sin-intereses-tarjeta-credito"
    title    = "El peligro de las cuotas sin intereses: Por qué se acumulan sin darte cuenta"
    category = "Salud financiera"
    color    = "#06B6D4"
    subtitle = "La trampa de la cuota chiquita, seguro de desgravamen y la regla del 10% para no asfixiar tu sueldo"
  },
  @{
    slug     = "ahorro-metas-educativas-estudios-hijos"
    title    = "Ahorro para metas educativas: Planifica los estudios de tus hijos"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Fondo escolar anual, ahorro universitario y cómo proteger el futuro de tus hijos con orden"
  },
  @{
    slug     = "menu-semanal-planificado-ahorro-supermercado"
    title    = "El menú semanal planificado: Reduce desperdicios y ahorra en comida"
    category = "Control de gastos"
    color    = "#06B6D4"
    subtitle = "Alacena primero, cenas temáticas y la cena salvavidas para ahorrar hasta 30% mensual"
  },
  @{
    slug     = "consolidacion-de-deudas-cuando-conviene"
    title    = "Consolidación de deudas: Cuándo conviene juntar tus pagos y cuándo no"
    category = "Deudas"
    color    = "#F43F5E"
    subtitle = "La verdad sobre la compra de deuda: compara la TCEA, evita la trampa del plazo y salda cuentas"
  },
  @{
    slug     = "hablar-de-dinero-con-hijos-ejemplo-ahorro"
    title    = "Cómo hablar de dinero con tus hijos: Enseña ahorro con el ejemplo"
    category = "Finanzas en pareja"
    color    = "#F43F5E"
    subtitle = "Mayordomía por etapas: los 3 frascos, necesidad vs deseo y el valor sagrado del trabajo"
  },
  @{
    slug     = "regla-48-horas-evitar-compras-impulsivas"
    title    = "La regla de las 48 horas: El filtro para frenar compras impulsivas"
    category = "Salud financiera"
    color    = "#06B6D4"
    subtitle = "Enfría la dopamina del consumo, calcula el precio en horas de trabajo y ahorra con serenidad"
  },
  @{
    slug     = "cuesta-de-enero-estrategias-serenidad-orden"
    title    = "La cuesta de enero: Estrategias para empezar el año con serenidad y orden"
    category = "Presupuesto"
    color    = "#8B5CF6"
    subtitle = "Austeridad inteligente, cocina de despensa y presupuesto semanal para superar el mes"
  },
  @{
    slug     = "propositos-financieros-ano-nuevo-plan-real"
    title    = "Propósitos de Año Nuevo: De las buenas intenciones a planes reales"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Por qué fracasan las metas en febrero y cómo diseñar un sistema sostenible paso a paso"
  },
  @{
    slug     = "cierre-ano-financiero-balance-aprender-errores"
    title    = "Cierre de año financiero: Audita tus números y aprende de los errores"
    category = "Control de gastos"
    color    = "#06B6D4"
    subtitle = "Patrimonio neto, autopsia de gastos y cómo empezar el nuevo año sin culpas"
  },
  @{
    slug     = "compras-fin-de-ano-presupuesto-regalos-cenas"
    title    = "Compras de fin de año: Planifica regalos y cenas sin endeudarte"
    category = "Presupuesto"
    color    = "#8B5CF6"
    subtitle = "Disfruta las fiestas con generosidad, protege tu aguinaldo y evita la resaca de enero"
  },
  @{
    slug     = "fondo-de-reserva-familiar-imprevistos-prudencia"
    title    = "Fondo de Reserva Familiar: Calcula tu respaldo con prudencia"
    category = "Salud financiera"
    color    = "#06B6D4"
    subtitle = "De 3 a 6 meses de gastos básicos: previsión, seguridad y orden para blindar a tu hogar"
  },
  @{
    slug     = "ahorro-bimonetario-proteger-presupuesto-dolares"
    title    = "Ahorro bimonetario: Cómo proteger tu presupuesto y diversificar"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Soles y dólares con prudencia: evita el descalce cambiario y protege tu poder de compra"
  },
  @{
    slug     = "inteligencia-artificial-finanzas-personales-seguridad"
    title    = "Inteligencia Artificial y finanzas: Cómo usarla cuidando tu privacidad"
    category = "Control de gastos"
    color    = "#06B6D4"
    subtitle = "Patrones de gasto, presupuestos y menús económicos sin exponer jamás tus cuentas bancarias"
  },
  @{
    slug     = "prestamos-e-inversiones-deuda-buena-vs-mala"
    title    = "Préstamos e inversiones: Cómo discernir entre deuda productiva e innecesaria"
    category = "Salud financiera"
    color    = "#06B6D4"
    subtitle = "Apalancamiento prudente vs consumo destructivo: claves prácticas para cuidar tu patrimonio"
  },
  @{
    slug     = "presupuesto-semanal-como-organizar-gastos"
    title    = "El presupuesto semanal: Cómo organizar tus gastos para no quedarte sin liquidez"
    category = "Presupuesto"
    color    = "#8B5CF6"
    subtitle = "Divide el mes en 4 semanas manejables, cuida tu ritmo de consumo y mantén la tranquilidad"
  },
  @{
    slug     = "gastos-ocultos-en-pareja-transparencia-confianza"
    title    = "Gastos ocultos en pareja: Cómo fortalecer la transparencia y la confianza mutua"
    category = "Finanzas en pareja"
    color    = "#F43F5E"
    subtitle = "Diálogo sin reproches, acuerdos de autonomía y cómo construir un proyecto de vida en común"
  },
  @{
    slug     = "metas-de-ahorro-smart-guia-financiera"
    title    = "Metas de Ahorro S.M.A.R.T.: Planifica objetivos con orden y claridad"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Específicas, medibles y con fecha: cómo transformar deseos en logros familiares reales"
  },
  @{
    slug     = "metodo-avalancha-vs-bola-de-nieve-deudas"
    title    = "Avalancha vs. Bola de Nieve: Estrategias para salir de deudas"
    category = "Deudas"
    color    = "#F43F5E"
    subtitle = "Matemática vs psicología: cómo liquidar tus préstamos con orden y tranquilidad"
  },
  @{
    slug     = "contentamiento-finanzas-evitar-inflacion-estilo-vida"
    title    = "Contentamiento y finanzas: Por qué gastamos más al ganar más"
    category = "Salud financiera"
    color    = "#06B6D4"
    subtitle = "Cómo evitar la trampa del estatus, cuidar tus aumentos y mantener la sencillez"
  },
  @{
    slug     = "fugas-silenciosas-auditar-suscripciones"
    title    = "Fugas silenciosas de dinero: Cómo auditar suscripciones olvidadas"
    category = "Control de gastos"
    color    = "#06B6D4"
    subtitle = "Detección de cobros recurrentes fantasma, apps inactivas y optimización del gasto"
  },
  @{
    slug     = "reto-de-las-52-semanas-ahorro-guia"
    title    = "El reto del ahorro de las 52 semanas: Cultiva el hábito paso a paso"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Micro-ahorro progresivo, constancia y automatización de metas sin frustración"
  },
  @{
    slug     = "como-dividir-gastos-en-pareja-sin-discutir"
    title    = "Cómo dividir gastos en pareja sin discutir: Los 3 métodos más efectivos"
    category = "Finanzas en pareja"
    color    = "#F43F5E"
    subtitle = "50/50 vs Proporcional vs Fondo Común: finanzas compartidas sin perder tu libertad"
  },
  @{
    slug     = "presupuesto-base-cero-metodo-guia-practica"
    title    = "Presupuesto Base Cero: Dale un propósito a cada sol o dólar"
    category = "Presupuesto"
    color    = "#10B981"
    subtitle = "Zero-Based Budgeting: planifica tus ingresos, elimina gastos fantasma y ahorra con disciplina"
  },
  @{
    slug     = "el-metodo-de-los-sobres-digitales"
    title    = "El método de los sobres digitales: Cómo presupuestar por categorías"
    category = "Presupuesto"
    color    = "#8B5CF6"
    subtitle = "Cash stuffing moderno: organiza tus ingresos y evita gastar de más sin efectivo"
  },
  @{
    slug     = "tarjeta-de-credito-como-usarla-sin-pagar-intereses"
    title    = "Tarjeta de crédito: Cómo usarla a tu favor sin pagar intereses"
    category = "Deudas"
    color    = "#F43F5E"
    subtitle = "Fecha de corte, fecha de pago y cómo evitar la trampa del pago mínimo"
  },
  @{
    slug     = "la-regla-50-30-20-como-dividir-tu-sueldo"
    title    = "La Regla 50/30/20: Cómo dividir tu sueldo sin complicarte"
    category = "Presupuesto"
    color    = "#8B5CF6"
    subtitle = "50% Necesidades · 30% Gustos · 20% Ahorro e Inversión"
  },
  @{
    slug     = "la-psicologia-del-gasto-por-que-compramos-lo-que-no-necesitamos"
    title    = "La psicología del gasto: Por qué compramos lo que no necesitamos"
    category = "Salud financiera"
    color    = "#06B6D4"
    subtitle = "Compras impulsivas, trampas mentales y 4 hábitos de control"
  },
  @{
    slug     = "ahorro-inteligente-crear-fondo-emergencia"
    title    = "Ahorro inteligente: Cómo crear tu fondo de emergencia este año"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Calcula tu meta, protege tu tranquilidad y crea tu colchón financiero"
  },
  @{
    slug     = "como-salir-de-deudas-rapido-metodo-bola-nieve"
    title    = "Cómo salir de deudas rápido: El método bola de nieve"
    category = "Deudas"
    color    = "#F43F5E"
    subtitle = "Estrategia paso a paso para liquidar saldos y ganar libertad financiera"
  },
  @{
    slug     = "gastos-hormiga-deteccion-gastos-invisibles"
    title    = "Gastos hormiga: Cómo detectarlos antes de que vacíen tu cuenta"
    category = "Salud financiera"
    color    = "#F59E0B"
    subtitle = "Identifica las fugas diarias de dinero que drenan tu presupuesto mensual"
  },
  @{
    slug     = "regla-de-los-2-minutos-control-gastos"
    title    = "La regla de los 2 minutos: Controla tus gastos sin que sea una carga"
    category = "Control de gastos"
    color    = "#3B82F6"
    subtitle = "El hábito financiero diario para registrar movimientos en segundos"
  },
  @{
    slug     = "soles-y-dolares-presupuesto-multimoneda"
    title    = "Soles y Dólares: Cómo manejar un presupuesto multimoneda hoy"
    category = "Salud financiera"
    color    = "#14B8A6"
    subtitle = "Guía práctica para registrar y ordenar finanzas en múltiples divisas"
  },
  @{
    slug     = "en-que-gasto-mi-dinero"
    title    = "En qué gasto mi dinero: Cómo saberlo con exactitud sin adivinar"
    category = "Control de gastos"
    color    = "#6366F1"
    subtitle = "Categorización inteligente y la fotografía real de tu economía mensual"
  },
  @{
    slug     = "no-llegar-fin-de-mes-que-hacer"
    title    = "No llegar a fin de mes: Qué hacer cuando el dinero no alcanza"
    category = "Salud financiera"
    color    = "#EF4444"
    subtitle = "Plan de acción: priorizar gastos urgentes, recorte y recuperación"
  },
  @{
    slug     = "como-controlar-gastos"
    title    = "Cómo controlar tus gastos en 5 pasos (sin planilla complicada)"
    category = "Control de gastos"
    color    = "#0EA5E9"
    subtitle = "Deja atrás los dolores de cabeza de Excel y toma el control de tu dinero"
  },
  @{
    slug     = "app-para-ahorrar-dinero"
    title    = "App para ahorrar dinero: Cómo elegirla y usarla de verdad"
    category = "Ahorro"
    color    = "#10B981"
    subtitle = "Lo que debe tener una app moderna para convertir el ahorro en un hábito real"
  },
  @{
    slug     = "control-de-gastos-mensual"
    title    = "Control de gastos mensual: Guía definitiva para no perder un peso"
    category = "Control de gastos"
    color    = "#8B5CF6"
    subtitle = "Ajusta tu presupuesto, define límites claros y no falles en el intento"
  },
  @{
    slug     = "el-fin-de-las-planillas-excel"
    title    = "El fin de las planillas: Por qué en 2026 ya no se llevan gastos en Excel"
    category = "Salud financiera"
    color    = "#EC4899"
    subtitle = "La evolución al registro por voz, IA y automatización financiera"
  },
  @{
    slug     = "finanzas-en-pareja-control-gastos"
    title    = "Finanzas en pareja: Olvida el cuaderno compartido y sincroniza tu ahorro"
    category = "Finanzas en pareja"
    color    = "#F43F5E"
    subtitle = "Cuentas claras sin discusiones: presupuesto conjunto con total privacidad"
  }
)

function New-BlogOgImage($post) {
  $bmp = New-Object System.Drawing.Bitmap($width, $height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

  $accentColor = ConvertFrom-HexColor $post.color

  # Dark background gradient
  $bgRect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $bgRect,
    [System.Drawing.Color]::FromArgb(2, 6, 23),
    [System.Drawing.Color]::FromArgb(8, 20, 36),
    45.0
  )
  $g.FillRectangle($bgBrush, $bgRect)
  $bgBrush.Dispose()

  # Subtle inner border
  $borderRect = New-Object System.Drawing.RectangleF(30, 30, 1140, 570)
  $borderPath = Get-RoundedRectanglePath $borderRect 20.0
  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 255, 255, 255), 2.0)
  $g.DrawPath($borderPen, $borderPath)
  $borderPen.Dispose()
  $borderPath.Dispose()

  # Draw Logo
  if ($logoImg) {
    $g.DrawImage($logoImg, 70, 65, 52, 52)
  }

  # Brand Title
  $brandFont = New-Object System.Drawing.Font("Segoe UI", 24, [System.Drawing.FontStyle]::Bold)
  $brandBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.DrawString("ControlaT", $brandFont, $brandBrush, 134, 70)
  $brandFont.Dispose()
  $brandBrush.Dispose()

  # Brand Sub-label
  $subFont = New-Object System.Drawing.Font("Segoe UI", 15, [System.Drawing.FontStyle]::Regular)
  $subBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(148, 163, 184))
  $g.DrawString("· Blog Financiero", $subFont, $subBrush, 285.0, 78.0)
  $subFont.Dispose()
  $subBrush.Dispose()

  # Category Tag Pill
  $tagFont = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
  $catText = $post.category.ToUpper()
  $tagSize = $g.MeasureString($catText, $tagFont)
  $tagW = $tagSize.Width + 36.0
  $tagRect = New-Object System.Drawing.RectangleF(70, 150, $tagW, 38)
  $tagPath = Get-RoundedRectanglePath $tagRect 19.0
  $tagBgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(45, $accentColor.R, $accentColor.G, $accentColor.B))
  $tagPen = New-Object System.Drawing.Pen($accentColor, 2.0)
  $g.FillPath($tagBgBrush, $tagPath)
  $g.DrawPath($tagPen, $tagPath)
  $tagTextBrush = New-Object System.Drawing.SolidBrush($accentColor)
  $g.DrawString($catText, $tagFont, $tagTextBrush, 88, 158)
    
  $tagBgBrush.Dispose()
  $tagPen.Dispose()
  $tagTextBrush.Dispose()
  $tagPath.Dispose()
  $tagFont.Dispose()

  # Article Title (Large Wrapped Text)
  $titleFont = New-Object System.Drawing.Font("Segoe UI", 32, [System.Drawing.FontStyle]::Bold)
  $titleBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $titleRect = New-Object System.Drawing.RectangleF(70, 215, 780, 160)
  $format = New-Object System.Drawing.StringFormat
  $format.LineAlignment = [System.Drawing.StringAlignment]::Near
  $g.DrawString($post.title, $titleFont, $titleBrush, $titleRect, $format)
  $titleFont.Dispose()
  $titleBrush.Dispose()

  # Subtitle / Summary
  $descFont = New-Object System.Drawing.Font("Segoe UI", 18, [System.Drawing.FontStyle]::Regular)
  $descBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(148, 163, 184))
  $descRect = New-Object System.Drawing.RectangleF(70, 390, 780, 80)
  $g.DrawString($post.subtitle, $descFont, $descBrush, $descRect, $format)
  $descFont.Dispose()
  $descBrush.Dispose()

  # Bottom Link Bar
  $linkRect = New-Object System.Drawing.RectangleF(70, 495, 780, 50)
  $linkPath = Get-RoundedRectanglePath $linkRect 12.0
  $linkBgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(25, 255, 255, 255))
  $g.FillPath($linkBgBrush, $linkPath)
  $linkFont = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)
  $linkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(56, 189, 248))
  $g.DrawString("Leer artículo completo en contro.lat/blog  ->", $linkFont, $linkBrush, 95.0, 508.0)
  $linkFont.Dispose()
  $linkBrush.Dispose()
  $linkBgBrush.Dispose()
  $linkPath.Dispose()

  # Right Feature Card
  $cardRect = New-Object System.Drawing.RectangleF(890, 135, 230, 410)
  $cardPath = Get-RoundedRectanglePath $cardRect 24.0
  $cardBgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(230, 15, 23, 42))
  $cardPen = New-Object System.Drawing.Pen($accentColor, 2.0)
  $g.FillPath($cardBgBrush, $cardPath)
  $g.DrawPath($cardPen, $cardPath)
  $cardBgBrush.Dispose()
  $cardPen.Dispose()
  $cardPath.Dispose()

  # Right Card Text
  $centerFormat = New-Object System.Drawing.StringFormat
  $centerFormat.Alignment = [System.Drawing.StringAlignment]::Center

  $rcCategoryFont = New-Object System.Drawing.Font("Segoe UI", 17, [System.Drawing.FontStyle]::Bold)
  $rcWhiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.DrawString($post.category, $rcCategoryFont, $rcWhiteBrush, 1005, 230, $centerFormat)
  $rcCategoryFont.Dispose()
  $rcWhiteBrush.Dispose()

  $rcSubFont = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Regular)
  $rcMutedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(148, 163, 184))
  $g.DrawString("Guía Práctica", $rcSubFont, $rcMutedBrush, 1005, 275, $centerFormat)
  $rcSubFont.Dispose()
  $rcMutedBrush.Dispose()

  # Badge button inside right card
  $rBtnRect = New-Object System.Drawing.RectangleF(925, 440, 160, 42)
  $rBtnPath = Get-RoundedRectanglePath $rBtnRect 10.0
  $rBtnBrush = New-Object System.Drawing.SolidBrush($accentColor)
  $g.FillPath($rBtnBrush, $rBtnPath)
  $rBtnFont = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
  $rBtnTextBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.DrawString("ControlaT", $rBtnFont, $rBtnTextBrush, 1005, 450, $centerFormat)
    
  $rBtnFont.Dispose()
  $rBtnTextBrush.Dispose()
  $rBtnBrush.Dispose()
  $rBtnPath.Dispose()

  # Save Blog Cover PNG
  $outPath = Join-Path $coversDir "$($post.slug).png"
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output "Generated blog cover: $($post.slug).png"
}

# Run Generation
New-MasterOgImage

foreach ($p in $posts) {
  New-BlogOgImage $p
}

if ($logoImg) {
  $logoImg.Dispose()
}

Write-Output "ALL_OG_IMAGES_GENERATED_SUCCESSFULLY"
