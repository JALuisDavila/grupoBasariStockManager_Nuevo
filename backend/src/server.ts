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
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

// ==========================================
// MIDDLEWARES GLOBALES
// ==========================================

// CORS - Permitir peticiones del frontend
app.use(cors({
  origin: FRONTEND_URL,
  credentials: true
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
  console.log(`🌐 Frontend permitido: ${FRONTEND_URL}`);
  console.log(`📡 API disponible en: /api`);
  console.log(`🚀 Servidor listo para recibir peticiones`);
});
