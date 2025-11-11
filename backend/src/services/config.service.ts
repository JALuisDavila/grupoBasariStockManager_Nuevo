// ==========================================
// SERVICE: CONFIGURACIÓN DEL SISTEMA
// ==========================================

import { getSupabaseClient, getSupabaseUsuarios, normalizarPais } from '../utils/db-selector.js';
import type {
  ConfigGlobal,
  UpdateConfigGlobalData,
  ConfigUsuario,
  CreateConfigUsuarioData,
  UpdateConfigUsuarioData
} from '../types/index.js';

// ==========================================
// CONFIGURACIÓN GLOBAL (por país)
// ==========================================

/**
 * Obtener configuración global del país
 * Siempre hay un solo registro por país
 */
export async function getConfigGlobal(pais: string): Promise<ConfigGlobal> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);

    const { data, error } = await db
      .from('config_global')
      .select('*')
      .limit(1)
      .single();

    if (error) throw error;

    if (!data) {
      throw new Error('No se encontró configuración global para el país');
    }

    return data as ConfigGlobal;
  } catch (error) {
    console.error(`Error al obtener configuración global de ${pais}:`, error);
    throw error;
  }
}

/**
 * Actualizar configuración global del país
 * Solo admins pueden modificar
 */
export async function updateConfigGlobal(pais: string, updates: UpdateConfigGlobalData): Promise<ConfigGlobal> {
  try {
    const paisNormalizado = normalizarPais(pais);
    const db = getSupabaseClient(paisNormalizado);

    // Validar valores
    if (updates.limite_movimientos_pendientes !== undefined && updates.limite_movimientos_pendientes < 1) {
      throw new Error('El límite de movimientos pendientes debe ser mayor a 0');
    }

    if (updates.tiempo_revision_recordatorios !== undefined && updates.tiempo_revision_recordatorios < 5) {
      throw new Error('El tiempo de revisión debe ser al menos 5 minutos');
    }

    if (updates.hora_resumen_diario !== undefined) {
      // Validar formato HH:MM
      const horaRegex = /^([0-1][0-9]|2[0-3]):([0-5][0-9])$/;
      if (!horaRegex.test(updates.hora_resumen_diario)) {
        throw new Error('La hora del resumen diario debe tener formato HH:MM (00:00 - 23:59)');
      }
    }

    // Obtener el ID del registro actual (siempre es 1)
    const { data: configActual } = await db
      .from('config_global')
      .select('id_config')
      .limit(1)
      .single();

    if (!configActual) {
      throw new Error('No se encontró configuración global');
    }

    // Actualizar
    const { data, error } = await db
      .from('config_global')
      .update(updates)
      .eq('id_config', configActual.id_config)
      .select()
      .single();

    if (error) throw error;

    console.log(`✅ Configuración global de ${pais} actualizada`);
    return data as ConfigGlobal;
  } catch (error) {
    console.error(`Error al actualizar configuración global de ${pais}:`, error);
    throw error;
  }
}

// ==========================================
// CONFIGURACIÓN DE USUARIO (personal)
// ==========================================

/**
 * Obtener configuración de un usuario
 * Si no existe, retorna null
 */
export async function getConfigUsuario(idUsuario: string): Promise<ConfigUsuario | null> {
  try {
    const db = getSupabaseUsuarios(); // Siempre en BD de usuarios (México)

    const { data, error } = await db
      .from('config_usuario')
      .select('*')
      .eq('id_usuario', idUsuario)
      .maybeSingle();

    if (error) throw error;

    return data as ConfigUsuario | null;
  } catch (error) {
    console.error(`Error al obtener configuración del usuario ${idUsuario}:`, error);
    throw error;
  }
}

/**
 * Obtener o crear configuración de usuario
 * Si no existe, la crea con valores por defecto
 */
export async function getOrCreateConfigUsuario(idUsuario: string): Promise<ConfigUsuario> {
  try {
    // Intentar obtener configuración existente
    const configExistente = await getConfigUsuario(idUsuario);

    if (configExistente) {
      return configExistente;
    }

    // Si no existe, crear con valores por defecto
    console.log(`📝 Creando configuración por defecto para usuario ${idUsuario}`);
    return await createConfigUsuario({ id_usuario: idUsuario });
  } catch (error) {
    console.error(`Error al obtener o crear configuración del usuario ${idUsuario}:`, error);
    throw error;
  }
}

/**
 * Crear configuración para un nuevo usuario
 * Se llama automáticamente al primer login o manualmente
 */
