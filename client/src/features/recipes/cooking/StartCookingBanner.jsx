import { Link } from 'react-router-dom';
import { canAssist } from './assistant.js';
import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';

function estimatedMinutes(recipe, steps) {
  if (recipe.totalTimeMinutes) return recipe.totalTimeMinutes;
  if (recipe.cookTimeMinutes) return recipe.cookTimeMinutes;
  const stepTotal = steps.reduce((total, step) => total + (step.durationMinutes || 0), 0);
  return stepTotal || null;
}

export function StartCookingBanner({ recipe, servings }) {
  const steps = Array.isArray(recipe.steps) ? recipe.steps : [];
  if (!steps.length) return null;

  const minutes = estimatedMinutes(recipe, steps);
  const servingCount = servings || recipe.servings;
  const linkState = servingCount ? { servings: servingCount } : undefined;

  return (
    <section className="cook-start-banner" aria-labelledby="cook-start-title">
      <span className="cook-start-watermark" aria-hidden="true"><Icon name="chef" size={150} /></span>
      <div className="cook-start-copy">
        <p className="cook-start-eyebrow"><Icon name="flame" size={14} />{__translateUiText("Chế độ nấu")}</p>
        <h2 id="cook-start-title">{__translateUiText("Sẵn sàng vào bếp?")}</h2>
        <p>{__translateUiText("Từng bước một, kèm đồng hồ và nguyên liệu ngay bên cạnh.")}</p>
        <ul className="cook-start-meta">
          <li><Icon name="utensils" size={14} />{__translateUiValue((`${steps.length} bước`))}</li>
          {minutes ? <li><Icon name="clock" size={14} />{__translateUiValue((`${minutes} phút`))}</li> : null}
          {servingCount ? <li><Icon name="users" size={14} />{__translateUiValue((`${servingCount} phần`))}</li> : null}
        </ul>
      </div>
      <Link className="cook-start-button button-link" to={`/cong-thuc/${recipe.slug}/nau`} state={linkState}>
        <span className="cook-start-button-icon" aria-hidden="true"><Icon name="play" size={17} /></span>
        <span>
          <strong>{__translateUiText("Bắt đầu nấu")}</strong>
          <small>{__translateUiText("Có đồng hồ theo từng bước")}</small>
        </span>
        <Icon name="arrow-right" size={18} />
      </Link>
      {canAssist(recipe) && (
        <Link className="cook-start-button button-link" to={`/cong-thuc/${recipe.slug}/nau`}
          state={{ ...linkState, assistant: true }}>
          <Icon name="sparkles" size={18} />
          <strong>{__translateUiText('Nấu cùng AI')}</strong>
        </Link>
      )}
    </section>
  );
}
