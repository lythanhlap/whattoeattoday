import { localizeText as __translateUiText, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon.jsx';
import { PantryMeals } from '../features/recipes/PantryMeals.jsx';
import { PantryPhoto } from '../features/recipes/PantryPhoto.jsx';
import { RecipeCard } from '../features/recipes/RecipeCard.jsx';
import { EmptyState, ErrorState, SkeletonGrid } from '../features/recipes/RecipeStates.jsx';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { recipeFinderApi } from '../services/apiClient.js';
import { MAX_PANTRY_ITEMS, addPantryItems, pantryCoverage, parsePantryParam, removePantryItem } from '../utils/pantry.js';
import { buildWebPageJsonLd } from '../utils/seo.js';

const PAGE_SIZE = 12;
const QUICK_ITEMS = ['Trứng gà', 'Cà chua', 'Hành tây', 'Tỏi', 'Thịt ba chỉ', 'Tôm', 'Đậu phụ', 'Khoai tây', 'Cà rốt', 'Nấm', 'Sữa tươi', 'Bột mì'];
const MISSING_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: '0', label: 'Nấu được ngay' },
  { value: '2', label: 'Thiếu tối đa 2 món' },
];

function PantryMatch({ match }) {
  if (!match) return null;
  const coverage = pantryCoverage(match);
  const ready = match.missingCount === 0;
  return (
    <div className={`pantry-match${ready ? ' is-ready' : ''}`}>
      <div className="pantry-match-head">
        <strong>{__translateUiValue((ready ? 'Đủ nguyên liệu' : `Thiếu ${match.missingCount} nguyên liệu`))}</strong>
        <span>{coverage}%</span>
      </div>
      <span className="pantry-meter" aria-hidden="true"><span style={{ width: `${coverage}%` }} /></span>
      <p><span className="pantry-have">{__translateUiText("Đã có:")}</span> {match.matched.join(', ')}</p>
      {!ready && <p><span className="pantry-need">{__translateUiText("Cần thêm:")}</span> {match.missing.join(', ')}</p>}
    </div>
  );
}

