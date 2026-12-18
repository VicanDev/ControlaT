# 🏗️ Documentación de Arquitectura Técnica

**Proyecto:** ControlaT
**Estado:** Producción

---

## 1. Visión General de la Arquitectura
El sistema sigue una arquitectura **Serverless con Cliente Pesado (Thick Client)**. La lógica de presentación y estado reside en el cliente (SPA/PWA), mientras que la persistencia, autenticación y lógica de negocio compleja se delegan a servicios gestionados (BaaS).

### Diagrama de Alto Nivel
```mermaid
graph TD
    Client[Cliente Web (React/Vite)] -->|HTTPS/JSON| EdgeNet[Supabase Edge Network]
    EdgeNet -->|Auth| Auth[Supabase Auth (GoTrue)]
    EdgeNet -->|Data| DB[(PostgreSQL Database)]
    EdgeNet -->|Function| Functions[Edge Functions (Deno)]
    
    Functions -->|API Call| Gemini[Google AI Gemini API]
    
    subgraph "Capa de Datos"
        DB --> Storage[Storage (Buckets)]
        DB --> Realtime[Realtime Engine]
    end
```

---

## 2. Stack Tecnológico Detallado

| Componente | Tecnología | Razón de la Elección |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite | Rendimiento, tipado estático y ecosistema robusto. |
| **UI Library** | Tailwind CSS, Lucide Icons | Desarrollo rápido y diseño consistente. |
| **State Mgmt** | React Context API | Suficiente para la complejidad actual sin overhead de Redux. |
| **Backend** | Supabase (PostgreSQL) | Escalabilidad, RLS nativo, Auth integrado. |
| **Server Logic** | Edge Functions (Deno) | Baja latencia, ejecución cerca del usuario. |
| **AI Model** | Gemini Pro 1.5 | Capacidad de contexto larga (1M tokens) y coste/eficiencia. |

---

## 3. Modelo de Datos (Core Schema)

### Tablas Críticas
*   **users (auth.users):** Gestionada internamente por Supabase.
*   **profiles (public):** Extensión de datos de usuario.
    *   `id` (PK, FK): Vinculado a auth.users.
    *   `is_premium`: Flag de monetización.
    *   `ai_quota`: Límite de uso de IA (Rate Limiting).
*   **transactions:** Libro mayor de movimientos.
    *   `amount`: Decimal (precisión monetaria).
    *   `category_id`: FK a tabla categories.
    *   Indexación: Índices compuestos en `(user_id, date)` para reporting rápido.

---

## 4. Seguridad y Compliance

### 4.1. Row Level Security (RLS)
Todas las tablas tienen RLS habilitado.
*   **Política SELECT:** `auth.uid() == user_id`
*   **Política INSERT:** `auth.uid() == user_id`
*   Esto garantiza aislamiento total de datos a nivel de motor de base de datos, imposible de saltar desde el frontend.

### 4.2. Gestión de Secretos
*   Las claves de API (Gemini, Supabase Service Role) se inyectan solo en tiempo de ejecución en el servidor (Edge Functions).
*   El cliente solo posee la `ANON_KEY`, que tiene permisos restringidos.

---
*Para detalles de despliegue, ver `MANUAL_DE_OPERACIONES.md`.*
