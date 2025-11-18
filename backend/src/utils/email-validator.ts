// ==========================================
// VALIDADOR DE EMAIL
// Solo acepta dominios permitidos: gmail.com, outlook.com, hotmail.com, basariworld.com
// ==========================================

export type AllowedEmailDomain = 'gmail.com' | 'outlook.com' | 'hotmail.com' | 'basariworld.com';

const DOMINIOS_PERMITIDOS: AllowedEmailDomain[] = [
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'basariworld.com'
];

/**
 * Validar que el email tenga un dominio permitido
 * @param email - Email a validar
 * @returns true si el dominio está permitido, false si no
 */
export function isValidEmailDomain(email: string): boolean {
  if (!email || !email.includes('@')) {
    return false;
  }

  const domain = email.toLowerCase().split('@')[1]?.trim();
  
  if (!domain) {
    return false;
  }

  return DOMINIOS_PERMITIDOS.includes(domain as AllowedEmailDomain);
}

/**
 * Obtener el dominio del email
 * @param email - Email
 * @returns Dominio del email o null si no es válido
 */
export function getEmailDomain(email: string): string | null {
  if (!email || !email.includes('@')) {
    return null;
  }

  const domain = email.toLowerCase().split('@')[1]?.trim();
  return domain || null;
}

/**
 * Validar formato de email y dominio permitido
 * @param email - Email a validar
 * @returns Objeto con isValid y message
 */
export function validateEmail(email: string): { isValid: boolean; message: string } {
  // Validar formato básico
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return {
      isValid: false,
      message: 'Formato de email inválido'
    };
  }

  // Validar dominio permitido
  if (!isValidEmailDomain(email)) {
    const domain = getEmailDomain(email);
    return {
      isValid: false,
      message: `Dominio de email no permitido. Solo se aceptan: ${DOMINIOS_PERMITIDOS.join(', ')}`
    };
  }

  return {
    isValid: true,
    message: 'Email válido'
  };
}