export function PantryPage() {
  const { locale } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();
  const items = parsePantryParam(searchParams.get('items'));
  const itemsKey = items.join(',');
  const staples = searchParams.get('staples') !== 'false';
  const missingParam = MISSING_FILTERS.some((filter) => filter.value === searchParams.get('missing')) ? searchParams.get('missing') : '';
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState({ status: 'idle', items: [], meta: null, error: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const inputRef = useRef(null);
  const moreRequest = useRef(null);

  const pantryDescription = 'Nhập nguyên liệu đang có, Bếp Nhà gợi ý những món bạn nấu được ngay.';
  const pantryJsonLd = useMemo(
    () => buildWebPageJsonLd({
      origin: window.location.origin,
      path: '/tu-lanh',
      name: 'Nấu từ tủ lạnh | Bếp Nhà',
      description: pantryDescription,
      locale,
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Tủ lạnh', path: '/tu-lanh' },
      ],
    }),
    [locale],
  );

  useDocumentMeta({
    title: 'Nấu từ tủ lạnh | Bếp Nhà',
    description: pantryDescription,
    keywords: 'nấu từ tủ lạnh, gợi ý món ăn theo nguyên liệu, tận dụng thực phẩm, Bếp Nhà',
    url: `${window.location.origin}/tu-lanh`,
    jsonLd: pantryJsonLd,
    noindex: items.length > 0,
  });

  useEffect(() => {
    setLoadingMore(false);
    if (!itemsKey) {
      setResult({ status: 'idle', items: [], meta: null, error: null });
      return undefined;
    }
    const request = new AbortController();
    setResult((current) => ({ ...current, status: 'loading', error: null }));
    recipeFinderApi.pantry({
      items: itemsKey.split(','),
      staples,
      maxMissing: missingParam === '' ? undefined : Number(missingParam),
      limit: PAGE_SIZE,
      signal: request.signal,
    })
      .then((payload) => { if (!request.signal.aborted) setResult({ status: 'success', items: payload.data, meta: payload.meta, error: null }); })
      .catch((error) => { if (!request.signal.aborted) setResult({ status: 'error', items: [], meta: null, error }); });
    return () => {
      request.abort();
      moreRequest.current?.abort();
      moreRequest.current = null;
    };
  }, [itemsKey, staples, missingParam, reloadKey]);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === undefined || value === '' || value === null) next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next, { replace: true });
  };

  const setItems = (nextItems) => updateParams({ items: nextItems.join(',') });

  const addItems = (input) => {
    const { items: nextItems, rejected } = addPantryItems(items, input);
    if (rejected.overLimit.length) setNotice(`Tối đa ${MAX_PANTRY_ITEMS} nguyên liệu mỗi lần tìm.`);
    else if (rejected.tooShort.length || rejected.tooLong.length) setNotice('Tên nguyên liệu cần từ 2 đến 50 ký tự.');
    else setNotice('');
    if (nextItems.length !== items.length) setItems(nextItems);
  };

  const submitDraft = (event) => {
    event.preventDefault();
    addItems(draft);
    setDraft('');
  };

  const onDraftKeyDown = (event) => {
    if (event.key === ',') {
      event.preventDefault();
      addItems(draft);
      setDraft('');
    } else if (event.key === 'Backspace' && !draft && items.length) {
      setItems(items.slice(0, -1));
    }
  };

  const loadMore = async () => {
    if (!result.meta || moreRequest.current) return;
    const request = new AbortController();
    moreRequest.current = request;
    setLoadingMore(true);
    try {
      const payload = await recipeFinderApi.pantry({
        items,
        staples,
        maxMissing: missingParam === '' ? undefined : Number(missingParam),
        page: result.meta.page + 1,
        limit: PAGE_SIZE,
        signal: request.signal,
      });
      if (!request.signal.aborted) {
        setResult((current) => ({ ...current, items: [...current.items, ...payload.data], meta: payload.meta }));
      }
    } catch (error) {
      if (!request.signal.aborted) setNotice(error.message || 'Không thể tải thêm. Vui lòng thử lại.');
    } finally {
      if (moreRequest.current === request) {
        moreRequest.current = null;
        setLoadingMore(false);
      }
    }
  };

  const quickItems = QUICK_ITEMS.filter((item) => !items.some((entry) => entry.toLocaleLowerCase('vi') === item.toLocaleLowerCase('vi')));
  const hasMore = result.meta && result.meta.page < result.meta.totalPages;

  return (
    <section className="pantry-page">
      <div className="page-heading pantry-heading">
        <div>
          <p className="eyebrow"><Icon name="leaf" size={15} />{__translateUiText("Nấu từ tủ lạnh")}</p>
          <h1>{__translateUiText("Nhà đang có gì, nấu món đó.")}</h1>
          <p className="lead">{__translateUiText("Nhập những nguyên liệu bạn đang có. Bếp Nhà xếp các món theo số thứ còn thiếu, món nấu được ngay sẽ đứng đầu.")}</p>
        </div>
      </div>

      <div className="pantry-panel">
        <PantryPhoto items={items} onApply={(nextItems) => {
          setNotice('');
          setItems(nextItems);
          inputRef.current?.focus();
        }} />
        <form className="pantry-input" onSubmit={submitDraft} onClick={() => inputRef.current?.focus()}>
          <Icon name="utensils" size={20} />
          <ul className="pantry-chips" aria-label={__translateUiText("Nguyên liệu đang có")}>
            {items.map((item) => (
              <li key={item} className="pantry-chip">
                {__translateUiValue((item))}
                <button type="button" onClick={() => setItems(removePantryItem(items, item))} aria-label={__translateUiValue((`Bỏ nguyên liệu ${__translateUiValue(item)}`))}>
                  <Icon name="close" size={13} />
                </button>
              </li>
            ))}
          </ul>
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onDraftKeyDown}
            placeholder={__translateUiValue((items.length ? 'Thêm nguyên liệu…' : 'Ví dụ: trứng, cà chua, hành lá'))}
            aria-label={__translateUiText("Thêm nguyên liệu, nhấn Enter hoặc dấu phẩy để thêm")}
            maxLength={200}
          />
          <button className="primary-button" type="submit" disabled={!draft.trim()}>{__translateUiText("Thêm")}</button>
        </form>
        {notice && <p className="pantry-notice" role="status">{__translateUiValue((notice))}</p>}

        {quickItems.length > 0 && items.length < MAX_PANTRY_ITEMS && (
          <div className="pantry-quick" aria-label={__translateUiText("Thêm nhanh")}>
            <span>{__translateUiText("Thêm nhanh:")}</span>
            {quickItems.slice(0, 8).map((item) => (
              <button key={item} type="button" className="keyword-chip" onClick={() => addItems(item)}>
                <Icon name="plus" size={13} />{__translateUiValue((item))}
              </button>
            ))}
          </div>
        )}

        <div className="pantry-options">
          <label className="pantry-toggle">
            <input type="checkbox" checked={staples} onChange={(event) => updateParams({ staples: event.target.checked ? '' : 'false' })} />
            <span>{__translateUiText("Nhà đã có gia vị cơ bản (muối, đường, nước mắm, dầu ăn…)")}</span>
          </label>
          <div className="pantry-segmented" role="radiogroup" aria-label={__translateUiText("Mức thiếu nguyên liệu")}>
            {MISSING_FILTERS.map((filter) => (
              <button
                key={filter.value || 'all'}
                type="button"
                role="radio"
                aria-checked={missingParam === filter.value}
                className={missingParam === filter.value ? 'is-active' : ''}
                onClick={() => updateParams({ missing: filter.value })}
              >
                {__translateUiValue((filter.label))}
              </button>
            ))}
          </div>
        </div>
      </div>

      {itemsKey && (
        <PantryMeals
          key={JSON.stringify([itemsKey, staples, missingParam])}
          items={itemsKey}
          staples={staples}
          maxMissing={missingParam === '' ? undefined : Number(missingParam)}
        />
      )}

      <div className="pantry-results" aria-live="polite" aria-busy={result.status === 'loading'}>
        {result.status === 'idle' && (
          <EmptyState title="Tủ lạnh của bạn đang trống" icon="leaf">
            <p>{__translateUiText("Thêm ít nhất một nguyên liệu, hoặc chọn nhanh ở trên để bắt đầu.")}</p>
          </EmptyState>
        )}
        {result.status === 'loading' && <SkeletonGrid count={6} />}
        {result.status === 'error' && <ErrorState error={result.error} onRetry={() => setReloadKey((key) => key + 1)} />}
        {result.status === 'success' && result.items.length === 0 && (
          <EmptyState title="Chưa tìm thấy món phù hợp" icon="search">
            <p>{__translateUiText("Thử thêm nguyên liệu khác, bật gia vị cơ bản hoặc chọn \"Tất cả\" để xem những món còn thiếu vài thứ.")}</p>
          </EmptyState>
        )}
        {result.status === 'success' && result.items.length > 0 && (
          <>
            <p className="pantry-count">{__translateUiValue((`Tìm thấy ${result.meta.total} món`))}</p>
            <div className="recipe-grid pantry-grid">
              {result.items.map((recipe) => (
                <div className="pantry-result" key={recipe.id}>
                  <RecipeCard recipe={recipe} />
                  <PantryMatch match={recipe.pantryMatch} />
                </div>
              ))}
            </div>
            {hasMore && (
              <div className="pantry-more">
                <button className="secondary-button" type="button" onClick={loadMore} disabled={loadingMore}>
                  {__translateUiValue((loadingMore ? 'Đang tải…' : 'Xem thêm món'))}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <p className="pantry-footer">
        {__translateUiText("Chưa biết nấu gì?")} <Link to="/trang-chu#hom-nay-nau-gi">{__translateUiText("Để Bếp Nhà chọn giúp một món")}</Link>
      </p>
    </section>
  );
}
