# Mitigaciones para cuelgues en Android TWA

## Problema conocido

La app ControlaT en Android (Trusted Web Activity / Play Store) puede colgarse o volverse no responsiva cuando el usuario la deja abierta sin interactuar durante unos segundos. Al presionar el botón de refresh (pull-to-refresh o actualizar), la app vuelve a responder.

Este comportamiento es un [problema conocido](https://github.com/GoogleChromeLabs/bubblewrap/issues/130) en TWAs: el WebView puede congelarse tras periodos de inactividad.

## Cambios implementados (v1.3.x+)

### 1. useRecurringPayments
- **Antes**: Chequeo de pagos recurrentes a los 5 segundos de abrir la app.
- **Ahora**: En móvil, se difiere a 30 segundos y se usa `requestIdleCallback` para ejecutar cuando el navegador esté en idle.
- **Motivo**: Evitar que el chequeo (DB + red) compita con la interacción inicial.

### 2. ProfileContext (visibility)
- **Antes**: `loadProfile` se ejecutaba inmediatamente al volver a la app (visibilitychange).
- **Ahora**: Debounce de 500ms para evitar múltiples fetches si el evento parpadea (comportamiento reportado en algunos TWAs).

### 3. ProtectedLayout
- **Antes**: Intervalo de inactividad cada 60s (120s en iOS).
- **Ahora**: En Android también 120s para reducir presión en el event loop.
- **OneSignal**: El prompt de notificaciones en Android se retrasa a 8s (antes 3s) para no bloquear el hilo principal al entrar.

## Workarounds para el usuario

Si la app sigue colgándose:
1. **Pull-to-refresh**: Arrastrar hacia abajo en la vista principal para refrescar.
2. **Minimizar y volver**: A veces recupera el foco.
3. **Cerrar y reabrir**: Último recurso.

## Posibles mejoras futuras

- Actualizar `android-browser-helper` si hay fixes en upstream.
- Evaluar migración a Capacitor si los problemas persisten (el proyecto ya tiene un módulo `android/` con Capacitor).
- Screen Wake Lock API (con precaución por batería).
