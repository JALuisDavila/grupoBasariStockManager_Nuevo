import './Link.css';

interface LinkProps {
  texto: string;
  onClick: () => void;
  className?: string;
}

export function Link({ texto, onClick, className = '' }: LinkProps) {
  return (
    <span
      onClick={onClick}
      className={`link-basari ${className}`}
    >
      {texto}
    </span>
  );
}
