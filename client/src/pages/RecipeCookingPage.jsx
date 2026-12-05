import { useCallback, useEffect, useState } from 'react';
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
  const { accessToken } = useAuth();
  const [state, setState] = useState({ status: 'loading', recipe: null, error: null });

  const load = useCallback(async () => {
    setState({ status: 'loading', recipe: null, error: null });
    try {
      const result = await recipeApi.getBySlug(slug, accessToken);
      setState({ status: 'success', recipe: result.recipe, error: null });
    } catch (error) {
      setState({ status: error.code === 'RECIPE_NOT_FOUND' ? 'not-found' : 'error', recipe: null, error });
    }
  }, [accessToken, slug]);

  useEffect(() => { load(); }, [load]);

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

  if (state.status === 'loading') {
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
        <ErrorState error={state.error} onRetry={load} />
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
  const servings = Number.isFinite(requestedServings) && requestedServings > 0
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
      recipe={recipe}
      servings={servings}
      isAuthenticated={Boolean(accessToken)}
      onExit={backToRecipe}
      onShare={shareResult}
    />
  );
}
