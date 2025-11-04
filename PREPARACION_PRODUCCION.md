# 🚀 PREPARACIÓN PARA PRODUCCIÓN

## ✅ **ESTADO ACTUAL DEL SISTEMA:**

Todo está funcionando:
- ✅ Registro de usuarios
- ✅ Aprobación de usuarios
- ✅ Login funcional
- ✅ Multi-database (México + Colombia)
- ✅ Movimientos de inventario
- ✅ Stock y ubicaciones
- ✅ Detección de estados online/offline/idle
- ✅ Dark mode
- ✅ Email de bienvenida

---

## 📋 **ANTES DE IR A PRODUCCIÓN:**

### **1️⃣ QUÉ LIMPIAR (Datos de prueba):**

#### **✅ SEGURO BORRAR:**
```sql
-- Movimientos de prueba
DELETE FROM movimientos_items;
DELETE FROM movimientos;

-- Stock de prueba
DELETE FROM stock;

-- Productos de prueba
DELETE FROM productos_canales;
DELETE FROM historial_precios;
DELETE FROM productos;

-- Cajas de prueba
DELETE FROM cajas_productos;
DELETE FROM cajas;
```

#### **⚠️ CONSIDERAR SI MANTENER:**
```sql
-- Ubicaciones (probablemente quieres mantener)
-- DELETE FROM ubicaciones; -- ⚠️ Solo si cambiarán

-- Categorías (probablemente quieres mantener)
-- DELETE FROM categorias; -- ⚠️ Solo si cambiarán

-- Proveedores (probablemente quieres mantener)
-- DELETE FROM proveedores; -- ⚠️ Solo si cambiarán

-- Canales (probablemente quieres mantener)
-- DELETE FROM canales; -- ⚠️ Solo si cambiarán
```

#### **❌ NUNCA BORRAR:**
```sql
-- ❌ NO TOCAR usuarios_aceptados (usuarios reales)
-- ❌ NO TOCAR solicitudes_acceso (histórico)
```

---

### **2️⃣ QUÉ FALTA IMPLEMENTAR:**

#### **Opcional pero útil:**
- ⚠️ **Ajuste "Desactivar caja por reabastecimiento"**
  - Vacía caja completamente
  - Marca caja como inactiva
  - Útil para ciclo de vida de cajas

#### **Posibles futuras:**
- 📊 Reportes avanzados
- 📧 Notificaciones por email
- 📱 Notificaciones push
- 🔔 Alertas de stock bajo
- 📈 Dashboard con gráficas

---

### **3️⃣ CHECKLIST PRE-PRODUCCIÓN:**

#### **Base de Datos:**
- [ ] Backup completo de ambas BDs (México + Colombia)
- [ ] Ejecutar script de limpieza (`limpiar_datos_prueba.sql`)
- [ ] Verificar que usuarios_aceptados tiene todos los usuarios reales
- [ ] Verificar que ubicaciones están correctas
- [ ] Verificar que categorías están correctas
- [ ] Verificar que proveedores están correctos
- [ ] Verificar que canales están correctos

#### **Frontend:**
- [ ] Eliminar console.logs de desarrollo
- [ ] Verificar que todos los enlaces funcionan
- [ ] Probar en diferentes navegadores
- [ ] Probar en mobile/tablet
- [ ] Verificar que dark mode funciona en todos los módulos

#### **Backend:**
- [ ] Eliminar console.logs de desarrollo
- [ ] Verificar variables de entorno (.env)
- [ ] Verificar conexiones a Supabase
- [ ] Verificar API keys de Clerk (si se usa)

#### **Seguridad:**
- [ ] Cambiar passwords de admin de prueba
- [ ] Verificar permisos de roles
- [ ] Verificar que admin_regional solo ve su país
- [ ] Verificar que admin_global ve todo

#### **Testing Final:**
- [ ] Login con cada tipo de rol
- [ ] Crear movimiento de ingreso
- [ ] Crear movimiento de salida
- [ ] Aprobar/rechazar movimiento
- [ ] Ver reportes
- [ ] Cambiar de país (México ↔ Colombia)
- [ ] Verificar sincronización entre BDs

