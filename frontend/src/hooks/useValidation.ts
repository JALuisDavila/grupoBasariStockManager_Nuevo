import { useState } from 'react';

export function useValidation() {
    const [errors, setErros] = useState<{ [key: string]: string }>({});

    const validateForm = (data: any, rules: any) => {
        let valid = true;
        let newErrros: any = {};

        for (const field in rules) {
            const value = data[field];
            const rule = rules[field];

            if (rule.required && !value) {
                newErrros[field] = 'Campo reqeurido';
                valid = false;
            } else if (rule.pattern && !rule.pattern.test(value)) {
                newErrros[field] = 'Formato inválido';
                valid = false;
            } else if (rule.minLength && value.length < rule.minLength) {
                newErrros[field] = `Mínimo ${rule.minLength} caracteres`;
                valid = false;
            } else if (rule.custom) {
                const msg = rule.custom(value);
                if (msg) {
                    newErrros[field] = msg;
                    valid = false;
                }
            }
        }

        setErros(newErrros);
        return valid;
    };

    const clearFieldError = (field: string) => {
        setErros(prev => ({ ...prev, [field]: '' }));
    };

    return { errors, validateForm, clearFieldError };
}