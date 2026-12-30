import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlayer } from '../../../store/PlayerContext.jsx';

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u;

export function validateName(value, label) {
  const cleaned = String(value || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return `${label} es obligatorio.`;
  if (cleaned.length < 2) return `${label} debe tener al menos 2 letras.`;
  if (cleaned.length > 40) return `${label} no puede superar 40 caracteres.`;
  if (!NAME_PATTERN.test(cleaned)) {
    return `${label} solo puede incluir letras, espacios, apóstrofes, puntos y guiones.`;
  }
  return '';
}

/**
 * Estado del formulario de ingreso: validación sin fricción y sesión persistente.
 */
export function useOnboardingForm({ redirectTo = '/play' } = {}) {
  const navigate = useNavigate();
  const { register } = usePlayer();
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [touched, setTouched] = useState({ nombre: false, apellido: false });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const nombreError = touched.nombre ? validateName(nombre, 'El nombre') : '';
  const apellidoError = touched.apellido ? validateName(apellido, 'El apellido') : '';

  const onSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      if (submitting) return;

      setTouched({ nombre: true, apellido: true });
      const nameError = validateName(nombre, 'El nombre');
      const surnameError = validateName(apellido, 'El apellido');
      if (nameError || surnameError) return;

      setSubmitting(true);
      setFormError(null);
      try {
        await register({
          nombre: nombre.trim().replace(/\s+/g, ' '),
          apellido: apellido.trim().replace(/\s+/g, ' '),
        });
        navigate(redirectTo, { replace: true });
      } catch (error) {
        setFormError(error?.message || 'No pudimos crear tu lugar. Inténtalo de nuevo.');
      } finally {
        setSubmitting(false);
      }
    },
    [apellido, nombre, navigate, redirectTo, register, submitting],
  );

  return {
    values: { nombre, apellido },
    errors: { nombre: nombreError, apellido: apellidoError },
    setNombre: (value) => {
      setNombre(value);
      if (formError) setFormError(null);
    },
    setApellido: (value) => {
      setApellido(value);
      if (formError) setFormError(null);
    },
    blurNombre: () => setTouched((state) => ({ ...state, nombre: true })),
    blurApellido: () => setTouched((state) => ({ ...state, apellido: true })),
    formError,
    submitting,
    onSubmit,
  };
}
