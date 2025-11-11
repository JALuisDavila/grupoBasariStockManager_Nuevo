// ==========================================
// ROUTES: CONFIGURACIÓN DEL SISTEMA
// ==========================================

import { Router } from 'express';
import {
  getConfigGlobalController,
  updateConfigGlobalController,
  getConfigUsuarioController,
  getOrCreateConfigUsuarioController,
  createConfigUsuarioController,
  updateConfigUsuarioController,
  deleteConfigUsuarioController,
  getConfigCompletaController
} from '../controllers/config.controller.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';
import { validateWritePermission } from '../middlewares/permissions.middleware.js';

const router = Router();

// ==========================================
// CONFIGURACIÓN GLOBAL (por país)
// ==========================================

// GET /api/config/global - Obtener configuración global del país
router.get('/global', getConfigGlobalController);

// PATCH /api/config/global - Actualizar configuración global (solo admins)
router.patch('/global', verifyAuth, validateWritePermission, updateConfigGlobalController);

// ==========================================
// CONFIGURACIÓN DE USUARIO (personal)
// ==========================================

// GET /api/config/usuario/:idUsuario - Obtener configuración de usuario
router.get('/usuario/:idUsuario', getConfigUsuarioController);

// GET /api/config/usuario/:idUsuario/or-create - Obtener o crear configuración de usuario
router.get('/usuario/:idUsuario/or-create', getOrCreateConfigUsuarioController);

// POST /api/config/usuario - Crear configuración de usuario
router.post('/usuario', createConfigUsuarioController);

// PATCH /api/config/usuario/:idUsuario - Actualizar configuración de usuario
router.patch('/usuario/:idUsuario', updateConfigUsuarioController);

// DELETE /api/config/usuario/:idUsuario - Eliminar configuración de usuario
router.delete('/usuario/:idUsuario', verifyAuth, validateWritePermission, deleteConfigUsuarioController);

// ==========================================
// CONFIGURACIÓN COMPLETA
// ==========================================

// GET /api/config/completa/:idUsuario - Obtener configuración completa (global + usuario)
router.get('/completa/:idUsuario', getConfigCompletaController);

export default router;

