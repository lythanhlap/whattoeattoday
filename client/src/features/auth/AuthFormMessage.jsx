import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../lib/locale.js';
export function AuthFormMessage({ error }) {
  if (!error) return null;

  if (error.code === 'VALIDATION_ERROR' && error.details) {
    return <p className="form-error" role="alert">{__translateUiText("Vui lòng kiểm tra lại thông tin đã nhập.")}</p>;
  }

  return <p className="form-error" role="alert">{__translateUiValue((error.message))}</p>;
}
