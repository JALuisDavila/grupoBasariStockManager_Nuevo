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
export async function getConfigGlobal(): Promise<ConfigGlobal> {
  return apiClient.get('/config/global') as Promise<ConfigGlobal>;
}

/**
 * Actualizar configuración global (solo admins)
 */
export async function updateConfigGlobal(updates: UpdateConfigGlobalData): Promise<ConfigGlobal> {
  return apiClient.patch('/config/global', updates) as Promise<ConfigGlobal>;
}

// ==========================================
// CONFIGURACIÓN DE USUARIO
// ==========================================

/**
 * Obtener configuración de un usuario
 */
export async function getConfigUsuario(idUsuario: string): Promise<ConfigUsuario> {
  return apiClient.get(`/config/usuario/${idUsuario}`) as Promise<ConfigUsuario>;
}

/**
 * Obtener o crear configuración de usuario
 */
export async function getOrCreateConfigUsuario(idUsuario: string): Promise<ConfigUsuario> {
  return apiClient.get(`/config/usuario/${idUsuario}/or-create`) as Promise<ConfigUsuario>;
}

/**
 * Actualizar configuración de usuario
 */
export async function updateConfigUsuario(
  idUsuario: string,
  updates: UpdateConfigUsuarioData
): Promise<ConfigUsuario> {
  return apiClient.patch(`/config/usuario/${idUsuario}`, updates) as Promise<ConfigUsuario>;
}

// ==========================================
// CONFIGURACIÓN COMPLETA
// ==========================================

/**
 * Obtener configuración completa (global + usuario)
 */
export async function getConfigCompleta(idUsuario: string): Promise<ConfigCompleta> {
  return apiClient.get(`/config/completa/${idUsuario}`) as Promise<ConfigCompleta>;
}

