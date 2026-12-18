# 🚀 Roadmap y Estrategia ControlaT

Documento maestro de visión estratégica, roles de liderazgo y fases de desarrollo para **ControlaT**.

---

## 🏛️ Junta Directiva Virtual (Los 5 Roles Estratégicos)

### 1. 💼 El Director de Producto (CPO)
- **Lo que hacemos MUY BIEN:**
  - **Propuesta de valor diferencial:** Modo mancomunado (Joint Accounts) y análisis inteligente con Inteligencia Artificial. No es solo un anotador de gastos, es un copiloto financiero.
  - **Gestión de Costos de IA (Silent Tiering):** Lógica en `tierConfig.ts` para desactivar agentes pesados (`runway-guardian`, `data-sentinel`) a usuarios *Free*, protegiendo la rentabilidad de las APIs de IA.
- **Punto ciego / Por cuidar:**
  - **Feature Bloat (Sobrecarga de funciones):** Evitar abrumar al usuario nuevo con demasiadas opciones simultáneas. Modo Básico por defecto y Modo Experto progresivo.
  - **Período de prueba:** Ajustar períodos de prueba para optimizar la conversión temprana.

---

### 2. 🚀 El Director de Marketing y Crecimiento (CMO)
- **Lo que hacemos MUY BIEN:**
  - **Presencia Omnicanal:** Web sólida en React/Vite (`contro.lat`) para tráfico orgánico (SEO) y App Nativa Android (Google Play) para retención y uso diario.
  - **Efecto Red del Mancomunado:** Heredar beneficios Pro a la pareja es el principal motor de crecimiento orgánico (Growth Loop).
- **Punto ciego / Por cuidar:**
  - **Planes Anuales Atractivos:** Destacar el ahorro anual en `PricingPage.tsx` para maximizar el LTV (Lifetime Value).
  - **Viralidad Orgánica (Social Proof):** Tarjetas compartibles de logros en WhatsApp e Instagram Stories ("Logrado con ControlaT").

---

### 3. 🧑‍💻 El Director de Tecnología (CTO / Tech Lead)
- **Lo que hacemos MUY BIEN:**
  - **Stack Moderno y Escalable:** Supabase (PostgreSQL relacional) con Row Level Security (RLS) estricto y funciones RPC seguras.
  - **Doble Plataforma:** Frontend web en React 19 + TypeScript + TailwindCSS, y App Móvil en Kotlin Nativo + Jetpack Compose + Hilt.
- **Punto ciego / Por cuidar:**
  - **Mantenimiento en Paridad:** Mantener consistencia entre la App Web (`src/`) y la App Móvil Android (`app/`) sin duplicar deuda técnica.
  - **Higiene de Repositorio:** Mantener el repo libre de logs temporales o dumps de depuración.

---

### 4. 🎨 El Director de Diseño y UX (Diseñador Jefe)
- **Lo que hacemos MUY BIEN:**
  - **Estética Moderna y Cuidada:** Gradientes elegantes, modo oscuro premium, animaciones sutiles y micro-interacciones.
- **Punto ciego / Por cuidar:**
  - **Onboarding de 4 Pasos (El primer minuto mágico):** Guiar al usuario a registrar su primer gasto en menos de 10 segundos para experimentar el "Aha! moment" antes de mostrar herramientas complejas.

---

### 5. 📊 El Analista de Mercado (Competencia)
- **Frente a la competencia (Fintonic, Mobills, Monefy, Wallet):**
  - **Ventaja de ControlaT:** Privacidad real (sin venta de datos, sin anuncios intrusivos), cuentas mancomunadas reales adaptadas a LATAM/Perú (Soles/Dólares) e IA financiera proactiva integrada.
  - **Factor Clave:** Transmitir máxima confianza y seguridad ("Datos cifrados", "Sin publicidad", "Hecho en Perú para Latam").

---

## 🗺️ Fases del Plan de Acción (Master Roadmap)

### 🔴 FASE 1 — Confianza y Conversión (Impacto Inmediato)
- [x] **Mensajes de seguridad en Landing Web (`Landing.tsx`):**
  - Franja con 4 pilares: 🔒 Cifrado AES-256 · 🚫 Sin publicidad · 📤 Exporta tus datos · 🇵🇪 Hecho en Perú.
