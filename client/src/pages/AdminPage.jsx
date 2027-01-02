import { getIntlLocale, localizeText as __translateUiText, localizeValue as __translateUiValue } from '../lib/locale.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../services/apiClient.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { EmptyState, ErrorState, LoadingState } from '../features/recipes/RecipeStates.jsx';
import { useAuth } from '../features/auth/AuthContext.jsx';

const CONTENT_TABS = [
  { value: 'recipes', label: 'Công thức' },
  { value: 'comments', label: 'Bình luận' },
  { value: 'cooksnaps', label: 'Cooksnap' },
];

const ROLE_OPTIONS = [
  { value: 'USER', label: 'Thành viên' },
  { value: 'EDITOR', label: 'Biên tập viên' },
  { value: 'MODERATOR', label: 'Kiểm duyệt viên' },
  { value: 'ADMIN', label: 'Quản trị viên' },
];

const USER_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Đang hoạt động' },
  { value: 'PENDING', label: 'Chờ kích hoạt' },
  { value: 'SUSPENDED', label: 'Đã khóa' },
  { value: 'DELETED', label: 'Đã xóa' },
];

const CONTENT_STATUS_LABELS = {
  DRAFT: 'Bản nháp',
  PENDING_REVIEW: 'Chờ duyệt',
  PUBLISHED: 'Đã xuất bản',
  REJECTED: 'Bị từ chối',
  ARCHIVED: 'Đã lưu trữ',
};

const VISIBILITY_LABELS = {
  PUBLIC: 'Công khai',
  PRIVATE: 'Riêng tư',
  UNLISTED: 'Không liệt kê',
};

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(getIntlLocale(), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
}

function isHiddenContent(type, item) {
  if (type === 'recipes') return Boolean(item.hiddenAt || item.deletedAt);
  return item.status !== 'ACTIVE' || Boolean(item.deletedAt);
}

function contentTitle(type, item) {
  if (type === 'recipes') return item.title;
  if (type === 'comments') return item.content;
  return item.caption || 'Ảnh cooksnap';
}

export function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('accounts');

  useDocumentMeta({ title: 'Quản trị hệ thống | Bếp Nhà', description: 'Quản lý tài khoản, nội dung và nhật ký hoạt động.', noindex: true });

  if (user?.role !== 'ADMIN') {
    return (
      <section className="admin-page">
        <h1>{__translateUiText("Quản trị hệ thống")}</h1>
        <p>{__translateUiText("Bạn cần quyền quản trị viên để truy cập trang này.")}</p>
        <Link className="primary-button button-link" to="/trang-chu">{__translateUiText("Về trang chủ")}</Link>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <p className="eyebrow">{__translateUiText("Quản trị")}</p>
      <h1>{__translateUiText("Quản trị hệ thống")}</h1>
      <AdminStats />
      <div className="tab-list" role="tablist" aria-label={__translateUiText("Khu vực quản trị")}>
        <button className={tab === 'accounts' ? 'tab-button active' : 'tab-button'} type="button" role="tab" aria-selected={tab === 'accounts'} onClick={() => setTab('accounts')}>{__translateUiText("Tài khoản")}</button>
        <button className={tab === 'content' ? 'tab-button active' : 'tab-button'} type="button" role="tab" aria-selected={tab === 'content'} onClick={() => setTab('content')}>{__translateUiText("Nội dung")}</button>
        <button className={tab === 'audit' ? 'tab-button active' : 'tab-button'} type="button" role="tab" aria-selected={tab === 'audit'} onClick={() => setTab('audit')}>{__translateUiText("Nhật ký hoạt động")}</button>
      </div>
      {tab === 'accounts' && <UserManager />}
      {tab === 'content' && <ContentManager />}
      {tab === 'audit' && <AuditLogManager />}
    </section>
  );
}

function AdminStats() {
  const { accessToken } = useAuth();
  const [state, setState] = useState({ status: 'loading', stats: null, error: null });

  const load = useCallback(async () => {
    setState({ status: 'loading', stats: null, error: null });
    try {
      setState({ status: 'success', stats: await adminApi.contentStats(accessToken), error: null });
    } catch (error) {
      setState({ status: 'error', stats: null, error });
    }
  }, [accessToken]);

  useEffect(() => { load(); }, [load]);

  if (state.status === 'loading') return <LoadingState label="Đang tải số liệu..." />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={load} />;

  return (
    <div className="account-summary admin-summary">
      <div><span className="summary-label">{__translateUiText("Công thức")}</span><strong>{__translateUiValue((state.stats.recipes))}</strong></div>
      <div><span className="summary-label">{__translateUiText("Bình luận")}</span><strong>{__translateUiValue((state.stats.comments))}</strong></div>
      <div><span className="summary-label">{__translateUiText("Cooksnap")}</span><strong>{__translateUiValue((state.stats.cooksnaps))}</strong></div>
      <div><span className="summary-label">{__translateUiText("Báo cáo mở")}</span><strong>{__translateUiValue((state.stats.openReports))}</strong></div>
    </div>
  );
}

