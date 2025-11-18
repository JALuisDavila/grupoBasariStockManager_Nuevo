// ==========================================
// DETECTOR DE PROVIDER POR DOMINIO DE EMAIL
// Solo detecta dominios permitidos: gmail.com, outlook.com, hotmail.com, basariworld.com
// ==========================================

export type AuthProvider = 'google' | 'microsoft';

/**
 * Detectar provider automáticamente según el dominio del email
 * Solo acepta dominios permitidos: gmail.com, outlook.com, hotmail.com, basariworld.com
 * @param email - Email del usuario
 * @returns Provider detectado ('google' o 'microsoft')
 */
export function detectProviderFromEmail(email: string): AuthProvider {
  if (!email || !email.includes('@')) {
    throw new Error('Email inválido');
  }

  const domain = email.toLowerCase().split('@')[1]?.trim();
  
  if (!domain) {
    throw new Error('Email inválido');
  }

  // Google
  if (domain === 'gmail.com') {
    return 'google';
  }

  // Microsoft (solo dominios permitidos)
  const microsoftDomains: string[] = [
    'outlook.com',
    'hotmail.com',
    'basariworld.com'
  ];
  
  if (microsoftDomains.includes(domain)) {
    return 'microsoft';
  }

  // Si no es un dominio permitido, lanzar error
  throw new Error(`Dominio de email no permitido: ${domain}. Solo se aceptan: gmail.com, outlook.com, hotmail.com, basariworld.com`);
}

