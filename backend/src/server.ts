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
    
    // Verificar si el origin está en la lista permitida
    if (FRONTEND_URLS.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`⚠️ CORS bloqueado para origin: ${origin}`);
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

// En Render.com, el puerto se asigna automáticamente a través de process.env.PORT
// Render.com maneja el enrutamiento internamente, así que el puerto puede ser cualquier número
// Lo importante es escuchar en 0.0.0.0 para aceptar conexiones externas
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Servidor corriendo en puerto ${PORT}`);
  if (process.env.PORT) {
    console.log(`📌 Puerto asignado por Render.com: ${process.env.PORT}`);
  } else {
    console.log(`📌 Usando puerto por defecto: 5000 (desarrollo local)`);
  }
  console.log(`🌐 Frontends permitidos: ${FRONTEND_URLS.join(', ')}`);
  console.log(`📡 API disponible en: /api`);
  console.log(`🚀 Servidor listo para recibir peticiones`);
});
