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
const PORT = process.env.PORT || 5000;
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

app.listen(PORT, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${PORT}`);
  console.log(`🌐 Frontend permitido: ${FRONTEND_URL}`);
  console.log(`📡 API disponible en: http://localhost:${PORT}/api`);
});
