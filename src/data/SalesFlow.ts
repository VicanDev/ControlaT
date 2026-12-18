export interface SalesNode {
    id: string;
    botMessage: string | string[];
    options: {
        label: string;
        nextId: string;
        action?: 'redirect_register' | 'redirect_monthly' | 'redirect_quarterly' | 'redirect_annual' | 'redirect_premium';
    }[];
}

export const salesFlowData: Record<string, SalesNode> = {
    "inicio": {
        id: "inicio",
        botMessage: [
            "Hola, ¿en qué te puedo ayudar hoy?",
            "¿Cuál es tu mayor dolor de cabeza con el dinero?"
        ],
        options: [
            { label: "Llego a fin de mes en ceros", nextId: "solucion_presupuesto" },
            { label: "No sé en qué se me va la plata", nextId: "solucion_ia" },
            { label: "Comparto gastos con mi pareja", nextId: "solucion_pareja" },
            { label: "Tengo deudas y quiero ahorrar", nextId: "solucion_ahorro" },
            { label: "¿Qué incluye el plan Pro?", nextId: "dream_team" }
        ]
    },

    "dream_team": {
        id: "dream_team",
        botMessage: [
            "Con Premium tienes un análisis que corre en tu propio dispositivo: te dice en qué se te va el dinero, cuántos días te alcanza lo que tienes y qué suscripciones podrías cortar. Sin enviar tus datos a nadie.",
            "Además, un simulador para probar «¿qué pasaría si gasto esto?» antes de gastar, y en un clic puedes exportar toda tu información cuando quieras. Privacidad total."
        ],
        options: [
            { label: "¿Cuánto cuesta?", nextId: "objecion_precio" },
            { label: "¿Mis datos están seguros?", nextId: "objecion_seguridad" },
            { label: "Quiero probarlo", nextId: "cierre_prueba" }
        ]
    },

    "solucion_presupuesto": {
        id: "solucion_presupuesto",
        botMessage: [
            "Es el problema #1 de nuestra comunidad.",
            "Con presupuestos claros y un simulador ves cuántos días te alcanza el dinero antes de gastar. Si te acercas al límite, te avisamos. Y cuando quieras, exportas todo tu historial con un clic. Así dejas de llegar a cero sin aviso."
        ],
        options: [
            { label: "No tengo paciencia para anotar", nextId: "objecion_tiempo" },
            { label: "¿Cuánto cuesta?", nextId: "objecion_precio" },
            { label: "Quiero intentarlo", nextId: "cierre_prueba" }
        ]
    },

    "solucion_ia": {
        id: "solucion_ia",
        botMessage: [
            "Los gastos chiquitos son los que más duelen: nosotros los detectamos solos. Tú solo anotas en segundos: «15 almuerzo» y se categoriza solo. Todo en tu dispositivo, sin complicaciones.",
            "Y con el simulador ves cuántos días te alcanzaría el dinero antes de gastar de verdad. Menos sorpresas, más control."
        ],
        options: [
            { label: "¿Cuánto cuesta?", nextId: "objecion_precio" },
            { label: "Es mi solución. Empecemos", nextId: "cierre_prueba" },
            { label: "Ver planes", nextId: "cierre_planes" }
        ]
    },

    "solucion_pareja": {
        id: "solucion_pareja",
        botMessage: [
            "Cuenta mancomunada: una suscripción y tu pareja entra gratis. Los dos registran gastos e ingresos y ven los totales al instante.",
            "Todo se queda en tu dispositivo. Cuando quieras, exportas tu información con un clic. Tus datos son 100% privados y de ustedes."
        ],
        options: [
            { label: "Ver planes", nextId: "cierre_planes" },
            { label: "¿Cómo se paga?", nextId: "info_pagos" },
            { label: "Probar 14 días gratis", nextId: "cierre_prueba" }
        ]
    },

    "solucion_ahorro": {
        id: "solucion_ahorro",
        botMessage: [
            "Meta clara = mitad del éxito. Metas de ahorro con progreso visual para que veas cómo avanzas.",
            "Te decimos cuántos días te alcanza el dinero que tienes ahora y puedes simular «¿qué pasaría si ahorro o gasto esto?» sin tocar tu cuenta real. Todo en tu dispositivo. Menos estrés, más ahorro."
        ],
        options: [
            { label: "¿Cuánto cuesta?", nextId: "objecion_precio" },
            { label: "¿Mis datos están seguros?", nextId: "objecion_seguridad" },
            { label: "Estoy listo", nextId: "cierre_prueba" }
        ]
    },

    "objecion_tiempo": {
        id: "objecion_tiempo",
        botMessage: [
            "Registrar un gasto toma apenas 3 segundos desde la app o widgets.",
            "El análisis hace el trabajo pesado: tú solo anotas y te decimos dónde se te va la plata, cuántos días te alcanza y si algo se sale de lo normal. Exportar todo: un clic. Tú controlas tu tiempo y tu dinero."
        ],
        options: [
            { label: "Quiero probarla", nextId: "cierre_prueba" },
            { label: "Ver planes", nextId: "cierre_planes" }
        ]
    },

    "objecion_precio": {
        id: "objecion_precio",
        botMessage: [
            "Nuestros planes son súper accesibles: Plan Pro a S/ 9.90/mes y Plan ControlaTodo a S/ 24.90/mes.",
            "Nuevos usuarios: 14 días de prueba del Plan Pro gratis. Menos que un combo al mes, con análisis inteligente y exportación de tus datos incluidos. Es tu momento."
        ],
        options: [
            { label: "Ver planes y precios", nextId: "cierre_planes" },
            { label: "Probar 14 días gratis primero", nextId: "cierre_prueba" },
            { label: "¿Cómo se paga?", nextId: "info_pagos" }
        ]
    },

    "objecion_seguridad": {
        id: "objecion_seguridad",
        botMessage: [
            "Todo el análisis corre en tu dispositivo. Tus movimientos no se envían a servidores de terceros.",
            "Tu cuenta está protegida y puedes exportar tus datos cuando quieras. Tus datos son solo tuyos. Sin letra chica."
        ],
        options: [
            { label: "Me convence. Ver planes", nextId: "cierre_planes" },
            { label: "Probar 14 días gratis", nextId: "cierre_prueba" }
        ]
    },

    "info_pagos": {
        id: "info_pagos",
        botMessage: [
            "Perú: Yape, Plin, tarjetas. Checkout con Mercado Pago.",
            "14 días de prueba del Plan Pro para nuevos. Sin compromiso."
        ],
        options: [
            { label: "Ver planes", nextId: "cierre_planes" },
            { label: "Probar 14 días gratis", nextId: "cierre_prueba" }
        ]
    },

    "cierre_prueba": {
        id: "cierre_prueba",
        botMessage: [
            "14 días de prueba del Plan Pro con todo: análisis inteligente, simulador y exportación de tus datos.",
            "Si no sigues, pasas al plan básico gratis. Cero riesgo. ¿Empezamos?"
        ],
        options: [
            { label: "Crear cuenta (14 días gratis)", nextId: "end", action: "redirect_register" },
            { label: "Ver todos los planes", nextId: "end", action: "redirect_premium" }
        ]
    },

    "cierre_planes": {
        id: "cierre_planes",
        botMessage: [
            "Planes desde S/ 9.90/mes. Cancela cuando quieras.",
            "14 días de prueba gratis para nuevos. Te llevo a ver los planes —en un minuto sabes en qué se te va la plata."
        ],
        options: [
            { label: "Ver planes y suscribirme", nextId: "end", action: "redirect_premium" },
            { label: "Probar 14 días gratis primero", nextId: "end", action: "redirect_register" }
        ]
    },

    "end": {
        id: "end",
        botMessage: "¡Perfecto! Te llevo allá...",
        options: []
    }
};
