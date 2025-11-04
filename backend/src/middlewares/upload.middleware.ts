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

// ==========================================
// CONFIGURACIÓN PARA ARCHIVOS CSV/EXCEL
// ==========================================

// Configurar filtro para CSV y Excel
const csvExcelFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = [
    'text/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Solo se permiten archivos CSV o Excel (.csv, .xls, .xlsx)'));
  }
};

// Configurar multer para CSV/Excel
const uploadCSV = multer({
  storage: storage,
  fileFilter: csvExcelFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB máximo
  }
});

// Middleware para subir archivo CSV/Excel
export const uploadPricesFile = uploadCSV.single('file');

