import { Router } from 'express';
import { login, updateSession, updateProfile, uploadAvatarEndpoint } from '../controllers/user.controller.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';
import { uploadAvatar } from '../middlewares/upload.middleware.js';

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

// PUT /api/user/profile - Actualizar perfil del usuario (protegida)
router.put('/profile', verifyAuth, updateProfile);

// POST /api/user/upload-avatar - Subir imagen de perfil (protegida)
router.post('/upload-avatar', verifyAuth, uploadAvatar, uploadAvatarEndpoint);

export default router;
