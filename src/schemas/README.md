# 🛡️ Guía de Uso: Zod Validation Schemas

## 📚 Schemas Creados

Se crearon 4 archivos de schemas en `src/schemas/`:

1. **`transaction.ts`** - Transacciones (income/expense)
2. **`shopping.ts`** - Listas de compras e items
3. **`category.ts`** - Categorías
4. **`financial.ts`** - Goals, Budgets, Debts

---

## 🚀 Cómo Usar (Ejemplos Prácticos)

### Ejemplo 1: Validar antes de crear transacción

```typescript
// En tu componente o servicio
import { validateTransaction } from '@/schemas'

async function createTransaction(formData: unknown) {
    // Validar ANTES de enviar a Supabase
    const result = validateTransaction(formData)
    
    if (!result.success) {
        // Mostrar errores al usuario
        const errors = result.error.flatten().fieldErrors
        toast.error(errors.description?.[0] || 'Datos inválidos')
        return
    }
    
    // ✅ Datos validados y seguros
    const validData = result.data
    await transactionService.addTransaction(validData)
}
```

### Ejemplo 2: Validar Shopping List Item (tu caso de uso actual)

```typescript
// En ShoppingMode.tsx
import { validateShoppingItem } from '@/schemas'

const handleAddItem = async () => {
    const itemData = {
        list_id: list.id,
        name: newItemName,
        quantity: 1,
        estimated_price: parseFloat(newItemEstimate) || 0,
        category_id: newItemCategory || null
    }
    
    // Validar
    const result = validateShoppingItem(itemData)
    
    if (!result.success) {
        const error = result.error.issues[0]
        toast.error(error.message)
        return
    }
    
    // ✅ Seguro para enviar
    const newItem = await shoppingService.addItem(result.data)
    setItems([...items, newItem])
}
```

### Ejemplo 3: Validar en formularios React Hook Form

```typescript
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { transactionSchema } from '@/schemas'

function TransactionForm() {
    const { register, handleSubmit, formState: { errors } } = useForm({
        resolver: zodResolver(transactionSchema)
    })
    
    const onSubmit = (data) => {
        // Ya validado automáticamente por Zod + React Hook Form
        console.log(data)
    }
    
    return (
        <form onSubmit={handleSubmit(onSubmit)}>
            <input {...register('description')} />
            {errors.description && <span>{errors.description.message}</span>}
            {/* ... */}
        </form>
    )
}
```

---

## 🎯 Dónde Aplicar Validación (Prioridad)

### Alta Prioridad (Hazlo primero)
- ✅ `src/services/transactions.ts` → `addTransaction()`
- ✅ `src/components/shopping/ShoppingMode.tsx` → `handleAddItem()`
- ✅ `src/pages/Goals.tsx` → Formulario de creación

### Media Prioridad
- `src/services/categories.ts`
- `src/services/debts.ts`
- `src/services/budgets.ts`

### Baja Prioridad (opcional)
- Cualquier otro form de input de usuario

---

## 📋 Checklist de Implementación

Para cada formulario/servicio:

1. ✅ Importar schema: `import { validateX } from '@/schemas'`
2. ✅ Validar ANTES de enviar a DB: `const result = validateX(data)`
3. ✅ Manejar errores: `if (!result.success) { toast.error(...) }`
4. ✅ Usar datos validados: `result.data`

---

## 🔥 Beneficios

- **Seguridad**: Previene SQL injection, XSS en inputs
- **UX**: Errores claros para el usuario ("Nombre muy largo")
- **Type Safety**: TypeScript infiere los tipos automáticamente
- **Performance**: Validación en ~1-2ms (negligible)

---

## 🐛 Debugging

Si un schema falla:

```typescript
const result = validateTransaction(data)
if (!result.success) {
    console.log(result.error.issues) // Array de errores
    console.log(result.error.flatten()) // Errores agrupados por field
}
```

---

## 📝 Notas Adicionales

- Los schemas ya incluyen:
  - ✅ Trim de strings (quita espacios)
  - ✅ Validación de formato (emails, UUIDs, hex colors)
  - ✅ Límites de longitud (previene overflow)
  - ✅ Mensajes de error en español
  
- Para agregar más validaciones:
  ```typescript
  // Ejemplo: Email personalizado
  email: z.string().email('Email inválido').toLowerCase()
  ```

---

¿Necesitas ayuda implementando en algún componente específico? 🚀
