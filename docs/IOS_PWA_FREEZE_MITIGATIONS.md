# Mitigaciones para cuelgues en iPhone (PWA Safari)

## Por qué no es como un juego nativo

Los juegos en la tienda son **apps nativas** (código compilado, motor propio). ControlaT en iPhone es una **PWA**: Safari + WebKit + Service Worker (Workbox + OneSignal). Apple limita lo que puede hacer una PWA y hay **bugs conocidos** en WebKit cuando la PWA vuelve de segundo plano ([bug 211018](https://bugs.webkit.org/show_bug.cgi?id=211018)).

## Comportamiento esperado con las mitigaciones

1. **Sin trabajo pesado al volver** (`ProfileContext`, `usePageFocus`, `useUserActivity` en iOS no disparan fetches al `visibilitychange`).

2. **Recarga automática** (`useIOSPWABackgroundResume`): si la PWA estuvo **en segundo plano ≥ 2,5 s** (otra app, pantalla bloqueada, multitarea), al volver se hace `location.reload()` para recuperar un estado sano — equivalente a pulsar refresh sin que el usuario lo haga.

3. **Panel Transacciones** (ruta `/transactions`):
   - `useTransactions`: `refetchOnWindowFocus: false` para no refetch al volver que deja la lista en loading.
   - `useTransactionsRealtime`: en iOS no invalida caché mientras la app está en `hidden`; debounce de ~350 ms en eventos realtime para no saturar el hilo.
   - `Transactions.tsx`: lectura de `tx_moods` en `localStorage` diferida al siguiente tick en iOS; al volver a `visible`, `virtualizer.measure()` para la lista virtualizada.
   - **Scroll único**: la lista virtualizada usa como `getScrollElement` el `<main id="app-main-scroll">` de `AppLayout` (no un `div` interno con `height: 78vh` + `overflow-y-auto`), para evitar **scroll anidado** en móvil (gestos que compiten entre el contenedor de página y el de la lista).

4. **Panel Cuentas y Tarjetas** (ruta `/accounts`):
   - `useAccounts`: ya tenía `refetchOnWindowFocus: false`.
   - `useAccountProfiles` (`useJointAccount.ts`): `refetchOnWindowFocus: false` en las dos queries (ids familia + perfiles).
   - `Accounts.tsx`: invalidación diferida al montar en iOS con `setTimeout(400)` y sin `requestIdleCallback`; no invalida si `visibility === 'hidden'`; al volver a `visible` con una cuenta seleccionada, se vuelven a cargar los movimientos de esa cuenta.
   - **Modal Transferir** (`AccountTransferModal.tsx`): en iOS, al volver a `visible` con el modal abierto se vuelve a llamar `getAccounts()` para refrescar saldos y listas.
   - **Formulario nueva cuenta** (`AccountForm`): solo estado local y envío; no hay lógica extra de foco; se beneficia de las mitigaciones globales y de la recarga automática de la PWA si el fallo fue general.

5. **Panel Deudas y Préstamos** (ruta `/debts`):
   - `useDebts` y `useSubscriptions` (`useDebtsAndSubscriptions.ts`): `refetchOnWindowFocus: false` para no refetch al volver que dispare spinners o listas colgadas.
   - **`Debts.tsx`**: `syncDebts` en segundo plano con `setTimeout` en iOS (no `requestIdleCallback` apretado); no ejecuta sync si `visibility === 'hidden'`; invalidación diferida de `['debts']` al montar (400 ms en iOS, idle en desktop); al volver a `visible`, `loadDebts(true)` silencioso; con modal de historial abierto, `getPaymentHistory` al volver.
   - **`DebtPaymentModal`**: igual que Transferir — con modal abierto, al `visibilitychange` → `visible` se vuelve a cargar cuentas/saldos.
   - **`DebtPurposeModal`**: con modal abierto en iOS, al volver se invalida `['accounts']` para que los saldos del impacto coincidan.
   - **`AccountSelector`**: usado en el alta/edición de deuda; refs para `value`/`onChange` estables; `loadAccounts` en iOS al volver a `visible` (coherente con `useAccounts` sin refetch al foco).
   - **`UpcomingPayments`** (widget en Vista General): carga inicial con `setTimeout` en iOS; al volver a `visible`, recalcula cuotas urgentes.

6. **Panel Calendario** (ruta `/calendar`):
   - Query **`['events']`** (`Calendar.tsx`): `refetchOnWindowFocus: false`, `staleTime` / `gcTime` y `retry` alineados con el resto de queries.
   - **Al montar**: invalidación diferida de `events`, `transactions`, `debts`, `subscriptions` (400 ms en iOS con guard de `hidden`; idle en desktop) para que el calendario combine datos frescos sin bloquear el primer paint.
   - **iOS al volver a `visible`**: misma invalidación para refrescar deudas/suscripciones/transacciones/eventos sin depender del foco de ventana.
   - **`useDebts` / `useSubscriptions` / `useTransactions`**: ya tenían `refetchOnWindowFocus: false`.
   - **Scroll al panel de detalle** al elegir día: en iOS `scrollIntoView` con `behavior: 'auto'` en lugar de `smooth` para evitar tirones en WebKit.
   - Modal **Nueva transacción** usa `TransactionForm` + `AccountSelector` (mitigaciones de cuentas / selector ya aplicadas).

7. **Panel Pagos Recurrentes** (ruta `/subscriptions`):
   - `useSubscriptions` (`useDebtsAndSubscriptions.ts`): ya tenía `refetchOnWindowFocus: false`.
   - **`Subscriptions.tsx`**: `loadSubscriptions` con modo **silencioso** al volver de segundo plano (sin spinner completo); invalidación diferida de `['subscriptions']` al montar (400 ms en iOS, guard `hidden`; idle en desktop); al `visibilitychange` → `visible` en iOS, `loadSubscriptions(true)`.
   - **`SubscriptionForm`**: `loadCategories` con `useCallback`; en iOS, al volver a `visible` se vuelven a cargar categorías (útil si el usuario abrió “Gestionar categorías” o cambió de app con el modal abierto).

8. **Panel Recordatorios** (ruta `/recordatorios`):
   - **`useReminders`**: `refetchOnWindowFocus: false`, `staleTime` / `gcTime`, `retry: 2` (mismo criterio que deudas/suscripciones).
   - **`Recordatorios.tsx`**: invalidación diferida de `['reminders']` al montar (400 ms en iOS, guard `hidden`; idle en desktop); en iOS, al `visibilitychange` → `visible`, invalidación para refrescar la lista.
   - Modal de alta/edición: solo estado local y mutaciones; se beneficia de las mitigaciones globales y de la invalidación al volver.

9. **Panel Reportes** (ruta `/reports`):
   - **`useReportsData`**: dos queries (`['reports', …]` y `['reports-prev', …]`); ambas con **`refetchOnWindowFocus: false`** y **`retry: 2`** para no disparar dos refetches al volver a la PWA ni dejar gráficos/listas en estado raro.
   - **`Reports.tsx`**: invalidación diferida de **`reports`** y **`reports-prev`** al montar (400 ms en iOS, guard `hidden`; idle en desktop); en iOS, al `visibilitychange` → `visible`, invalidación de ambas claves.
   - **`useAccounts`**: ya tenía `refetchOnWindowFocus: false` (filtros multimoneda).

10. **Panel Presupuestos** (ruta `/budgets`):
    - **`useBudgets`**: query `['budgets', yyyy-MM]` con **`refetchOnWindowFocus: false`** y **`retry: 2`**; el gasto real sigue viniendo de **`useTransactionsByMonth`** (ya sin refetch al foco).
    - **`Budgets.tsx`**: invalidación diferida de **`budgets`** y **`transactions`** al montar (400 ms en iOS, guard `hidden`; idle en desktop); en iOS, al `visibilitychange` → `visible`, misma invalidación para recalcular límites y **spent**.
    - **`useTransactionsRealtime`**: sin cambios (mitigaciones realtime ya documentadas en Transacciones).
    - **`BudgetForm`**: `loadCategories` con `useCallback`; en iOS, al volver a `visible` se recargan categorías (mismo criterio que Pagos recurrentes).

11. **Panel Impuestos / Centro Tributario** (ruta `/taxes`):
    - **`TaxCenter.tsx`**: la lista del mes usa **`transactionService.getTransactionsByMonth`** (estado local, no `useQuery`); **`loadData`** con **`useCallback`** y modo **silencioso** al volver de segundo plano en iOS.
    - **Al montar**: invalidación diferida de **`['transactions']`** para alinear caché global (400 ms en iOS, guard `hidden`; idle en desktop).
    - **iOS al volver a `visible`**: **`loadData(true)`** sin spinner completo.
    - Modal **editar** con **`TransactionForm`**: se beneficia de **`AccountSelector`** y mitigaciones globales.

12. **Panel Metas** (ruta `/goals`):
    - **`Goals.tsx`**: **`fetchGoals`** y **`fetchData`** con **`useCallback`**; modo **silencioso** en **`fetchGoals(true)`** al volver de segundo plano; carga de cuentas/categorías con **`setTimeout`** en iOS en lugar de solo `requestIdleCallback` apretado.
    - **Al montar**: invalidación diferida de **`transactions`**, **`accounts`**, **`goals`** (400 ms en iOS, guard `hidden`; idle en desktop), junto con la lógica de **`openCreateModal`** desde navegación.
    - **iOS al volver a `visible`**: **`fetchGoals(true)`** + **`fetchData()`**; con **modal de detalle** abierto, **`getGoalLogs`** al volver.
    - **`GoalWithdrawModal`**: igual que modales de transferencia/pago — con modal abierto, al `visibilitychange` → `visible` se vuelve a cargar cuentas.

13. **Panel Eventos** (ruta `/events`):
    - **`Events.tsx`**: **`loadEvents`** con **`useCallback`** y modo silencioso al volver; invalidación diferida de **`['events']`** al montar (400 ms en iOS, guard `hidden`; idle en desktop); en iOS, **`loadEvents(true)`** al volver a `visible` (lista local + alineación con Calendario / queries).
    - **`EventDetailsModal`**: **`loadData`** con **`useCallback`** (`event` + `rates`); en iOS, con el modal abierto, refresco al volver a `visible`.
    - **`EventCard`**: **`loadStats`** con **`useCallback`**; en iOS, cada tarjeta recalcula gastos al volver (misma API que el detalle).
    - **`EventForm`**: solo estado local; sin fetch al abrir.

14. **Panel Logros y Niveles** (ruta `/achievements`):
    - **`Achievements.tsx`**: depende de **`useTransactions({ limit: 2000 })`** (ya con `refetchOnWindowFocus: false`); invalidación diferida de **`['transactions']`** al montar (400 ms en iOS, guard `hidden`; idle en desktop); en iOS, al `visibilitychange` → `visible`, invalidación para recalcular XP y progreso de medallas.
    - **`DailyQuests`**: en iOS, inicialización de misiones (lectura/escritura de **`localStorage`**) diferida con **`setTimeout(0)`** para no bloquear el primer paint.
    - Bóveda / AP en **`localStorage`**: sin cambio estructural; el panel se beneficia sobre todo del refresco de transacciones.

15. **Panel Lista de Compras** (ruta `/shopping`):
    - **`useShoppingList` / `useShoppingItems`**: queries **`['shopping-lists']`** y **`['shopping-items']`** con **`refetchOnWindowFocus: false`** y **`retry: 2`** para no refetch al volver ni listas colgadas.
    - **`ShoppingList.tsx`**: invalidación diferida de ambas claves al montar (400 ms en iOS, guard `hidden`; idle en desktop); en iOS, al `visibilitychange` → `visible`, misma invalidación.
    - **`ShoppingMode`**: **`loadCategories`** con **`useCallback`**; en iOS, al volver a `visible` se recargan categorías (al convertir ítems a gasto).
    - **`ConvertToExpenseModal`**: recibe categorías del padre; sin fetch propio.

16. **Botones flotantes globales** (`AppLayout`: FAB, referidos, chat):
    - **`AppLayout`**: el botón flotante de **referidos** no usa **`animate-bounce`** en iOS (menos animación continua).
    - **`FloatingActionMenu`**: en iOS se **omiten** el borde con **spin** continuo y el **pulse** del halo (menos carga en compositor); el botón `+` y el menú siguen igual.
    - **`ChatAssistant`**: **`loadData`** con **`useCallback`**; al abrir el panel, carga de transacciones/deudas/presupuestos/suscripciones **diferida** (400 ms en iOS con guard `hidden`; idle en desktop); en iOS, al **`visibilitychange` → `visible`** con el chat abierto se vuelve a **`loadData`**; **`scrollIntoView`** usa **`behavior: 'auto'`** en iOS en lugar de `smooth`.
    - **`ReferralModal`**: **`getSummary`** diferido al abrir (mismo criterio); en iOS, al volver a `visible` con el modal abierto se refresca el resumen **sin** forzar el spinner completo.

17. **Panel Cuenta Mancomunada** (ruta `/joint-account`):
    - **`useJointAccount`**: todas las queries (**`account-members`**, **`my-memberships`**, **`is-member`**, **`my-invitations`**, **`received-invitations`**, **`invitation`** por token, **`account-family-ids`** / **`account-profiles`**) con **`refetchOnWindowFocus: false`**; **`retry: 2`** salvo **`useInvitationByToken`** (sigue **`retry: false`**).
    - **`JointAccountSettings.tsx`** (solo si **`isPremium`**): invalidación diferida al montar de miembros, invitaciones enviadas/recibidas y familia/perfiles (400 ms en iOS, guard `hidden`; idle en desktop); en iOS, al **`visibilitychange` → `visible`**, misma invalidación.
    - **`InvitationsPanel`**: icono sin **`animate-bounce`** en iOS (menos animación continua).

18. **Centro de Ayuda** (ruta `/help`):
    - Sin **`useQuery`** en la página; el riesgo principal es **Framer Motion** (layout + **`AnimatePresence`** en guías y FAQ).
    - **`reduceMotion`**: **`useChartAnimationsDisabled()`** **o** **`isIOS()`** → cabecera sin animación de entrada; **guías** y **FAQ** con **`div`** y expansión estática (sin **`layout`** / animación de altura); sin **`AnimatePresence`** en la lista de FAQ.
    - **Reiniciar tour**: en iOS, trabajo tras el **`confirm`** diferido con **`setTimeout(0)`**; **`reload`** con **250 ms** en lugar de 100 ms para dar margen a la navegación.

## Caso límite: congelado con la app “visible”

Si la UI se congela **sin** que hayas cambiado de app (solo dejaste el teléfono encima con la PWA al frente), a veces `visibility` sigue siendo `visible` y **no** podemos recargar automáticamente. Ahí el workaround sigue siendo pull-to-refresh o cambiar de app 3 segundos y volver.

## Mejoras futuras

- App nativa en App Store (cuando haya presupuesto para la cuenta de desarrollador).
- Seguir actualizando iOS; Apple corrige WebKit con el tiempo.
