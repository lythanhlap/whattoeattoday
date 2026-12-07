import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../lib/locale.js';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon.jsx';
import { usePrefersReducedMotion } from '../../lib/useMotion.js';
import { recipeFinderApi } from '../../services/apiClient.js';
import { optimizedImageUrl } from '../../utils/image.js';

const TIME_OPTIONS = [
  { value: '', label: 'Bao lâu cũng được' },
  { value: '15', label: '≤ 15 phút' },
  { value: '30', label: '≤ 30 phút' },
  { value: '60', label: '≤ 1 giờ' },
];
const DIET_OPTIONS = [
  { value: '', label: 'Mọi chế độ' },
  { value: 'mon-chay', label: 'Món chay' },
  { value: 'eat-clean', label: 'Eat clean' },
];
const MIN_SPIN_MS = 1100;
const MAX_EXCLUDE = 30;

function Choice({ name, options, value, onChange }) {
  return (
    <div className="picker-choice" role="radiogroup" aria-label={__translateUiValue((name))}>
      {options.map((option) => (
        <button
          key={option.value || 'any'}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? 'is-active' : ''}
          onClick={() => onChange(option.value)}
        >
          {__translateUiValue((option.label))}
        </button>
      ))}
    </div>
  );
}

export function TonightPicker({ categories = [], teaserTitles = [] }) {
  const reducedMotion = usePrefersReducedMotion();
  const [maxTime, setMaxTime] = useState('');
  const [diet, setDiet] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [state, setState] = useState({ status: 'idle', recipe: null, candidates: 0, error: null });
  const [seen, setSeen] = useState([]);
  const [reelIndex, setReelIndex] = useState(0);
  const timerRef = useRef(0);

  const spinning = state.status === 'spinning';
  const reel = teaserTitles.length ? teaserTitles : ['Phở bò', 'Bánh xèo', 'Canh chua', 'Gỏi cuốn'];

  useEffect(() => {
    if (!spinning || reducedMotion) return undefined;
    timerRef.current = window.setInterval(() => setReelIndex((index) => index + 1), 90);
    return () => window.clearInterval(timerRef.current);
  }, [spinning, reducedMotion]);

  // Filters changed: earlier picks no longer describe the same pool.
  useEffect(() => { setSeen([]); }, [maxTime, diet, categoryId]);

  const spin = async (exclude = seen) => {
    setState((current) => ({ ...current, status: 'spinning', error: null }));
    const startedAt = Date.now();
    try {
      const payload = await recipeFinderApi.random({ maxTime, diet, categoryId, exclude });
      const wait = reducedMotion ? 0 : Math.max(0, MIN_SPIN_MS - (Date.now() - startedAt));
      if (wait) await new Promise((resolve) => { window.setTimeout(resolve, wait); });
      const recipe = payload.data.recipe;
      setState({ status: 'done', recipe, candidates: payload.meta.candidates, error: null });
      if (recipe) setSeen((current) => [...current, recipe.id].slice(-MAX_EXCLUDE));
    } catch (error) {
      setState({ status: 'error', recipe: null, candidates: 0, error });
    }
  };

  const restart = () => { setSeen([]); spin([]); };

  const recipe = state.recipe;
  const cover = optimizedImageUrl(recipe?.coverImage?.secureUrl, { width: 720, height: 540 });
  const exhausted = state.status === 'done' && !recipe && seen.length > 0;

  return (
    <div className="tonight-picker">
      <div className="tonight-controls">
        <Choice name="Thời gian nấu" options={TIME_OPTIONS} value={maxTime} onChange={setMaxTime} />
        <Choice name="Chế độ ăn" options={DIET_OPTIONS} value={diet} onChange={setDiet} />
        {categories.length > 0 && (
          <label className="tonight-select">
            <span className="sr-only">{__translateUiText("Danh mục")}</span>
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">{__translateUiText("Mọi danh mục")}</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{__translateUiValue((category.name))}</option>)}
            </select>
          </label>
        )}
        <button className="primary-button tonight-spin" type="button" onClick={() => spin()} disabled={spinning}>
          <Icon name="rotate" size={18} className={spinning ? 'is-spinning' : ''} />
          {__translateUiValue((spinning ? 'Đang chọn…' : state.status === 'done' && recipe ? 'Chọn món khác' : 'Chọn giúp tôi'))}
        </button>
      </div>

      <div className={`tonight-stage is-${state.status}`} aria-live="polite" aria-busy={spinning}>
        {state.status === 'idle' && (
          <div className="tonight-placeholder">
            <span className="tonight-dice" aria-hidden="true"><Icon name="utensils" size={30} /></span>
            <p>{__translateUiText("Chọn vài điều kiện rồi bấm \"Chọn giúp tôi\". Không ưng thì bấm lại, món đã xem sẽ không lặp lại.")}</p>
          </div>
        )}

        {spinning && (
          <div className="tonight-reel" aria-hidden="true">
            <span key={reelIndex}>{__translateUiValue((reel[reelIndex % reel.length]))}</span>
          </div>
        )}
        {spinning && <span className="sr-only">{__translateUiText("Đang chọn món…")}</span>}

        {state.status === 'error' && (
          <div className="tonight-placeholder" role="alert">
            <p>{__translateUiText("Không chọn được món lúc này.")}</p>
            <button className="secondary-button" type="button" onClick={() => spin()}>{__translateUiText("Thử lại")}</button>
          </div>
        )}

        {state.status === 'done' && !recipe && (
          <div className="tonight-placeholder">
            <p>{__translateUiValue((exhausted ? 'Bạn đã xem hết các món hợp điều kiện này.' : 'Chưa có món nào hợp điều kiện này. Thử nới thời gian hoặc đổi danh mục nhé.'))}</p>
            {exhausted && <button className="secondary-button" type="button" onClick={restart}>{__translateUiText("Xem lại từ đầu")}</button>}
          </div>
        )}

        {state.status === 'done' && recipe && (
          <article className="tonight-result" key={recipe.id}>
            <Link className="tonight-media" to={`/cong-thuc/${recipe.slug}`} tabIndex={-1} aria-hidden="true">
              {cover
                ? <img src={cover} alt="" width="720" height="540" />
                : <span className="tonight-media-placeholder"><Icon name="chef" size={40} /></span>}
            </Link>
            <div className="tonight-body">
              <p className="eyebrow">{__translateUiText("Hôm nay mình nấu")}</p>
              <h3><Link to={`/cong-thuc/${recipe.slug}`}>{__translateUiValue((recipe.title))}</Link></h3>
              <p className="tonight-meta">
                <span><Icon name="clock" size={15} />{__translateUiValue((recipe.totalTimeMinutes ? `${recipe.totalTimeMinutes} phút` : 'Linh hoạt'))}</span>
                {recipe.category?.name && <span><Icon name="book" size={15} />{__translateUiValue((recipe.category.name))}</span>}
              </p>
              {recipe.description && <p className="tonight-desc">{__translateUiValue((recipe.description))}</p>}
              <div className="tonight-actions">
                <Link className="primary-button button-link" to={`/cong-thuc/${recipe.slug}/nau`}><Icon name="play" size={16} />{__translateUiText("Vào bếp ngay")}</Link>
                <Link className="secondary-button button-link" to={`/cong-thuc/${recipe.slug}`}>{__translateUiText("Xem công thức")}</Link>
              </div>
              <p className="tonight-pool">{__translateUiValue((`Chọn ngẫu nhiên từ ${state.candidates} món phù hợp`))}</p>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
