import './Button.css';
import type { ReactNode } from 'react';

export interface ButtonProps {
    texto?: string;
    children?: ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    type?: 'button' | 'submit' | 'reset';
    variant?: 'primary' | 'secondary' | 'danger';
    className?: string;
}

export function Button({ 
  texto, 
  children, 
  onClick, 
  disabled = false, 
  type = 'button', 
  variant = 'primary',
  className = '' 
}: ButtonProps) {
  const variantClass = variant === 'secondary' ? 'btn-basari-secondary' : 
                      variant === 'danger' ? 'btn-basari-danger' : '';
  
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`btn-basari ${variantClass} ${className}`}
    >
      {children || texto}
    </button>
  );
}