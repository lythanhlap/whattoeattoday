import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPantryMealMatch, matchesPantryMealFilter } from '../../../../shared/pantryMealMatch.mjs';
import { Icon } from '../../components/Icon.jsx';
import { localizeText as __translateUiText } from '../../lib/locale.js';
import { recipeFinderApi } from '../../services/apiClient.js';
import { optimizedImageUrl } from '../../utils/image.js';
import { ErrorState, LoadingState } from './RecipeStates.jsx';

const roleLabels = { main: 'Món chính', vegetable: 'Món rau', soup: 'Món canh' };

function MealCard({ initialSlots, options, maxMissing }) {
  const [slots, setSlots] = useState(initialSlots);
  const selected = Object.entries(slots).map(([role, id]) => [role, options[role].find((recipe) => recipe.id === id)]);
  const recipes = selected.map(([, recipe]) => recipe);
  const match = getPantryMealMatch(recipes);

  return (
    <article className="pantry-meal" aria-label={`${__translateUiText("Mâm cơm")} · ${recipes[0].title}`}>
      <p className={`pantry-meal-summary ${match.missing.length ? 'pantry-need' : 'pantry-have'}`} aria-live="polite">
        {match.missing.length > 0
          ? <>{__translateUiText("Cần thêm:")} {match.missing.join(', ')}</>
          : __translateUiText("Đã có đủ loại nguyên liệu")}
      </p>
      <ul className="pantry-meal-dishes">
        {selected.map(([role, recipe]) => {
          const alternatives = options[role].filter((candidate) => {
            if (candidate.id === recipe.id) return false;
            const next = recipes.map((dish) => dish.id === recipe.id ? candidate : dish);
            return matchesPantryMealFilter(getPantryMealMatch(next), maxMissing);
          });
          const recipePath = `/cong-thuc/${encodeURIComponent(recipe.slug)}`;
          const roleLabel = __translateUiText(roleLabels[role]);
          return (
            <li className="pantry-meal-dish" key={role}>
              {recipe.coverImage?.secureUrl
                ? <img src={optimizedImageUrl(recipe.coverImage.secureUrl, { width: 160, height: 160 })} alt="" loading="lazy" width="56" height="56" />
                : <span className="pantry-meal-placeholder" aria-hidden="true"><Icon name="utensils" size={20} /></span>}
              <div className="pantry-meal-dish-body">
                <p className="pantry-meal-role">{roleLabel}</p>
                <Link className="pantry-meal-name" to={recipePath}>{recipe.title}</Link>
                {recipe.pantryMatch.missing.length > 0 && (
                  <p className="pantry-meal-dish-missing">
                    {__translateUiText("Cần thêm:")} {recipe.pantryMatch.missing.join(', ')}
                  </p>
                )}
                <div className="pantry-meal-actions">
                  <Link to={`${recipePath}/nau`} className="button-link secondary-button" aria-label={`${__translateUiText("Bắt đầu nấu")} · ${recipe.title}`}>
                    <Icon name="play" size={14} />{__translateUiText("Bắt đầu nấu")}
                  </Link>
                  {alternatives.length > 0 && (
                    <select
                      aria-label={`${__translateUiText("Đổi món")} · ${roleLabel} · ${recipe.title}`}
                      value=""
                      onChange={(event) => {
                        const id = event.target.value;
                        setSlots((current) => ({ ...current, [role]: id }));
                      }}
                    >
                      <option value="" disabled>{__translateUiText("Đổi món")}</option>
                      {alternatives.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
                    </select>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

export function PantryMeals({ items, staples, maxMissing }) {
  const [result, setResult] = useState({ status: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    recipeFinderApi.pantryMeals({ items, staples, maxMissing, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ status: 'success', data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ status: 'error', error });
      });
    return () => controller.abort();
  }, [items, staples, maxMissing, retry]);

  return (
    <section className="pantry-meals" aria-labelledby="pantry-meals-title" aria-busy={result.status === 'loading'}>
      <h2 id="pantry-meals-title">{__translateUiText("Mâm cơm từ tủ lạnh")}</h2>
      {result.status === 'loading' && <LoadingState label="Đang tìm mâm cơm…" />}
      {result.status === 'error' && (
        <ErrorState error={result.error} onRetry={() => {
          setResult({ status: 'loading' });
          setRetry((current) => current + 1);
        }} />
      )}
      {result.status === 'success' && (
        result.data.meals.length ? (
          <>
            <p className="pantry-meals-note">{__translateUiText("Kiểm tra lượng nguyên liệu đủ cho cả mâm trước khi nấu.")}</p>
            <div className="pantry-meal-grid">
              {result.data.meals.map((slots) => (
                <MealCard
                  key={slots.main}
                  initialSlots={slots}
                  options={result.data.options}
                  maxMissing={maxMissing}
                />
              ))}
            </div>
          </>
        ) : (
          <p className="pantry-meals-note" role="status">{__translateUiText("Chưa có mâm cơm phù hợp. Thử thêm nguyên liệu hoặc nới bộ lọc.")}</p>
        )
      )}
    </section>
  );
}
