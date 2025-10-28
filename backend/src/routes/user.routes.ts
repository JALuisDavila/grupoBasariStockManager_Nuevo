import { Router } from 'express';
import { login, updateSession } from '../controllers/user.controller.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';

// ==========================================
// RUTAS DE USUARIOS
// ==========================================

const router = Router();

// Ruta de prueba
router.get('/test', (req, res) => {
  res.json({ message: 'Ruta de usuario funciona' });
});

// POST /api/user/login - Autenticar usuario (no protegida)
router.post('/login', login);

// PUT /api/user/update-session - Actualizar estado de sesión (protegida)
router.put('/update-session', verifyAuth, updateSession);

export default router;