- [x] **Mensajes de seguridad en App Android:**
  - Sellos de confianza en login y onboarding.
- [x] **Plan Anual Visible (`PricingPage.tsx`):**
  - Destacado con badge de "Ahorras 35%" / Plan recomendado.
- [x] **Estructura de Planes:** Free, Pro, Pro+ y VIP.

---

### 🟠 FASE 2 — Experiencia de Usuario y Simplificación
- [x] **Micro-animaciones (Lottie):**
  - Confirmaciones al guardar gastos, desbloquear logros y bienvenida.
- [x] **Onboarding en 4 Pasos (Web + Android):**
  1. ¿Para qué usarás ControlaT?
  2. Añade tu primer gasto en 10 segundos.
  3. Tu primer análisis financiero instantáneo.
  4. ¿Tienes pareja? Invítala y compartan beneficios.
- [x] **Modo Básico vs. Modo Experto:**
  - Modo Básico: Vista General, Añadir Gasto, Presupuestos, Perfil.
  - Modo Experto: Impuestos, Deudas, Metas, Lista de Compras, Suscripciones, Calendario, Logros.
  - Compatible tanto con usuarios individuales como con parejas mancomunadas.

---

### 🟡 FASE 3 — Crecimiento y Viralidad (Próxima)
- [ ] **Botón "Compartir Logro":**
  - Generación de tarjetas visuales elegantes con gradientes oscuros para WhatsApp e Instagram Stories.
  - Marca de agua discreta: *"Logrado con ControlaT · contro.lat"*.
- [ ] **ASO (Optimización en Google Play Store):**
  - Descripción optimizada con palabras clave locales de finanzas en Perú y Latinoamérica.
  - Capturas de pantalla actualizadas con las funciones principales.
- [ ] **Marketing Playbook (`MARKETING_PLAYBOOK.md`):**
  - Plantillas de mensajes y copies para grupos de Facebook, WhatsApp y comunidades financieras.

---

### 🟢 FASE 4 — Inteligencia Artificial Sin Costo Operativo
- [x] **Silent Tiering de IA:** Agentes pesados reservados para planes Pro.
- [ ] **Gemini Nano On-Device en Android:**
  - Categorización automática local usando el hardware del celular (sin costo de API en dispositivos compatibles).
- [ ] **Notification Listener (Detección de Pagos en Celular):**
  - Detección opcional y consentida de alertas bancarias / billeteras (Yape, PLIN, BCP, Interbank, BBVA) con confirmación en un toque.

---

### 🔵 FASE 5 — Canales de Comunicación para Registro Rápido
- [ ] **Bot de Telegram:**
  - Registro de gastos por mensaje de texto o audio vía Telegram Bot API ($0 costo operativo).
- [ ] **Bot de WhatsApp (Meta Business API):**
  - Registro conversacional por WhatsApp para usuarios VIP.

---

### ⚫ FASE 6 — Infraestructura y Automatización (DevOps)
- [x] **Base de Datos y RLS:** Supabase + PostgreSQL + pg_cron para automatizaciones.
- [ ] **Analítica de Producto (PostHog):**
  - Medición de embudos de conversión y retención respetando la privacidad.
- [ ] **Firebase Remote Config:**
  - Ajuste dinámico de textos, promociones y flags sin reinstalar la app.
- [ ] **GitHub Actions (CI/CD):**
  - Compilación automática y despliegue del bundle `.aab` firmado a Google Play Console.

---

### 🟣 FASE 7 — Expansión de Plataforma (Futuro)
- [ ] **Kotlin Multiplatform (KMP):**
  - Compartir la lógica de negocio y repositorios entre Android y una futura app de iOS.
- [ ] **Builds en la Nube para iOS (Expo EAS / CI):**
  - Compilación para Apple App Store desde entornos en la nube sin necesidad inmediata de una Mac física.

---

## 🛡️ Principios y Reglas de Oro
1. **Doble Plataforma Separada:** La App Web (`src/`) y la App Android (`app/`) son desarrollos independientes con paridad funcional.
2. **Seguridad Financiera y Privacidad:** Las finanzas personales de la pareja son de solo lectura; nadie puede disponer ni editar el dinero del otro.
3. **Offline-First:** La app móvil funciona al 100% sin internet y sincroniza fluidamente al reconectar.
