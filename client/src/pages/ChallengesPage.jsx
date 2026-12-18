import { getIntlLocale, localizeText as __translateUiText, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { challengeApi } from '../services/apiClient.js';
import { EmptyState, ErrorState, LoadingState } from '../features/recipes/RecipeStates.jsx';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { optimizedImageUrl } from '../utils/image.js';
import { buildWebPageJsonLd } from '../utils/seo.js';

const STATUS_LABELS = {
  DRAFT: 'Bản nháp',
  UPCOMING: 'Sắp diễn ra',
  ACTIVE: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  ARCHIVED: 'Đã lưu trữ',
};

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(getIntlLocale(), { dateStyle: 'medium' }).format(new Date(value));
}

export function ChallengesPage() {
  const { locale } = useLocale();
  const { user, accessToken } = useAuth();
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ status: 'loading', items: [], meta: null, error: null });
  const [createState, setCreateState] = useState({ status: 'idle', error: null });
  const [formKey, setFormKey] = useState(0);
  const canCreate = ['EDITOR', 'ADMIN'].includes(user?.role);

  const challengesDescription = 'Tham gia thử thách đang diễn ra bằng công thức public của bạn.';
  const challengesJsonLd = useMemo(
    () => buildWebPageJsonLd({
      origin: window.location.origin,
      path: '/thu-thach',
      type: 'CollectionPage',
      name: 'Thử thách nấu ăn | Bếp Nhà',
      description: challengesDescription,
      locale,
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Thử thách', path: '/thu-thach' },
      ],
    }),
    [locale],
  );

  useDocumentMeta({
    title: 'Thử thách nấu ăn | Bếp Nhà',
    description: challengesDescription,
    keywords: 'thử thách nấu ăn, cộng đồng bếp nhà, thi nấu ăn online, Bếp Nhà',
    url: `${window.location.origin}/thu-thach`,
    jsonLd: challengesJsonLd,
  });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const result = await challengeApi.list({ page, status: statusFilter || undefined });
      setState({ status: 'success', items: result.data, meta: result.meta, error: null });
    } catch (error) {
      setState({ status: 'error', items: [], meta: null, error });
    }
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const createChallenge = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      title: String(form.get('title') || '').trim(),
      description: String(form.get('description') || '').trim() || null,
      bannerUrl: String(form.get('bannerUrl') || '').trim() || null,
      startsAt: new Date(form.get('startsAt')).toISOString(),
      endsAt: new Date(form.get('endsAt')).toISOString(),
      status: form.get('status'),
    };
    setCreateState({ status: 'submitting', error: null });
    try {
      await challengeApi.create(input, accessToken);
      setCreateState({ status: 'success', error: null });
      setFormKey((value) => value + 1);
      setStatusFilter('');
      setPage(1);
      load();
    } catch (error) {
      setCreateState({ status: 'error', error });
    }
  };

  return (
    <section className="challenges-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{__translateUiText("Thử thách")}</p>
          <h1>{__translateUiText("Cùng nấu theo chủ đề")}</h1>
          <p className="lead">{__translateUiText("Tham gia thử thách đang diễn ra bằng công thức public của bạn.")}</p>
        </div>
      </div>

      <form className="challenge-filter" onSubmit={(event) => event.preventDefault()}>
        <label>{__translateUiText("\n          Trạng thái\n          ")}<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label={__translateUiText("Lọc thử thách theo trạng thái")}>
            <option value="">{__translateUiText("Tất cả")}</option>
            <option value="ACTIVE">{__translateUiText("Đang diễn ra")}</option>
            <option value="UPCOMING">{__translateUiText("Sắp diễn ra")}</option>
            <option value="ENDED">{__translateUiText("Đã kết thúc")}</option>
          </select>
        </label>
      </form>

      {canCreate && (
        <details className="challenge-create">
          <summary>{__translateUiText("Tạo thử thách mới")}</summary>
          <form key={formKey} className="challenge-form" onSubmit={createChallenge}>
            <label>{__translateUiText("Tiêu đề")}<input name="title" required minLength="5" maxLength="150" /></label>
            <label>{__translateUiText("Mô tả")}<textarea name="description" rows="3" maxLength="2000" /></label>
            <label>{__translateUiText("Banner URL")}<input name="bannerUrl" type="url" placeholder="https://..." /></label>
            <div className="form-grid">
              <label>{__translateUiText("Bắt đầu")}<input name="startsAt" type="datetime-local" required /></label>
              <label>{__translateUiText("Kết thúc")}<input name="endsAt" type="datetime-local" required /></label>
              <label>{__translateUiText("Trạng thái")}<select name="status" defaultValue="DRAFT"><option value="DRAFT">{__translateUiText("Lưu nháp")}</option><option value="ACTIVE">{__translateUiText("Công khai ngay")}</option></select></label>
            </div>
            {createState.error && <p className="form-error" role="alert">{__translateUiValue((createState.error.message))}</p>}
            {createState.status === 'success' && <p className="form-success" role="status">{__translateUiText("Đã tạo thử thách.")}</p>}
            <div className="form-actions">
              <button className="primary-button" type="submit" disabled={createState.status === 'submitting'}>
                {__translateUiValue((createState.status === 'submitting' ? 'Đang tạo...' : 'Tạo thử thách'))}
              </button>
            </div>
          </form>
        </details>
      )}

      {state.status === 'loading' && <LoadingState label="Đang tải thử thách..." />}
      {state.status === 'error' && <ErrorState error={state.error} onRetry={load} />}
      {state.status === 'success' && (state.items.length === 0 ? (
        <EmptyState title={__translateUiText("Chưa có thử thách")}>
          <p>{__translateUiText("Hãy quay lại khi cộng đồng mở thử thách mới.")}</p>
        </EmptyState>
      ) : (
        <>
          <div className="challenge-grid">
            {state.items.map((challenge) => (
              <article className="challenge-card" key={challenge.id}>
                {challenge.bannerUrl && <img src={optimizedImageUrl(challenge.bannerUrl, { width: 1200, height: 600 })} alt={__translateUiValue((`Banner thử thách ${challenge.title}`))} loading="lazy" width="1200" height="600" />}
                <div className="challenge-card-body">
                  <span className={`status-badge status-${challenge.status.toLowerCase()}`}>{__translateUiValue((STATUS_LABELS[challenge.status]))}</span>
                  <h2><Link to={`/thu-thach/${challenge.id}`}>{__translateUiValue((challenge.title))}</Link></h2>
                  <p>{__translateUiValue((challenge.description || 'Tham gia bằng công thức public của bạn.'))}</p>
                  <small>{__translateUiValue((formatDate(challenge.startsAt)))}{__translateUiText(" – ")}{__translateUiValue((formatDate(challenge.endsAt)))}</small>
                  <small>{__translateUiValue((`${challenge.entryCount} công thức tham gia`))}</small>
                </div>
              </article>
            ))}
          </div>
          {state.meta?.totalPages > 1 && (
            <div className="pagination" aria-label={__translateUiText("Phân trang thử thách")}>
              <button className="secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>{__translateUiText("Trước")}</button>
              <span>{__translateUiText("Trang")} {__translateUiValue((state.meta.page))} / {__translateUiValue((state.meta.totalPages))}</span>
              <button className="secondary-button" type="button" disabled={page >= state.meta.totalPages} onClick={() => setPage((value) => value + 1)}>{__translateUiText("Sau")}</button>
            </div>
          )}
        </>
      ))}
    </section>
  );
}
