# Cerebro de Agentes — ControlaT

Sistema de agentes heurísticos Local-First. Cero Tokens de IA. Calidad Total.

## Dream Team (11 agentes)

| Agente | Función |
|--------|---------|
| Centinela | Integridad: Saldo = Σ Ingresos - Σ Egresos |
| Auditor de Fugas | Anomalías en gastos (promedios móviles) |
| Detector de Deriva | SMA(3m) vs 2 meses; alerta si categoría sube 25% tendencia |
| Rebalanceo Predictivo | Proyección 30/60/90 días; alerta negativos o sugiere más aporte |
| Ajustador de Metas | Capacidad 30% ahorro; sugiere extender plazo o nueva meta |
| Guardián de Flujo | Simula día a día 30 días; alerta si quedarías en negativo |
| Guardián | Runway: días hasta día cero |
| Conserje | Suscripciones: duplicidad, bajo uso |
| Optimizador de Bundles | Por categoría: si suma > umbral y 2+ servicios → sugiere plan familiar |
| Cambista | Tipo de cambio PEN/USD (API gratuita) |
| Guía | Smart Onboarding: paneles sin datos |

## Estructura

```
agents/
├── index.ts
├── types.ts
├── core/
├── dataSentinel/      # Centinela
├── leakAuditor/
├── runwayGuardian/    # Guardián
├── predictiveRebalancing/  # Rebalanceo Predictivo
├── smartGoalAdjuster/     # Ajustador de Metas
├── cashFlowGuardian/      # Guardián de Flujo
├── categoryDriftDetector/ # Detector de Deriva
├── subscriptionBundler/   # Optimizador de Bundles (plan familiar)
├── subscriptionConcierge/
├── currencySync/      # Cambista
└── onboardingGuide/  # Guía
```

## Uso

```typescript
import { runAgents } from '@/services/agents'

const ctx: AgentContext = {
  userId: user.id,
  transactions,
  subscriptions,
  goals,
  accounts,
  profile,
  currency,
  rates,
}

const results = await runAgents(ctx)
```

## Reglas de Calidad

- **roundToCent()** en todos los cálculos monetarios
- **todayLocal()** / **parseDateLocal()** para fechas
- **convertAmount()** para multi-moneda
- **Saldo = Σ Ingresos - Σ Egresos** (solo lectura; agentes no modifican datos)

## Tests (Stress + Seguridad)

```bash
npm run test
```

| Archivo | Cobertura |
|---------|-----------|
| `runwayGuardian.test.ts` | Escenario quiebra: balance < pagos, runway 0 |
| `dataSentinel.test.ts` | Error redondeo S/ 0.01, falsos positivos |
| `currencySync.test.ts` | Modo offline, cache 48h, warning |
| `rlsAudit.test.ts` | Blindaje RLS: familyIds, user_id |
| `healthReport.test.ts` | Reporte de salud en consola |

## Agregar nuevo agente

1. Crear carpeta `miAgente/`
2. Implementar `Agent` con `run(ctx): Promise<AgentResult[]>`
3. Registrar en `index.ts` en el array `AGENTS`
