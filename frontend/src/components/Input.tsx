import './Input.css';

interface InputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  label?: string;
  type?: 'text' | 'email' | 'password';
  error?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

export function Input({
  value,
  onChange,
  placeholder,
  label,
  type = 'text',
  error,
  disabled = false,
  required = false,
  className = ''
}: InputProps) {
  return (
    <div className={`input-basari-container ${className}`}>
      {label && (
        <label className="input-basari-label">
          {label}
          {required && <span className="input-basari-required">*</span>}
        </label>
      )}
      <div className="input-basari-wrapper">
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className={`input-basari-field ${error ? 'input-error' : ''}`}
        />
      </div>
      {error && (
        <p className="input-basari-error">
          <span className="input-basari-error-icon">⚠</span>
          {error}
        </p>
      )}
    </div>
  );
}
