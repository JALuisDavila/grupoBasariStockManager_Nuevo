import multer from 'multer';

// ==========================================
// CONFIGURACIÓN DE MULTER PARA SUBIDA DE ARCHIVOS
// ==========================================

// Configurar multer para almacenar archivos en memoria
const storage = multer.memoryStorage();

// Configurar filtro para solo permitir imágenes
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Verificar que el archivo sea una imagen
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Solo se permiten archivos de imagen'));
  }
};

// Configurar multer con límites
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB máximo
  }
});

// Middleware para subir una sola imagen de avatar
export const uploadAvatar = upload.single('avatar');

