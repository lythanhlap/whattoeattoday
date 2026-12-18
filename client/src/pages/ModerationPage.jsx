import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../lib/locale.js';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { communityApi } from '../services/apiClient.js';
import { ErrorState, EmptyState, LoadingState } from '../features/recipes/RecipeStates.jsx';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';

const REASON_LABELS = {
  SPAM: 'Spam',
  COPIED_CONTENT: 'Sao chép nội dung',
  IRRELEVANT_IMAGE: 'Hình ảnh không liên quan',
  DANGEROUS_OR_MISLEADING: 'Nguy hiểm hoặc gây hiểu lầm',
  HARASSMENT: 'Quấy rối hoặc công kích',
  COPYRIGHT: 'Vi phạm bản quyền',
  OFF_TOPIC: 'Không liên quan đến nấu ăn',
  OTHER: 'Lý do khác',
};

function targetText(report) { return report.recipe?.title || report.comment?.content || 'Ảnh cooksnap'; }
function targetAuthor(report) { return report.recipe?.author || report.comment?.author || report.cooksnap?.author || null; }

export function ModerationPage() {
  const { accessToken, user } = useAuth();
  const [state, setState] = useState({ status: 'loading', reports: [], error: null });
  const [auditLogs, setAuditLogs] = useState([]);
  const [workingId, setWorkingId] = useState(null);
  const [workingUser, setWorkingUser] = useState(null);
  const [message, setMessage] = useState(null);

  useDocumentMeta({ title: 'Kiểm duyệt nội dung | Bếp Nhà', description: 'Hàng đợi báo cáo và xử lý nội dung vi phạm.', noindex: true });

  const load = useCallback(async () => {
    try {
      setState({ status: 'loading', reports: [], error: null });
      const reports = await communityApi.reports(accessToken);
      setState({ status: 'success', reports, error: null });
      if (user?.role === 'ADMIN') setAuditLogs(await communityApi.auditLogs(accessToken));
    } catch (error) {
      setState({ status: 'error', reports: [], error });
    }
  }, [accessToken, user?.role]);

  useEffect(() => { load(); }, [load]);

  const resolve = async (id, action) => {
    setWorkingId(id); setMessage(null);
    try {
      await communityApi.resolveReport(id, { action }, accessToken);
      setMessage({ type: 'success', text: 'Đã xử lý báo cáo.' });
      await load();
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally { setWorkingId(null); }
  };

  const warn = async (author) => {
    const text = window.prompt(__translateUiText(`Nội dung cảnh báo gửi tới @${author.username}`));
    if (!text) return;
    setWorkingUser(author.id); setMessage(null);
    try {
      await communityApi.warnUser(author.id, text, accessToken);
      setMessage({ type: 'success', text: `Đã gửi cảnh báo tới @${author.username}.` });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally { setWorkingUser(null); }
  };

  const suspend = async (author) => {
    const daysInput = window.prompt(__translateUiText(`Số ngày khóa tạm thời tài khoản @${author.username} (1-30)`), '7');
    if (!daysInput) return;
    const durationDays = Number(daysInput);
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 30) {
      setMessage({ type: 'error', text: 'Số ngày khóa phải là số nguyên từ 1 đến 30.' });
      return;
    }
    const reason = window.prompt(__translateUiText('Lý do khóa tạm thời (ít nhất 5 ký tự)'));
    if (!reason) return;
    setWorkingUser(author.id); setMessage(null);
    try {
      await communityApi.suspendUser(author.id, { durationDays, reason }, accessToken);
      setMessage({ type: 'success', text: `Đã khóa tạm thời @${author.username} trong ${durationDays} ngày.` });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally { setWorkingUser(null); }
  };

  if (state.status === 'loading') return <LoadingState label="Đang tải hàng đợi kiểm duyệt..." />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={load} />;

  return (
    <section className="moderation-page">
      <p className="eyebrow">{__translateUiText("Kiểm duyệt")}</p>
      <h1>{__translateUiText("Hàng đợi báo cáo")}</h1>
      {message && <p className={message.type === 'error' ? 'form-error' : 'form-success'} role="status">{__translateUiValue((message.text))}</p>}
      {state.reports.length ? (
        <div className="moderation-list">
          {state.reports.map((report) => {
            const author = targetAuthor(report);
            return (
              <article className="moderation-item" key={report.id}>
                <div>
                  <p className="recipe-category">{__translateUiValue((REASON_LABELS[report.reason] || report.reason))} · {__translateUiValue((report.recipe ? 'Công thức' : report.comment ? 'Bình luận' : 'Cooksnap'))}</p>
                  <h2>{report.recipe ? <Link to={`/cong-thuc/${report.recipe.slug}`}>{__translateUiValue((targetText(report)))}</Link> : __translateUiValue((targetText(report)))}</h2>
                  <p>{__translateUiValue((report.description || 'Không có mô tả thêm.'))}</p>
                  <small>{__translateUiText("Báo cáo bởi @")}{__translateUiValue((report.reporter.username))}{__translateUiValue((author ? ` · tác giả @${author.username}` : ''))}</small>
                  {author && (
                    <div className="moderation-user-actions">
                      <button className="text-button" type="button" disabled={workingUser === author.id || author.id === user?.id} onClick={() => warn(author)}>{__translateUiText("Cảnh báo tác giả")}</button>
                      <button className="text-button danger-text" type="button" disabled={workingUser === author.id || author.id === user?.id} onClick={() => suspend(author)}>{__translateUiText("Khóa tạm thời")}</button>
                    </div>
                  )}
                </div>
                <div className="moderation-actions">
                  <button className="secondary-button" type="button" disabled={workingId === report.id} onClick={() => resolve(report.id, 'DISMISS')}>{__translateUiText("Bỏ qua")}</button>
                  <button className="primary-button" type="button" disabled={workingId === report.id} onClick={() => resolve(report.id, 'HIDE')}>{__translateUiText("Ẩn nội dung")}</button>
                  <button className="secondary-button" type="button" disabled={workingId === report.id} onClick={() => resolve(report.id, 'RESTORE')}>{__translateUiText("Khôi phục")}</button>
                </div>
              </article>
            );
          })}
        </div>
      ) : <EmptyState title={__translateUiText("Không có báo cáo đang mở")}><p>{__translateUiText("Hàng đợi đã được xử lý.")}</p></EmptyState>}
      {user?.role === 'ADMIN' && (
        <section className="audit-section">
          <h2>{__translateUiText("Nhật ký hoạt động gần đây")}</h2>
          {auditLogs.length ? <ul className="audit-list">{auditLogs.map((log) => <li key={log.id}><strong>{__translateUiValue((log.action))}</strong><span>{__translateUiValue((log.actor.username))}{__translateUiText(" · ")}{__translateUiValue((log.targetType))}</span></li>)}</ul> : <p>{__translateUiText("Chưa có hoạt động nào được ghi lại.")}</p>}
        </section>
      )}
    </section>
  );
}
