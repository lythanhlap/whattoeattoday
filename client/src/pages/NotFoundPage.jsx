import { localizeText as __translateUiText } from '../lib/locale.js';
import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';

export function NotFoundPage() {
  useDocumentMeta({ title: 'Không tìm thấy trang | Bếp Nhà', noindex: true });
  return (
    <section className="page-section" aria-labelledby="not-found-title">
      <p className="eyebrow">404</p>
      <h1 id="not-found-title">{__translateUiText("Không tìm thấy trang")}</h1>
      <p className="lead">{__translateUiText("Đường dẫn bạn truy cập không tồn tại hoặc nội dung đã được gỡ.")}</p>
      <Link className="primary-button button-link" to="/trang-chu">{__translateUiText("Về trang chủ")}</Link>
    </section>
  );
}
