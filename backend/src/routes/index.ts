import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import adminRoutes from './admin.routes.js';
import productsRoutes from './products.routes.js';
import categoriesRoutes from './categories.routes.js';
import suppliersRoutes from './suppliers.routes.js';
import inventoryRoutes from './inventory.routes.js';

// ==========================================
// RUTAS PRINCIPALES DEL API
// ==========================================

const router = Router();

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

export default router;