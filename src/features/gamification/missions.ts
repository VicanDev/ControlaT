import type { Mission } from './types'

export const START_DATE = new Date('2026-02-10T00:00:00')
export const END_DATE = new Date('2026-02-18T23:59:59') // Ends Feb 18

export const DAILY_MISSIONS: Mission[] = [
    // DAY 1: Feb 10 - El Despertar
    {
        id: 'd1_m1',
        day: 1,
        title: 'Registra 3 Gastos',
        description: 'Toca el botón "+" y registra 3 salidas de dinero diferentes.',
        targetAction: 'ADD_EXPENSE',
        countRequired: 3,
        xp: 100,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd1_m2',
        day: 1,
        title: 'Crea 2 Categorías',
        description: 'Dentro de "Añadir Transacción" (+), ve al final de las categorías y toca el botón "NUEVA"',
        targetAction: 'CREATE_CATEGORY',
        countRequired: 2,
        xp: 150,
        isCompleted: false,
        progress: 0
    },

    // DAY 2: Nuevo Ingreso
    {
        id: 'd2_m1',
        day: 2,
        title: 'Nuevo Ingreso',
        description: 'Registra un ingreso para sumar saldo a tus cuentas.',
        targetAction: 'ADD_INCOME',
        countRequired: 1,
        xp: 150,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd2_m2',
        day: 2,
        title: 'Auditor Financiero',
        description: 'Busca 2 gastos antiguos, tócalos y edita algún detalle.',
        targetAction: 'EDIT_TRANSACTION',
        countRequired: 2,
        xp: 100,
        isCompleted: false,
        progress: 0
    },

    // DAY 3: Feb 12 - El Ahorrador
    {
        id: 'd3_m1',
        day: 3,
        title: 'Visionario',
        description: 'Ve a "Metas" y crea 2 objetivos de ahorro (ej. "Viaje" o "Laptop").',
        targetAction: 'CREATE_GOAL',
        countRequired: 2,
        xp: 150,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd3_m2',
        day: 3,
        title: 'Primeros Pasos',
        description: 'Entra a una Meta y usa "Agregar Dinero" 2 veces para sumar ahorros.',
        targetAction: 'ADD_SAVINGS',
        countRequired: 2,
        xp: 100,
        isCompleted: false,
        progress: 0
    },

    // DAY 4: Feb 13 - El Pagador
    {
        id: 'd4_m1',
        day: 4,
        title: 'Libreta de Deudas',
        description: 'Registra 2 deudas nuevas en el módulo de Préstamos (Por cobrar o pagar).',
        targetAction: 'CREATE_DEBT',
        countRequired: 2,
        xp: 150,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd4_m2',
        day: 4,
        title: 'Al Día',
        description: 'Selecciona una deuda y registra 2 pagos o abonos.',
        targetAction: 'PAY_DEBT',
        countRequired: 2,
        xp: 100,
        isCompleted: false,
        progress: 0
    },

    // DAY 5: Feb 14 - San Valentín (Universal)
    {
        id: 'd5_m1',
        day: 5,
        title: 'Gasto Romántico',
        description: 'Registra cualquier gasto e incluye el emoji ❤️ en la nota o nombre.',
        targetAction: 'ADD_EXPENSE_LOVE',
        countRequired: 1,
        xp: 200,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd5_m2',
        day: 5,
        title: 'Investigador',
        description: 'Ve a Movimientos y usa la lupa o filtros 3 veces para buscar gastos.',
        targetAction: 'FILTER_TRANSACTIONS',
        countRequired: 3,
        xp: 100,
        isCompleted: false,
        progress: 0
    },

    // DAY 6: Feb 15 - Súper Sábado
    {
        id: 'd6_m1',
        day: 6,
        title: 'Planificación',
        description: 'Crea una "Lista de Compras" y agrégale al menos 5 productos.',
        targetAction: 'CREATE_SHOPPING_LIST',
        countRequired: 1,
        xp: 150,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd6_m2',
        day: 6,
        title: 'Carrito Lleno',
        description: 'Dentro de tu lista, marca 5 casillas de productos como "comprados".',
        targetAction: 'COMPLETE_SHOPPING_ITEM',
        countRequired: 5,
        xp: 150,
        isCompleted: false,
        progress: 0
    },

    // DAY 7: Feb 16 - Domingo Zen
    {
        id: 'd7_m1',
        day: 7,
        title: 'Reporte PDF',
        description: 'Ve a Reportes e imprime/descarga el balance del mes en PDF.',
        targetAction: 'EXPORT_PDF',
        countRequired: 1,
        xp: 200,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd7_m2',
        day: 7,
        title: 'Data Excel',
        description: 'Exporta tus movimientos a Excel desde el menú de Reportes.',
        targetAction: 'EXPORT_EXCEL',
        countRequired: 1,
        xp: 200,
        isCompleted: false,
        progress: 0
    },

    // DAY 8: Feb 17 - El Vidente
    {
        id: 'd8_m1',
        day: 8,
        title: 'Explorador',
        description: 'Entra al módulo "Eventos" para ver tus proyecciones financieras.',
        targetAction: 'VISIT_EVENTS',
        countRequired: 1,
        xp: 100,
        isCompleted: false,
        progress: 0
    },
    {
        id: 'd8_m2',
        day: 8,
        title: 'Futurista',
        description: 'Programa 2 movimientos futuros (ej. Sueldo o Renta) en Eventos.',
        targetAction: 'CREATE_FUTURE_INCOME',
        countRequired: 2,
        xp: 150,
        isCompleted: false,
        progress: 0
    },

    // DAY 9: Feb 18 - LA GRADUACIÓN (Final adelantado)
    {
        id: 'd9_m1',
        day: 9,
        title: 'Gran Final',
        description: '¡Sobreviviste! Comparte tu insignia de logro en WhatsApp o Redes.',
        targetAction: 'SHARE_ACHIEVEMENT',
        countRequired: 1,
        xp: 300,
        isCompleted: false,
        progress: 0
    }
]
