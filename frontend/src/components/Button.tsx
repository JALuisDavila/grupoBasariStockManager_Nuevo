import './Button.css';

interface ButtonProps {
    texto: string;
    onClick?: () => void;
    disabled?: boolean;
    type?: 'button' | 'submit' | 'reset';
    className?: string;
}

export function Button({ texto, onClick, disabled = false, type = 'button', className = '' }: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`btn-basari ${className}`}
    >
      {texto}
    </button>
  );
}