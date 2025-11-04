# 🔐 ROLES Y PERMISOS DE ADMINISTRADORES

## ✅ **LO QUE ARREGLÉ:**

1. ✅ **Agregué roles faltantes** al select:
   - `admin_global`
   - `admin_regional`

2. ✅ **Confirmé restricciones de país:**
   - `admin_regional` → NO puede cambiar país (solo su país)
   - `admin_global` → SÍ puede cambiar país (cualquiera)

---

## 👥 **TIPOS DE ADMIN:**

### **1️⃣ ADMIN GLOBAL**
```
✅ Puede aprobar usuarios de CUALQUIER país
✅ Puede asignar CUALQUIER rol
✅ Puede cambiar el país en el formulario
✅ Ve todas las solicitudes
```

**Ejemplo:**
```
Usuario: admin@basariworld.com
Rol: admin_global
País: mexico

Al aprobar un usuario:
┌────────────────────────────────┐
│ Nombre: Juan Pérez             │
│ Rol: [Seleccionar...] ✅       │
│ País: [México ▼] ✅ PUEDE CAMBIAR
│ Finanzas: [ ] ✅               │
└────────────────────────────────┘
```

---

### **2️⃣ ADMIN REGIONAL**
```
❌ Solo puede aprobar usuarios de SU país
✅ Puede asignar CUALQUIER rol
❌ NO puede cambiar el país (está bloqueado)
✅ Ve solo solicitudes de su país
```

**Ejemplo:**
```
Usuario: admin_mexico@basariworld.com
Rol: admin_regional
País: mexico

Al aprobar un usuario:
┌────────────────────────────────┐
│ Nombre: Juan Pérez             │
│ Rol: [Seleccionar...] ✅       │
│ País: [México] 🔒 BLOQUEADO    │
│ ℹ️ Solo puedes aprobar         │
│    usuarios de México          │
│ Finanzas: [ ] ✅               │
└────────────────────────────────┘
```

---

## 📊 **COMPARACIÓN:**

| Permiso | admin_global | admin_regional |
|---------|--------------|----------------|
| Aprobar usuarios | ✅ Todos los países | ⚠️ Solo su país |
| Cambiar país | ✅ SÍ | ❌ NO |
| Asignar roles | ✅ Todos | ✅ Todos |
| Ver solicitudes | ✅ Todas | ⚠️ Solo su país |
| Acceso finanzas | ✅ Puede otorgar | ✅ Puede otorgar |

---

## 🎯 **LISTA COMPLETA DE ROLES:**

Al aprobar un usuario, ahora puedes asignar:

### **Roles de Administración:**
1. **admin_global**
   - Acceso completo en todos los países
   - Puede aprobar usuarios de cualquier país

2. **admin_regional**
   - Acceso completo en SU país
   - Solo puede aprobar usuarios de su país

### **Roles Operativos:**
3. **gestor_inventario**
   - Gestión de inventario, stock y movimientos

4. **configurador_catalogo**
   - Configuración de productos, categorías y proveedores

5. **aprobador_movimientos**
   - Aprobación/rechazo de movimientos de inventario

6. **analista_reporte**
   - Visualización y generación de reportes

7. **visualizador_externo**
   - Solo lectura de información

---

## 🔄 **FLUJO DE APROBACIÓN:**

### **Si eres admin_global (México):**
```
Solicitud: Juan Pérez (juan@basariworld.com)

Modal de aprobación:
├─ Nombre: Juan Pérez ✅
├─ Rol: [admin_regional ▼] ✅ Puedes elegir
├─ País: [Colombia ▼] ✅ PUEDES CAMBIAR A COLOMBIA
└─ Aprobar → Usuario creado en Colombia ✅
```

### **Si eres admin_regional (México):**
```
Solicitud: Juan Pérez (juan@basariworld.com)

Modal de aprobación:
├─ Nombre: Juan Pérez ✅
├─ Rol: [gestor_inventario ▼] ✅ Puedes elegir
├─ País: [México] 🔒 BLOQUEADO (solo México)
└─ Aprobar → Usuario creado en México ✅

Si intentas aprobar un usuario de Colombia:
❌ Error: "Solo puedes aprobar usuarios de México"
```

---

## 🎨 **VISUAL DEL FORMULARIO:**

```
┌────────────────────────────────────────────────┐
│  Aprobar Usuario                               │
├────────────────────────────────────────────────┤
│                                                │
│  Email: juan@basariworld.com                   │
│                                                │
│  Nombre Completo                               │
│  [Juan Pérez García                        ]   │
│                                                │
│  Rol                        País               │
│  ┌─────────────────────┐   ┌──────────────┐   │
│  │ Admin Global      ▼ │   │ México     ▼ │   │
│  │ Admin Regional      │   └──────────────┘   │
│  │ Gestor Inventario   │   ℹ️ admin_regional:  │
│  │ Configurador...     │   Solo tu país        │
│  │ Aprobador...        │                       │
│  │ Analista...         │                       │
│  │ Visualizador...     │                       │
│  └─────────────────────┘                       │
│                                                │
│  🔐 Contraseña:                                │
│  El sistema generará automáticamente una       │
│  contraseña segura.                            │
│                                                │
│  [ ] 💼 Permitir acceso a Finanzas             │
│                                                │
│  [Cancelar]              [Aprobar Usuario]     │
└────────────────────────────────────────────────┘
```

---

## ⚙️ **CÓDIGO IMPLEMENTADO:**

### **Select de Roles (ACTUALIZADO):**
```tsx
<select value={approvalForm.rol} onChange={...}>
  <option value="admin_global">Admin Global</option>        // ✅ NUEVO
  <option value="admin_regional">Admin Regional</option>    // ✅ NUEVO
  <option value="gestor_inventario">Gestor de Inventario</option>
  <option value="configurador_catalogo">Configurador de Catálogo</option>
  <option value="aprobador_movimientos">Aprobador de Movimientos</option>
  <option value="analista_reporte">Analista de Reportes</option>
  <option value="visualizador_externo">Visualizador Externo</option>
</select>
```

### **Select de País (CON RESTRICCIÓN):**
```tsx
<select 
  value={approvalForm.pais}
  disabled={authenticatedUser && isAdminRegional(authenticatedUser.rol)} // 🔒
>
  <option value="mexico">México</option>
  <option value="colombia">Colombia</option>
</select>

{/* Mensaje informativo para admin_regional */}
{authenticatedUser && isAdminRegional(authenticatedUser.rol) && (
  <p>ℹ️ Solo puedes aprobar usuarios de {authenticatedUser.pais}</p>
)}
```

---

## 🚀 **PARA PROBAR:**

### **1. Probar como admin_global:**
1. ✅ Login como admin_global
2. ✅ Ver solicitud pendiente
3. ✅ Aprobar → Puedes cambiar país ✅
4. ✅ Puedes asignar admin_regional o admin_global

### **2. Probar como admin_regional:**
1. ✅ Login como admin_regional (México)
2. ✅ Ver solicitud pendiente
3. ✅ Aprobar → País BLOQUEADO en México 🔒
4. ✅ Puedes asignar cualquier rol (incluso admin)

---

## ✅ **RESUMEN:**

| Rol del Admin | Puede cambiar país | Roles que puede asignar |
|---------------|-------------------|------------------------|
| **admin_global** | ✅ SÍ (cualquiera) | ✅ Todos (incluso admin) |
| **admin_regional** | ❌ NO (solo su país) | ✅ Todos (incluso admin) |

---

**¡Todo listo!** Ahora puedes aprobar usuarios con los roles completos. 🎉