function UserManager() {
  const { accessToken } = useAuth();
  const [state, setState] = useState({ status: 'loading', users: [], error: null });
  const [workingId, setWorkingId] = useState(null);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const users = await adminApi.users(accessToken);
      setState({ status: 'success', users, error: null });
    } catch (error) {
      setState({ status: 'error', users: [], error });
    }
  }, [accessToken]);

  useEffect(() => { load(); }, [load]);

  const update = async (id, input) => {
    setWorkingId(id); setMessage(null);
    try {
      const result = await adminApi.updateUser(id, input, accessToken);
      setState((current) => ({ ...current, users: current.users.map((user) => user.id === id ? result.user : user) }));
      setMessage({ type: 'success', text: 'Đã cập nhật tài khoản.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally { setWorkingId(null); }
  };

  const warn = async (id) => {
    const messageText = window.prompt(__translateUiText('Nội dung cảnh báo'));
    if (!messageText) return;
    setWorkingId(id); setMessage(null);
    try {
      await adminApi.warnUser(id, messageText, accessToken);
      setMessage({ type: 'success', text: 'Đã gửi cảnh báo cho người dùng.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally { setWorkingId(null); }
  };

  if (state.status === 'loading') return <LoadingState label="Đang tải danh sách tài khoản..." />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={load} />;

  return (
    <div className="admin-panel">
      {message && <p className={message.type === 'error' ? 'form-error' : 'form-success'} role="status">{__translateUiValue((message.text))}</p>}
      <div className="admin-toolbar"><p className="field-hint">{__translateUiText("Quản lý vai trò, trạng thái và gửi cảnh báo.")}</p><button className="secondary-button" type="button" onClick={load}>{__translateUiText("Làm mới")}</button></div>
      {state.users.length ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>{__translateUiText("Người dùng")}</th><th>{__translateUiText("Vai trò")}</th><th>{__translateUiText("Trạng thái")}</th><th>{__translateUiText("Thao tác")}</th></tr></thead>
            <tbody>
              {state.users.map((user) => (
                <tr key={user.id}>
                  <td><strong>{__translateUiValue((user.profile?.displayName || user.username))}</strong><small>@{__translateUiValue((user.username))}<br />{__translateUiValue((user.email))}</small></td>
                  <td><select aria-label={__translateUiValue((`Vai trò của ${user.username}`))} value={user.role} disabled={workingId === user.id} onChange={(event) => update(user.id, { role: event.target.value })}>{ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{__translateUiValue((option.label))}</option>)}</select></td>
                  <td>
                    <select aria-label={__translateUiValue((`Trạng thái của ${user.username}`))} value={user.status} disabled={workingId === user.id} onChange={(event) => update(user.id, { status: event.target.value })}>{USER_STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{__translateUiValue((option.label))}</option>)}</select>
                    {user.status === 'SUSPENDED' && <small>{__translateUiValue((user.suspendedUntil ? `Khóa đến ${formatDate(user.suspendedUntil)}` : 'Khóa không thời hạn'))}</small>}
                    {user.status === 'SUSPENDED' && user.suspendedUntil && (
                      <button type="button" className="text-button" disabled={workingId === user.id} onClick={() => { if (window.confirm(__translateUiText('Khóa vĩnh viễn tài khoản này?'))) update(user.id, { status: 'SUSPENDED' }); }}>
                        {__translateUiText('Khóa vĩnh viễn')}
                      </button>
                    )}
                  </td>
                  <td><button className="text-button" type="button" disabled={workingId === user.id} onClick={() => warn(user.id)}>{__translateUiText("Cảnh báo")}</button><small>{__translateUiValue((user.lastLoginAt ? `Đăng nhập ${formatDate(user.lastLoginAt)}` : 'Chưa đăng nhập'))}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState title={__translateUiText("Chưa có tài khoản")} />}
    </div>
  );
}

function ContentManager() {
  const { accessToken } = useAuth();
  const [type, setType] = useState('recipes');
  const [filters, setFilters] = useState({ state: 'all', q: '' });
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ status: 'loading', items: [], meta: null, error: null });
  const [selected, setSelected] = useState([]);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const result = await adminApi.content({ type, page, limit: 20, ...filters }, accessToken);
      setState({ status: 'success', items: result.data, meta: result.meta, error: null });
      setSelected([]);
    } catch (error) {
      setState({ status: 'error', items: [], meta: null, error });
    }
  }, [accessToken, filters, page, type]);

  useEffect(() => { load(); }, [load]);

  const allSelected = state.items.length > 0 && selected.length === state.items.length;

  const toggleAll = () => setSelected(allSelected ? [] : state.items.map((item) => item.id));
  const toggleOne = (id) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);

  const act = async (action, ids = selected) => {
    if (!ids.length) return;
    if (action === 'DELETE' && !window.confirm(__translateUiText(`Xóa mềm ${ids.length} nội dung đã chọn?`))) return;
    const note = ['HIDE', 'DELETE'].includes(action) ? (window.prompt(__translateUiText('Ghi chú xử lý (tùy chọn)')) || null) : null;
    setWorking(true); setMessage(null);
    try {
      if (ids.length === 1) {
        await adminApi.contentAction(type, ids[0], { action, note }, accessToken);
      } else {
        await adminApi.bulkContentAction({ type, ids, action, note }, accessToken);
      }
      setMessage({ type: 'success', text: `Đã xử lý ${ids.length} nội dung.` });
      await load();
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally { setWorking(false); }
  };

  const feature = async (item) => {
    setWorking(true); setMessage(null);
    try {
      await adminApi.featureRecipe(item.id, !item.featuredAt, accessToken);
      setMessage({ type: 'success', text: item.featuredAt ? 'Đã bỏ nổi bật công thức.' : 'Đã gắn nổi bật công thức.' });
      await load();
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally { setWorking(false); }
  };

  const changeType = (nextType) => { setType(nextType); setPage(1); setFilters({ state: 'all', q: '' }); setQuery(''); };

  return (
    <div className="admin-panel">
      <div className="admin-toolbar admin-content-toolbar">
        <div className="admin-segmented" role="group" aria-label={__translateUiText("Loại nội dung")}>
          {CONTENT_TABS.map((item) => <button className={type === item.value ? 'active' : ''} key={item.value} type="button" onClick={() => changeType(item.value)}>{__translateUiValue((item.label))}</button>)}
        </div>
        <form className="admin-filter-form" onSubmit={(event) => { event.preventDefault(); setPage(1); setFilters((current) => ({ ...current, q: query })); }}>
          <label>{__translateUiText("Tìm kiếm")}<input value={query} maxLength="120" onChange={(event) => setQuery(event.target.value)} placeholder={__translateUiText("Tiêu đề, nội dung...")} /></label>
          <label>{__translateUiText("Trạng thái")}<select value={filters.state} onChange={(event) => { setPage(1); setFilters((current) => ({ ...current, state: event.target.value })); }}><option value="all">{__translateUiText("Tất cả")}</option><option value="visible">{__translateUiText("Đang hiển thị")}</option><option value="hidden">{__translateUiText("Đã ẩn/xóa")}</option></select></label>
          <button className="secondary-button" type="submit">{__translateUiText("Lọc")}</button>
        </form>
      </div>
      {message && <p className={message.type === 'error' ? 'form-error' : 'form-success'} role="status">{__translateUiValue((message.text))}</p>}
      <div className="admin-bulk-actions">
        <span className="field-hint">{__translateUiValue((`Đã chọn ${selected.length} nội dung`))}</span>
        <div>
          <button className="secondary-button" type="button" disabled={working || selected.length === 0} onClick={() => act('HIDE')}>{__translateUiText("Ẩn đã chọn")}</button>
          <button className="secondary-button" type="button" disabled={working || selected.length === 0} onClick={() => act('RESTORE')}>{__translateUiText("Khôi phục")}</button>
          <button className="danger-button" type="button" disabled={working || selected.length === 0} onClick={() => act('DELETE')}>{__translateUiText("Xóa mềm")}</button>
        </div>
      </div>
      {state.status === 'loading' && <LoadingState label="Đang tải nội dung..." />}
      {state.status === 'error' && <ErrorState error={state.error} onRetry={load} />}
      {state.status === 'success' && state.items.length === 0 && <EmptyState title={__translateUiText("Không có nội dung phù hợp")}><p>{__translateUiText("Thử đổi bộ lọc hoặc từ khóa tìm kiếm.")}</p></EmptyState>}
      {state.status === 'success' && state.items.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table admin-content-table">
            <thead><tr><th><input type="checkbox" aria-label={__translateUiText("Chọn tất cả nội dung")} checked={allSelected} onChange={toggleAll} /></th><th>{__translateUiText("Nội dung")}</th><th>{__translateUiText("Tác giả")}</th><th>{__translateUiText("Trạng thái")}</th><th>{__translateUiText("Thao tác")}</th></tr></thead>
            <tbody>
              {state.items.map((item) => {
                const hidden = isHiddenContent(type, item);
                const deleted = Boolean(item.deletedAt);
                return (
                  <tr key={item.id}>
                    <td><input type="checkbox" aria-label={__translateUiValue((`Chọn ${contentTitle(type, item)}`))} checked={selected.includes(item.id)} onChange={() => toggleOne(item.id)} /></td>
                    <td>
                      {type === 'recipes' ? <Link to={`/cong-thuc/${item.slug}`}><strong>{__translateUiValue((item.title))}</strong></Link> : <strong>{__translateUiValue((contentTitle(type, item)))}</strong>}
                      {type !== 'recipes' && item.recipe && <small><Link to={`/cong-thuc/${item.recipe.slug}`}>{__translateUiValue((item.recipe.title))}</Link></small>}
                      <small>{type === 'recipes' ? `${__translateUiValue((CONTENT_STATUS_LABELS[item.status] || item.status))} · ${__translateUiValue((VISIBILITY_LABELS[item.visibility] || item.visibility))}` : __translateUiValue((`Tạo ${formatDate(item.createdAt)}`))}{__translateUiValue((deleted ? ' · đã xóa mềm' : ''))}</small>
                    </td>
                    <td><Link to={`/nguoi-dung/${item.author?.username}`}>@{__translateUiValue((item.author?.username))}</Link><small>{__translateUiValue((item.author?.profile?.displayName || '—'))}</small></td>
                    <td>
                      <span className={`status-badge status-${hidden ? 'rejected' : 'published'}`}>{__translateUiValue((hidden ? (deleted ? 'Đã xóa' : 'Đã ẩn') : 'Hiển thị'))}</span>
                      {type === 'recipes' && item.featuredAt && <small>{__translateUiText("Nổi bật")}</small>}
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        {hidden && <button className="text-button" type="button" disabled={working} onClick={() => act('RESTORE', [item.id])}>{__translateUiText("Khôi phục")}</button>}
                        {!hidden && <button className="text-button" type="button" disabled={working} onClick={() => act('HIDE', [item.id])}>{__translateUiText("Ẩn")}</button>}
                        {type === 'recipes' && !deleted && <button className="text-button" type="button" disabled={working} onClick={() => feature(item)}>{__translateUiValue((item.featuredAt ? 'Bỏ nổi bật' : 'Nổi bật'))}</button>}
                        {!deleted && <button className="text-button danger-text" type="button" disabled={working} onClick={() => act('DELETE', [item.id])}>{__translateUiText("Xóa")}</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {state.meta && state.meta.totalPages > 1 && (
        <div className="pagination">
          <button className="secondary-button" type="button" disabled={page <= 1 || working} onClick={() => setPage((current) => current - 1)}>{__translateUiText("Trang trước")}</button>
          <span>{__translateUiText("Trang")} {__translateUiValue((state.meta.page))}/{__translateUiValue((state.meta.totalPages))} · {__translateUiValue((`${state.meta.total} nội dung`))}</span>
          <button className="secondary-button" type="button" disabled={page >= state.meta.totalPages || working} onClick={() => setPage((current) => current + 1)}>{__translateUiText("Trang sau")}</button>
        </div>
      )}
    </div>
  );
}

function AuditLogManager() {
  const { accessToken } = useAuth();
  const [state, setState] = useState({ status: 'loading', logs: [], error: null });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      setState({ status: 'success', logs: await adminApi.auditLogs(accessToken), error: null });
    } catch (error) {
      setState({ status: 'error', logs: [], error });
    }
  }, [accessToken]);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => state.logs.slice(0, 50), [state.logs]);

  if (state.status === 'loading') return <LoadingState label="Đang tải nhật ký hoạt động..." />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={load} />;

  return (
    <div className="admin-panel">
      <div className="admin-toolbar"><p className="field-hint">{__translateUiText("50 sự kiện gần nhất.")}</p><button className="secondary-button" type="button" onClick={load}>{__translateUiText("Làm mới")}</button></div>
      {rows.length ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>{__translateUiText("Thời gian")}</th><th>{__translateUiText("Hành động")}</th><th>{__translateUiText("Người thực hiện")}</th><th>{__translateUiText("Đối tượng")}</th></tr></thead>
            <tbody>{rows.map((log) => <tr key={log.id}><td>{__translateUiValue((formatDate(log.createdAt)))}</td><td><strong>{__translateUiValue((log.action))}</strong></td><td>@{__translateUiValue((log.actor.username))}<small>{__translateUiValue((log.actor.role))}</small></td><td>{__translateUiValue((log.targetType))}<small>{__translateUiValue((log.targetId))}</small></td></tr>)}</tbody>
          </table>
        </div>
      ) : <EmptyState title={__translateUiText("Chưa có audit event")} />}
    </div>
  );
}
