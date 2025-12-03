// Servidor backend con Express y TypeScript
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

// Importar rutas
import apiRoutes from "./routes/index.js";

// Importar middlewares
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";

// Cargar variables de entorno
dotenv.config();

// Importar configuraciones de Supabase para validar la conexión
import './config/supabase.js';
import './config/supabase-colombia.js';

const app = express();
// Render.com asigna automáticamente el puerto a través de process.env.PORT
// Si no está definido (desarrollo local), usar 5000
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 5000;

// Determinar si estamos en desarrollo
// En desarrollo: NODE_ENV no está definido o es 'development', y no estamos en Render.com
// Render.com siempre asigna PORT, así que si PORT existe pero NODE_ENV es development, es desarrollo local
const isDevelopment = process.env.NODE_ENV !== 'production' && !process.env.RENDER;

// URLs permitidas para CORS (desarrollo y producción)
const FRONTEND_URLS = process.env.FRONTEND_URLS 
  ? process.env.FRONTEND_URLS.split(',').map(url => url.trim())
  : [
      "http://localhost:5173", // Desarrollo local
      "https://grupobasaristock.basariworld.co" // Producción Netlify
    ];

// Si hay FRONTEND_URL (singular) también lo agregamos para compatibilidad
if (process.env.FRONTEND_URL && !FRONTEND_URLS.includes(process.env.FRONTEND_URL)) {
  FRONTEND_URLS.push(process.env.FRONTEND_URL);
}

// ==========================================
// MIDDLEWARES GLOBALES
// ==========================================

// CORS - Permitir peticiones del frontend (múltiples orígenes)
app.use(cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (Postman, curl, etc.)
    if (!origin) {
      return callback(null, true);
    }
    
    // En desarrollo, permitir localhost con cualquier puerto
    if (isDevelopment && origin.startsWith('http://localhost:')) {
      return callback(null, true);
    }
    
    // Verificar si el origin está en la lista permitida
    if (FRONTEND_URLS.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`⚠️ CORS bloqueado para origin: ${origin}`);
      console.warn(`📋 Orígenes permitidos: ${FRONTEND_URLS.join(', ')}`);
      callback(new Error('No permitido por CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id', 'X-User-Email', 'X-User-Pais']
}));

// Body parser - Leer JSON en requests
app.use(express.json());

// ==========================================
// RUTAS
// ==========================================

// Health check endpoint (para mantener el servicio activo en Render.com)
app.get("/health", (req, res) => {
  res.status(200).json({ 
    status: "ok", 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Ruta de prueba (mantener para testing)
app.get("/api/saludo", (req, res) => {
  res.json({ mensaje: "Hola desde el backend con TypeScript 🚀" });
});

// Rutas principales del API
app.use("/api", apiRoutes);

// ==========================================
// MANEJO DE ERRORES
// ==========================================

// Rutas no encontradas (404)
app.use(notFoundHandler);

// Manejador global de errores (debe ir al final)
app.use(errorHandler);

// ==========================================
// INICIAR SERVIDOR
// ==========================================

// Determinar el host según el entorno
// En desarrollo local: usar localhost
// En producción (Render.com): usar 0.0.0.0 para aceptar conexiones externas
const HOST = isDevelopment ? 'localhost' : '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`✅ Servidor corriendo en http://${HOST}:${PORT}`);
  if (isDevelopment) {
    console.log(`📌 Modo: Desarrollo local`);
  } else {
    console.log(`📌 Modo: Producción (Render.com)`);
  }
  console.log(`🌐 Frontends permitidos: ${FRONTEND_URLS.join(', ')}`);
  console.log(`📡 API disponible en: http://${HOST}:${PORT}/api`);
  console.log(`🚀 Servidor listo para recibir peticiones`);
}).on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`❌ Error: El puerto ${PORT} ya está en uso`);
    console.error(`💡 Intenta cambiar el puerto o detener el proceso que lo está usando`);
  } else {
    console.error(`❌ Error al iniciar el servidor:`, error);
  }
  process.exit(1);
});
