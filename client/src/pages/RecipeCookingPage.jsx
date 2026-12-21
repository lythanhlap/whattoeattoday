import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { recipeApi } from '../services/apiClient.js';
import { ErrorState, LoadingState, NotFoundState } from '../features/recipes/RecipeStates.jsx';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { CookingStage } from '../features/recipes/cooking/CookingStage.jsx';
import { localizeText as __translateUiText } from '../lib/locale.js';
import { Icon } from '../components/Icon.jsx';

export function RecipeCookingPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { accessToken, user, isLoading } = useAuth();
  const [state, setState] = useState({ status: 'loading', recipe: null, error: null });

  const [retry, setRetry] = useState(0);
  const owner = user?.id ?? 'guest';
  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;
    setState({ status: 'loading', recipe: null, error: null });
    recipeApi.getBySlug(slug, accessToken).then(result => {
      if (!cancelled) setState({ status: 'success', recipe: result.recipe, error: null, owner, slug });
    }).catch(error => {
      if (!cancelled) setState({ status: error.code === 'RECIPE_NOT_FOUND' ? 'not-found' : 'error',
        recipe: null, error, owner, slug });
    });
    return () => { cancelled = true; };
  }, [accessToken, slug, isLoading, owner, retry]);

  useEffect(() => {
    document.body.classList.add('cook-mode-active');
    return () => document.body.classList.remove('cook-mode-active');
  }, []);

  useDocumentMeta({
    title: state.recipe ? `${state.recipe.title} — Chế độ nấu | Bếp Nhà` : 'Chế độ nấu | Bếp Nhà',
    description: state.recipe?.description || 'Nấu từng bước cùng Bếp Nhà, kèm đồng hồ và nguyên liệu.',
    url: window.location.href,
    type: 'website',
    noindex: true,
  });

  const backToRecipe = () => {
    const target = state.recipe?.slug || slug;
    navigate(target ? `/cong-thuc/${target}` : '/cong-thuc');
  };

  if (isLoading || state.owner !== owner || state.slug !== slug || state.status === 'loading') {
    return (
      <div className="cook-route">
        <LoadingState label={__translateUiText('Đang chuẩn bị căn bếp...')} />
      </div>
    );
  }

  if (state.status === 'not-found') {
    return (
      <div className="cook-route">
        <NotFoundState />
        <Link className="primary-button button-link" to="/cong-thuc">{__translateUiText('Về danh sách công thức')}</Link>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="cook-route">
        <ErrorState error={state.error} onRetry={() => setRetry(value => value + 1)} />
        <Link className="primary-button button-link" to="/cong-thuc">{__translateUiText('Về danh sách công thức')}</Link>
      </div>
    );
  }

  const { recipe } = state;
  if (!Array.isArray(recipe.steps) || recipe.steps.length === 0) {
    return (
      <div className="cook-route">
        <div className="cook-empty-state">
          <span className="state-icon" aria-hidden="true"><Icon name="chef" size={28} /></span>
          <h1>{__translateUiText('Công thức chưa có bước nấu')}</h1>
          <p>{__translateUiText('Công thức này chưa có hướng dẫn từng bước để mở chế độ nấu.')}</p>
          <Link className="primary-button button-link" to={`/cong-thuc/${recipe.slug}`}>{__translateUiText('Về công thức')}</Link>
        </div>
      </div>
    );
  }

  const requestedServings = Number(location.state?.servings);
  const servings = Number.isInteger(requestedServings) && requestedServings > 0
    ? requestedServings
    : (recipe.servings || 1);

  const shareResult = () => {
    if (!accessToken) {
      navigate('/dang-nhap', { state: { from: `/cong-thuc/${recipe.slug}` } });
      return;
    }
    navigate(`/cong-thuc/${recipe.slug}`, { state: { focusCooksnap: true } });
  };

  return (
    <CookingStage
      key={`${recipe.id}:${user?.id ?? "guest"}`}
      owner={user?.id}
      assistant={location.state?.assistant === true}
      recipe={recipe}
      servings={servings}
      isAuthenticated={Boolean(accessToken)}
      onExit={backToRecipe}
      onShare={shareResult}
    />
  );
}