export async function createConfigUsuario(data: CreateConfigUsuarioData): Promise<ConfigUsuario> {
  try {
    const db = getSupabaseUsuarios(); // Siempre en BD de usuarios (México)

    // Validar que el usuario exista
    const { data: usuario, error: errorUsuario } = await db
      .from('usuarios_aceptados')
      .select('id')
      .eq('id', data.id_usuario)
      .single();

    if (errorUsuario || !usuario) {
      throw new Error(`Usuario ${data.id_usuario} no existe`);
    }

    // Verificar que no exista ya una configuración
    const configExistente = await getConfigUsuario(data.id_usuario);
    if (configExistente) {
      console.log(`⚠️ Ya existe configuración para usuario ${data.id_usuario}`);
      return configExistente;
    }

    // Crear configuración
    const { data: nuevaConfig, error } = await db
      .from('config_usuario')
      .insert([{
        id_usuario: data.id_usuario,
        modo_oscuro: data.modo_oscuro ?? false,
        pagina_inicio_preferida: data.pagina_inicio_preferida ?? 'dashboard',
        activar_notificaciones: data.activar_notificaciones ?? true,
        desactivar_alertas_stock_bajo: data.desactivar_alertas_stock_bajo ?? false,
        desactivar_recordatorios_pendientes: data.desactivar_recordatorios_pendientes ?? false,
        desactivar_resumen_diario: data.desactivar_resumen_diario ?? false
      }])
      .select()
      .single();

    if (error) throw error;

    console.log(`✅ Configuración creada para usuario ${data.id_usuario}`);
    return nuevaConfig as ConfigUsuario;
  } catch (error) {
    console.error(`Error al crear configuración para usuario:`, error);
    throw error;
  }
}

/**
 * Actualizar configuración de usuario
 * El usuario puede modificar sus propias preferencias
 */
export async function updateConfigUsuario(idUsuario: string, updates: UpdateConfigUsuarioData): Promise<ConfigUsuario> {
  try {
    const db = getSupabaseUsuarios(); // Siempre en BD de usuarios (México)

    // Validar que la configuración exista
    const configExistente = await getConfigUsuario(idUsuario);
    if (!configExistente) {
      // Si no existe, crearla primero y luego actualizarla
      console.log(`⚠️ No existe configuración para usuario ${idUsuario}, creando...`);
      await createConfigUsuario({ id_usuario: idUsuario });
    }

    // Validar página de inicio si se proporciona
    if (updates.pagina_inicio_preferida) {
      const paginasValidas = ['dashboard', 'productos', 'categorias', 'proveedores', 'inventario', 'movimientos', 'cajas', 'finanzas', 'reportes'];
      if (!paginasValidas.includes(updates.pagina_inicio_preferida)) {
        throw new Error(`Página de inicio inválida: ${updates.pagina_inicio_preferida}`);
      }
    }

    // Actualizar
    const { data, error } = await db
      .from('config_usuario')
      .update(updates)
      .eq('id_usuario', idUsuario)
      .select()
      .single();

    if (error) throw error;

    console.log(`✅ Configuración de usuario ${idUsuario} actualizada`);
    return data as ConfigUsuario;
  } catch (error) {
    console.error(`Error al actualizar configuración del usuario ${idUsuario}:`, error);
    throw error;
  }
}

/**
 * Eliminar configuración de usuario
 * Se llama automáticamente cuando se elimina un usuario (CASCADE)
 */
export async function deleteConfigUsuario(idUsuario: string): Promise<void> {
  try {
    const db = getSupabaseUsuarios(); // Siempre en BD de usuarios (México)

    const { error } = await db
      .from('config_usuario')
      .delete()
      .eq('id_usuario', idUsuario);

    if (error) throw error;

    console.log(`✅ Configuración de usuario ${idUsuario} eliminada`);
  } catch (error) {
    console.error(`Error al eliminar configuración del usuario ${idUsuario}:`, error);
    throw error;
  }
}

// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

/**
 * Obtener configuración completa (global + usuario)
 * Útil para el frontend
 */
export async function getConfigCompleta(pais: string, idUsuario: string) {
  try {
    const [configGlobal, configUsuario] = await Promise.all([
      getConfigGlobal(pais),
      getOrCreateConfigUsuario(idUsuario)
    ]);

    return {
      global: configGlobal,
      usuario: configUsuario
    };
  } catch (error) {
    console.error('Error al obtener configuración completa:', error);
    throw error;
  }
}

