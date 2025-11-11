// ==========================================
// API: CONFIGURACIÓN DEL SISTEMA
// ==========================================

import { apiClient } from './client';
import type {
  ConfigGlobal,
  ConfigUsuario,
  ConfigCompleta,
  UpdateConfigGlobalData,
  UpdateConfigUsuarioData
} from '../types/config';

// ==========================================
// CONFIGURACIÓN GLOBAL
// ==========================================

/**
 * Obtener configuración global del país actual
 */
export async function getConfigGlobal(): Promise<any> {
  return apiClient.get('/config/global');
}

/**
 * Actualizar configuración global (solo admins)
 */
export async function updateConfigGlobal(updates: UpdateConfigGlobalData): Promise<any> {
  return apiClient.patch('/config/global', updates);
}

// ==========================================
// CONFIGURACIÓN DE USUARIO
// ==========================================

/**
 * Obtener configuración de un usuario
 */
export async function getConfigUsuario(idUsuario: string): Promise<any> {
  return apiClient.get(`/config/usuario/${idUsuario}`);
}

/**
 * Obtener o crear configuración de usuario
 */
export async function getOrCreateConfigUsuario(idUsuario: string): Promise<any> {
  return apiClient.get(`/config/usuario/${idUsuario}/or-create`);
}

/**
 * Actualizar configuración de usuario
 */
export async function updateConfigUsuario(idUsuario: string, updates: UpdateConfigUsuarioData): Promise<any> {
  return apiClient.patch(`/config/usuario/${idUsuario}`, updates);
}

// ==========================================
// CONFIGURACIÓN COMPLETA
// ==========================================

/**
 * Obtener configuración completa (global + usuario)
 */
export async function getConfigCompleta(idUsuario: string): Promise<any> {
  return apiClient.get(`/config/completa/${idUsuario}`);
}

