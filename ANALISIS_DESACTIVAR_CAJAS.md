# 📦 ANÁLISIS: Desactivar Caja por Reabastecimiento

## 🤔 **TU PREGUNTA:**

```
"¿Crear un ajuste que VACÍE cajas completas y las marque como INACTIVAS
para poder reabastecerlas después?"
```

---

## ✅ **MI RESPUESTA: ¡SÍ, ES MUY BUENA IDEA!**

Esto tiene mucho sentido y es una práctica común en sistemas de inventario.

---

## 🎯 **POR QUÉ ES BUENA IDEA:**

### **1️⃣ Control de cajas vacías**
```
ANTES (sin este ajuste):
├─ Caja 001: 50 unidades → Activa ✅
├─ Caja 002: 0 unidades → Activa ✅ ← MAL (está vacía pero activa)
└─ Caja 003: 120 unidades → Activa ✅

AHORA (con este ajuste):
├─ Caja 001: 50 unidades → Activa ✅
├─ Caja 002: 0 unidades → Inactiva 🔒 ← BIEN (vacía y marcada)
└─ Caja 003: 120 unidades → Activa ✅
```

### **2️⃣ Ciclo de vida de una caja**
```
┌─────────────────────────────────────────────────────┐
│          CICLO DE VIDA DE UNA CAJA                  │
└─────────────────────────────────────────────────────┘

1. Caja nueva → Activa + 0 unidades
         ↓
2. Ingreso de mercancía → Activa + 100 unidades
         ↓
3. Salidas parciales → Activa + 50 unidades
         ↓
4. Última salida → Activa + 0 unidades ← PROBLEMA
         ↓
5. Ajuste "Desactivar por reabastecimiento"
         ↓
6. Caja vacía → INACTIVA + 0 unidades ✅
         ↓
7. Reabastecimiento → Activa + 100 unidades (nuevo ciclo)
```

### **3️⃣ Reportes más precisos**
```
Sin este ajuste:
"Tienes 50 cajas activas" (incluye vacías) ❌

Con este ajuste:
"Tienes 30 cajas activas (con stock)" ✅
"Tienes 20 cajas inactivas (listas para reabastecer)" ✅
```

### **4️⃣ Organización de bodega**
```
Personal de bodega pregunta:
"¿Qué cajas puedo usar para nuevo stock?"

Sistema responde:
"Cajas inactivas disponibles: 001, 005, 012, 023"
✅ Fácil de identificar
```

---

## 🔧 **CÓMO FUNCIONARÍA:**

### **Tipo de Movimiento:**
```
Tipo: Ajuste
Subtipo: Desactivar caja por reabastecimiento
Acción: Vaciar caja + Marcar como inactiva
```

### **Flujo:**
```
1. Usuario selecciona "Ajuste"
2. Subtipo: "Desactivar caja por reabastecimiento"
3. Selecciona producto
4. Selecciona caja origen
5. Sistema detecta cantidad actual
6. Confirma: "¿Vaciar caja 001 con 25 unidades?"
7. Usuario aprueba
         ↓
Backend hace:
├─ Restar 25 unidades del stock
├─ Stock de la caja queda en 0
└─ Actualizar caja: estatus = 'inactivo'
```

### **Validaciones necesarias:**
```
✅ La caja debe existir
✅ La caja debe estar activa
✅ La caja debe tener stock
✅ Solo admin o gestor puede hacerlo
```

---

## 📊 **TABLA DE CAJAS (Schema):**

Necesito verificar tu tabla `cajas`:

```sql
-- ¿Tu tabla cajas tiene este campo?
CREATE TABLE cajas (
  id_caja SERIAL PRIMARY KEY,
  codigo_caja VARCHAR(50) UNIQUE NOT NULL,
  id_ubicacion INTEGER REFERENCES ubicaciones(id_ubicacion),
  estatus VARCHAR(20) DEFAULT 'activo',  -- ✅ Este campo
  capacidad_maxima INTEGER,
  ...
);
```

**Valores posibles de `estatus`:**
- `'activo'` → Caja en uso
- `'inactivo'` → Caja vacía, lista para reabastecer
- `'dañado'` → Caja dañada (opcional)

---

## 💡 **MI RECOMENDACIÓN:**

### **Opción 1: IMPLEMENTAR AHORA** ✅ RECOMENDADO
- Es una funcionalidad útil
- Mejora el control de inventario
- Fácil de implementar
- Te ayudará en producción

### **Opción 2: IMPLEMENTAR DESPUÉS** ⚠️
- Si quieres primero meter datos reales
- Luego agregar esta funcionalidad
- Menos urgente pero útil

---

## 🔍 **ANTES DE IMPLEMENTAR:**

**Necesito que me confirmes:**

1. **¿Tu tabla `cajas` tiene el campo `estatus`?**
   ```sql
   SELECT column_name, data_type 
   FROM information_schema.columns 
   WHERE table_name = 'cajas' AND column_name = 'estatus';
   ```

2. **¿Qué valores puede tener `estatus`?**
   - `'activo'` / `'inactivo'`
   - `'lleno'` / `'vacio'`
   - Otro?

3. **¿Quieres implementarlo AHORA o DESPUÉS?**

---

## 📋 **RESUMEN:**

```
✅ SÍ, es buena idea
✅ Mejora control de inventario
✅ Facilita reabastecimiento
✅ Reportes más precisos
✅ Fácil de implementar

Confirma:
1. Campo estatus en tabla cajas
2. Valores posibles de estatus
3. ¿Implementar ahora o después?
```

---

**Dame esa info y lo implemento o te ayudo a limpiar datos primero, lo que prefieras.** 🚀

