import { Router } from 'express';
import { login } from '../controllers/user.controller.js';

// ==========================================
// RUTAS DE USUARIOS (No protegidas)
// ==========================================

const router = Router();

// Ruta de prueba
router.get('/test', (req, res) => {
  res.json({ message: 'Ruta de usuario funciona' });
});

// POST /api/user/login - Autenticar usuario
router.post('/login', login);

export default router;
