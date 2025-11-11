# 🔧 SOLUCIÓN: Header `x-user-pais: undefined`

## 📋 PROBLEMA DETECTADO

En los logs del backend aparecía:
```
'x-user-pais': undefined
```

Esto ocurría en las peticiones de actualización de sesión (`/user/update-session`).

---

## 🎯 ¿QUÉ ES `x-user-pais`?

### Definición:
Es un **header HTTP crítico** que le indica al backend qué base de datos usar:
- `'mexico'` → Base de datos de México 🇲🇽
- `'colombia'` → Base de datos de Colombia 🇨🇴

### ¿Dónde se usa?
**En TODO el backend** (71 lugares):
```typescript
const userPais = req.headers['x-user-pais'] as string || 'mexico';
const db = getSupabaseClient(paisNormalizado);
```

Si no viene definido, el backend usa `'mexico'` por defecto.

---

## 🔍 CAUSA DEL PROBLEMA

### Archivos afectados:
1. **`frontend/src/hooks/useSessionTracker.ts`**
   - Usaba `fetch()` directo en lugar de `apiClient`
   
2. **`frontend/src/contexts/authContext.tsx`**
   - Usaba `fetch()` directo en la función `logout()`

### ¿Por qué era un problema?
El `apiClient` tiene un **interceptor configurado** que automáticamente añade el header `x-user-pais`:

```typescript
// frontend/src/api/client.ts
apiClient.interceptors.request.use((config) => {
  const paisSeleccionado = sessionStorage.getItem('pais') || 'mexico';
  config.headers['X-User-Pais'] = paisSeleccionado;
  return config;
});
```

Al usar `fetch()` directamente, **se saltaba este interceptor** y el header no se enviaba.

---

## ✅ SOLUCIÓN IMPLEMENTADA

### Cambios realizados:

#### 1️⃣ **`useSessionTracker.ts`**
**Antes:**
```typescript
await fetch(`${apiUrl}/user/update-session`, {
  method: 'PUT',
  headers: { 
    'Content-Type': 'application/json',
    'x-user-id': authenticatedUser.id
  },
  body: JSON.stringify({
    estado_sesion: status,
    ultima_conexion: new Date().toISOString(),
    tiempo_activo: tiempoActivo,
    userId: authenticatedUser.id
  })
});
```

**Después:**
```typescript
import { apiClient } from '../api/client';

await apiClient.put('/user/update-session', {
  estado_sesion: status,
  ultima_conexion: new Date().toISOString(),
  tiempo_activo: tiempoActivo,
  userId: authenticatedUser.id
}, {
  headers: {
    'x-user-id': authenticatedUser.id
  }
});
```

#### 2️⃣ **`authContext.tsx`**
**Antes:**
```typescript
await fetch(`${apiUrl}/user/update-session`, {
  method: 'PUT',
  headers: { 
    'Content-Type': 'application/json',
    'x-user-id': authenticatedUser.id
  },
  body: JSON.stringify({
    estado_sesion: 'offline',
    ultima_conexion: new Date().toISOString(),
    userId: authenticatedUser.id
  })
});
```

**Después:**
```typescript
import { apiClient } from '../api/client';

await apiClient.put('/user/update-session', {
  estado_sesion: 'offline',
  ultima_conexion: new Date().toISOString(),
  userId: authenticatedUser.id
}, {
  headers: {
    'x-user-id': authenticatedUser.id
  }
});
```

---

## 🎉 RESULTADO

### Ahora en los logs verás:
```
'x-user-pais': 'mexico'  // o 'colombia' según el país seleccionado
```

### Beneficios:
1. ✅ **Consistencia:** Todas las peticiones usan `apiClient`
2. ✅ **Headers automáticos:** `x-user-pais`, `x-user-id`, etc.
3. ✅ **Sin warnings:** Ya no aparece `undefined`
4. ✅ **Código más limpio:** Menos código repetido

---

## ⚠️ NOTA IMPORTANTE

### ¿Por qué funcionaba antes?
Aunque el header venía como `undefined`, el backend tiene un **fallback** inteligente:

```typescript
const userPais = req.headers['x-user-pais'] as string || 'mexico';
```

Como las actualizaciones de sesión son sobre **usuarios** (que están centralizados en BD México), siempre funcionaba correctamente.

### ¿Era necesario arreglarlo?
**Sí**, por estas razones:
1. **Consistencia en el código**
2. **Eliminar warnings innecesarios**
3. **Seguir el patrón establecido** (usar `apiClient`)
4. **Preparación para futuras funcionalidades**

---

## 🔍 EXCEPCIÓN: `navigator.sendBeacon`

En `useSessionTracker.ts`, existe una función `handleBeforeUnload` que **NO fue cambiada** porque usa `navigator.sendBeacon`:

```typescript
navigator.sendBeacon(
  `${apiUrl}/user/update-session`,
  JSON.stringify({ /* ... */ })
);
```

**¿Por qué no se cambió?**
- `sendBeacon` es especial: se ejecuta **justo antes de que se cierre la ventana**
- Garantiza que la petición se envíe **aunque la página se cierre**
- No puede usar `apiClient` (debe ser sincrónico)
- Es una excepción válida para este caso de uso

---

## ✅ VERIFICACIÓN

### Cómo verificar que funciona:
1. Inicia el backend: `npm run dev`
2. Inicia el frontend: `npm run dev`
3. Haz login
4. Observa los logs del backend
5. Verás: `'x-user-pais': 'mexico'` o `'colombia'` ✓

---

## 📝 RESUMEN

| Aspecto | Antes | Después |
|---------|-------|---------|
| **Header en logs** | `undefined` ⚠️ | `'mexico'` o `'colombia'` ✅ |
| **Peticiones** | `fetch()` directo | `apiClient.put()` ✅ |
| **Headers automáticos** | ❌ No | ✅ Sí |
| **Código duplicado** | ❌ Mucho | ✅ Reducido |
| **Funcionamiento** | ✅ Sí (con fallback) | ✅ Sí (correcto) |

**¡Problema resuelto!** 🎉

