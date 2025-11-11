// ==========================================
// ROUTES: IMPORTACIÓN MASIVA
// ==========================================

import { Router } from 'express';
import multer from 'multer';
import { verifyAuth } from '../middlewares/auth.middleware.js';
import { descargarPlantilla, validarArchivo, procesarImportacion } from '../controllers/bulk-import.controller.js';

const router = Router();

// Configurar multer para subir archivos en memoria
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB máximo
  },
  fileFilter: (req, file, cb) => {
    // Aceptar solo archivos Excel
    if (
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.originalname.endsWith('.xlsx') ||
      file.originalname.endsWith('.xls')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos Excel (.xlsx, .xls)'));
    }
  }
});

// ==========================================
// RUTAS
// ==========================================

// GET /api/bulk-import/template - Descargar plantilla Excel
router.get('/template', verifyAuth, descargarPlantilla);

// POST /api/bulk-import/validate - Validar archivo Excel
router.post('/validate', verifyAuth, upload.single('file'), validarArchivo);

// POST /api/bulk-import/process - Procesar importación
router.post('/process', verifyAuth, procesarImportacion);

export default router;