---

## 🗄️ **SCRIPT DE LIMPIEZA:**

He creado el archivo: `backend/limpiar_datos_prueba.sql`

### **Cómo usarlo:**

```sql
-- 1. Abrir el archivo en Supabase SQL Editor
-- 2. Leer el script completo
-- 3. Ejecutar
-- 4. Revisar los SELECT de verificación
-- 5. Si todo OK → Cambiar ROLLBACK a COMMIT
-- 6. Ejecutar de nuevo
```

### **Seguridad del script:**
```
✅ Usa BEGIN/ROLLBACK por defecto
✅ NO toca usuarios
✅ NO toca catálogo (a menos que lo descomentes)
✅ Muestra conteo de registros antes de borrar
✅ Reinicia secuencias (IDs)
```

---

## 📝 **ORDEN RECOMENDADO:**

### **Si quieres meter datos reales YA:**

```
1. ✅ Backup de BD México
2. ✅ Ejecutar script de limpieza
3. ✅ Verificar que solo quedaron usuarios y catálogo
4. ✅ Importar productos reales
5. ✅ Crear ubicaciones reales (si cambian)
6. ✅ Crear cajas reales
7. ✅ Hacer movimientos de ingreso (stock inicial)
8. ⚠️ DESPUÉS implementar "Desactivar cajas"
```

### **Si quieres terminar funcionalidades primero:**

```
1. ✅ Implementar "Desactivar caja por reabastecimiento"
2. ✅ Probar con datos de prueba
3. ✅ Cuando todo funcione → Limpiar datos
4. ✅ Meter datos reales
```

---

## 🎯 **SOBRE "DESACTIVAR CAJA POR REABASTECIMIENTO":**

### **¿Es necesario?**
```
⚠️ Si NO lo implementas:
├─ Cajas vacías quedan marcadas como "activas"
├─ No sabes cuáles están disponibles para reabastecer
└─ Tienes que verificar manualmente el stock

✅ Si SÍ lo implementas:
├─ Cajas vacías se marcan como "inactivas"
├─ Fácil identificar cuáles reabastecer
└─ Mejor control y organización
```

### **¿Es urgente?**
```
❌ NO es urgente
✅ Puedes implementarlo después
⚠️ PERO es muy útil para operación diaria
```

---

## 💡 **MI RECOMENDACIÓN:**

```
OPCIÓN 1 (Rápida a producción):
├─ 1. Limpiar datos de prueba AHORA
├─ 2. Meter datos reales
├─ 3. Empezar a usar el sistema
└─ 4. Implementar "Desactivar cajas" después (si lo necesitan)

OPCIÓN 2 (Más completa):
├─ 1. Implementar "Desactivar cajas" AHORA
├─ 2. Probar todo con datos de prueba
├─ 3. Limpiar datos de prueba
├─ 4. Meter datos reales
└─ 5. Sistema 100% completo desde día 1
```

---

## 🤔 **PREGUNTA PARA TI:**

1. **¿Quieres limpiar datos YA y meter datos reales?**
   - Te doy el script final optimizado
   - Te guío en el proceso

2. **¿O prefieres terminar "Desactivar cajas" primero?**
   - Lo implemento ahora
   - Pruebas todo
   - Luego limpias y metes datos reales

3. **¿Tu tabla `cajas` tiene el campo `estatus`?**
   ```sql
   -- Ejecuta esto para verificar:
   SELECT column_name, data_type, is_nullable
   FROM information_schema.columns 
   WHERE table_name = 'cajas' AND column_name = 'estatus';
   ```

---

## 📊 **RESUMEN:**

```
Estado del sistema: ✅ 95% listo para producción

Falta decidir:
├─ ¿Limpiar datos ahora o después?
├─ ¿Implementar "Desactivar cajas" ahora o después?
└─ ¿Qué priorizar primero?

Ambas opciones son válidas:
├─ Opción 1: Rápido a producción (sin desactivar cajas)
└─ Opción 2: Completo primero (con desactivar cajas)
```

---

**¿Qué prefieres hacer primero?** 🚀

