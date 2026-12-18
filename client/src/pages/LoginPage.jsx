import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../lib/locale.js';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthFormMessage } from '../features/auth/AuthFormMessage.jsx';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';

export function LoginPage() {
  const { isAuthenticated, signIn } = useAuth();
  useDocumentMeta({
    title: 'Đăng nhập | Bếp Nhà',
    description: 'Lưu lại những món muốn nấu và tiếp tục chia sẻ cảm hứng từ căn bếp nhà mình.',
    noindex: true,
  });
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/tai-khoan" replace />;

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [event.target.name]: '' }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = {};
    if (!form.identifier.trim()) errors.identifier = 'Nhập email hoặc username.';
    if (!form.password) errors.password = 'Nhập mật khẩu.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await signIn(form);
      navigate(location.state?.from || '/tai-khoan', { replace: true });
    } catch (error) {
      setSubmitError(error);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth-page" aria-labelledby="login-title">
      <div className="auth-intro">
        <p className="eyebrow">{__translateUiText("Chào mừng trở lại")}</p>
        <h1 id="login-title">{__translateUiText("Đăng nhập vào căn bếp của bạn")}</h1>
        <p className="lead">{__translateUiText("Lưu lại những món muốn nấu và tiếp tục chia sẻ cảm hứng từ căn bếp nhà mình.")}</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-heading">
          <h2>{__translateUiText("Đăng nhập")}</h2>
          <p>{__translateUiText("Nhập thông tin tài khoản của bạn.")}</p>
        </div>
        <label>{__translateUiText("\n          Email hoặc username\n          ")}<input name="identifier" value={form.identifier} onChange={updateField} autoComplete="username" />
          {fieldErrors.identifier && <span className="field-error">{__translateUiValue((fieldErrors.identifier))}</span>}
        </label>
        <label>{__translateUiText("\n          Mật khẩu\n          ")}<input name="password" type="password" value={form.password} onChange={updateField} autoComplete="current-password" />
          {fieldErrors.password && <span className="field-error">{__translateUiValue((fieldErrors.password))}</span>}
        </label>
        <AuthFormMessage error={submitError} />
        <button className="primary-button" type="submit" disabled={isSubmitting}>
          {__translateUiValue((isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'))}
        </button>
        <p className="form-footer">{__translateUiText("Chưa có tài khoản? ")}<Link to="/dang-ky">{__translateUiText("Đăng ký ngay")}</Link></p>
      </form>
    </section>
  );
}
