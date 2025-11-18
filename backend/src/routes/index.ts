import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import adminRoutes from './admin.routes.js';
import productsRoutes from './products.routes.js';
import categoriesRoutes from './categories.routes.js';
import suppliersRoutes from './suppliers.routes.js';
import inventoryRoutes from './inventory.routes.js';
import movementsRoutes from './movements.routes.js';
import finanzasRoutes from './finanzas.routes.js';
import reportsRoutes from './reports.routes.js';
import configRoutes from './config.routes.js';
import bulkImportRoutes from './bulk-import.routes.js';

// ==========================================
// RUTAS PRINCIPALES DEL API
// ==========================================

const router = Router();

// Ruta raíz del API: GET /api
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'API de Grupo Basari Stock Manager funcionando correctamente 🚀',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      user: '/api/user',
      admin: '/api/admin',
      products: '/api/products',
      inventory: '/api/inventory',
      movements: '/api/movements',
      finanzas: '/api/finanzas',
      reports: '/api/reports',
      config: '/api/config'
    }
  });
});

// Rutas de autenticación: /api/auth/*
router.use('/auth', authRoutes);

// Rutas de usuarios: /api/user/*
router.use('/user', userRoutes);

// Rutas de admin: /api/admin/*
router.use('/admin', adminRoutes);

// Rutas de productos: /api/products/*
router.use('/products', productsRoutes);

// Rutas de categorías: /api/products/categories/*
router.use('/products/categories', categoriesRoutes);

// Rutas de proveedores: /api/products/suppliers/*
router.use('/products/suppliers', suppliersRoutes);

// Rutas de inventario: /api/inventory/*
router.use('/inventory', inventoryRoutes);

// Rutas de movimientos: /api/movements/*
router.use('/movements', movementsRoutes);

// Rutas de Finanzas: /api/finanzas/*
router.use('/finanzas', finanzasRoutes);

// Rutas de Reportes: /api/reports/*
router.use('/reports', reportsRoutes);

// Rutas de Configuración: /api/config/*
router.use('/config', configRoutes);

// Rutas de Importación Masiva: /api/bulk-import/*
router.use('/bulk-import', bulkImportRoutes);

export default router;