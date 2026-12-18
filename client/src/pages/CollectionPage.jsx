import { localizeText as __translateUiText, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { communityApi } from '../services/apiClient.js';
import { EmptyState, ErrorState, LoadingState, NotFoundState } from '../features/recipes/RecipeStates.jsx';
import { RecipeCard } from '../features/recipes/RecipeCard.jsx';
import { Icon } from '../components/Icon.jsx';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { optimizedImageUrl } from '../utils/image.js';
import { buildWebPageJsonLd } from '../utils/seo.js';

function UnavailableRecipe({ recipe }) {
  return (
    <article className="recipe-card is-unavailable">
      <span className="recipe-card-media" aria-hidden="true">
        <span className="recipe-card-image recipe-card-placeholder"><Icon name="lock" size={34} /></span>
      </span>
      <div className="recipe-card-body">
        <p className="recipe-category">{__translateUiText("Không còn khả dụng")}</p>
        <h2>{__translateUiValue((recipe.title))}</h2>
        <p className="recipe-card-desc">{__translateUiText("Công thức này đã bị ẩn, bị xóa hoặc tác giả không còn hoạt động. Bạn vẫn có thể bỏ lưu trong kho cá nhân.")}</p>
      </div>
    </article>
  );
}

export function CollectionPage() {
  const { id } = useParams(); const { locale } = useLocale(); const { accessToken } = useAuth();
  const [state, setState] = useState({ status: 'loading', collection: null, error: null });
  const load = useCallback(async () => { setState({ status: 'loading', collection: null, error: null }); try { const result = await communityApi.getCollection(id, accessToken); setState({ status: 'success', collection: result.collection, error: null }); } catch (error) { setState({ status: error.code === 'COLLECTION_NOT_FOUND' ? 'not-found' : 'error', collection: null, error }); } }, [accessToken, id]);
  useEffect(() => { load(); }, [load]);
  const isIndexableCollection = state.status === 'success' && state.collection?.visibility === 'PUBLIC';
  const collectionDescription = state.collection?.description || (state.collection
    ? `Các món ăn được lưu bởi ${state.collection.owner?.profile?.displayName || state.collection.owner?.username}.`
    : undefined);
  const collectionJsonLd = useMemo(() => {
    if (!isIndexableCollection || !state.collection) return null;
    return buildWebPageJsonLd({
      origin: window.location.origin,
      path: `/bo-suu-tap/${state.collection.id}`,
      type: 'CollectionPage',
      name: state.collection.name,
      description: collectionDescription,
      locale,
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: state.collection.name, path: `/bo-suu-tap/${state.collection.id}` },
      ],
    });
  }, [collectionDescription, isIndexableCollection, locale, state.collection]);
  useDocumentMeta({
    title: state.collection ? `${state.collection.name} | Bếp Nhà` : 'Bộ sưu tập | Bếp Nhà',
    description: collectionDescription,
    url: `${window.location.origin}/bo-suu-tap/${encodeURIComponent(id || '')}`,
    image: state.collection?.coverImage?.secureUrl,
    imageAlt: state.collection ? `Ảnh đại diện bộ sưu tập ${state.collection.name}` : undefined,
    jsonLd: collectionJsonLd,
    noindex: !isIndexableCollection,
  });
  if (state.status === 'loading') return <LoadingState label="Đang tải bộ sưu tập..." />;
  if (state.status === 'not-found') return <NotFoundState />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={load} />;
  const { collection } = state;
  return (
    <section className="collection-page">
      <Link className="back-link" to="/tai-khoan">{__translateUiText("← Kho cá nhân")}</Link>
      <p className="eyebrow">{__translateUiValue((collection.visibility === 'PUBLIC' ? 'Bộ sưu tập công khai' : 'Bộ sưu tập riêng tư'))}</p>
      <h1>{__translateUiValue((collection.name))}</h1>
      {collection.coverImage?.secureUrl && (
        <img className="collection-cover-large" src={optimizedImageUrl(collection.coverImage.secureUrl, { width: 1200, height: 420 })} alt={__translateUiValue((`Ảnh đại diện bộ sưu tập ${collection.name}`))} width="1200" height="420" />
      )}
      <p className="lead">{__translateUiValue((collection.description || `Các món ăn được lưu bởi ${collection.owner?.profile?.displayName || collection.owner?.username}.`))}</p>
      {collection.bookmarks.length ? <div className="recipe-grid">{collection.bookmarks.map((bookmark) => (bookmark.recipe.available === false
        ? <UnavailableRecipe key={`${bookmark.userId}-${bookmark.recipeId}`} recipe={bookmark.recipe} />
        : <RecipeCard key={`${bookmark.userId}-${bookmark.recipeId}`} recipe={bookmark.recipe} />))}</div> : <EmptyState title={__translateUiText("Bộ sưu tập chưa có công thức")}><p>{__translateUiText("Hãy lưu một công thức vào bộ sưu tập này.")}</p></EmptyState>}
    </section>
  );
}
