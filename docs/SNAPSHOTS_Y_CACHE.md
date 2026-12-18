# Snapshots Mensuales y Intelligent Caching

## Snapshots del 01 de cada mes

Los snapshots (`create_monthly_snapshot`) están programados para ejecutarse el día 1 de cada mes. **Opinión técnica**:

- **Valor**: Permiten balance histórico O(1) por cuenta sin recalcular desde el origen. Esencial para reportes y gráficos de evolución.
- **Recomendación**: Mantenerlos. El cron en `send-notifications` los dispara. Si el volumen de transacciones crece, los snapshots evitan consultas pesadas.
- **Alternativa**: Si el costo de almacenamiento preocupa, se puede limitar a los últimos 12–24 meses por cuenta.

## Intelligent Caching (useAgentInsights)

Si el total de transacciones y el saldo no han cambiado desde la última ejecución, se recuperan los resultados del `localStorage` en lugar de re-ejecutar los 6 agentes.

- **Clave de cache**: `txCount` + `balanceHash` (balance total redondeado)
- **Beneficio**: Menor uso de CPU en dispositivos con menos recursos
- **Invalidación**: Automática cuando cambian transacciones o balances
