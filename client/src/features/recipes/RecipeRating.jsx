import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../lib/locale.js';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '../../components/Icon.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { communityApi } from '../../services/apiClient.js';
import { STAR_VALUES, distributionShare, formatStars, starFill } from '../../utils/rating.js';

const STAR_LABELS = { 1: 'Chưa ngon', 2: 'Tạm được', 3: 'Ổn', 4: 'Ngon', 5: 'Tuyệt vời' };

export function StarRow({ average, size = 18 }) {
  return (
    <span className="star-row" aria-hidden="true">
      {STAR_VALUES.map((position) => (
        <span className="star-slot" key={position} style={{ width: size, height: size }}>
          <Icon name="star" size={size} className="star-empty" />
          <span className="star-fill" style={{ width: `${starFill(average, position) * 100}%` }}>
            <Icon name="star" size={size} className="star-full" />
          </span>
        </span>
      ))}
    </span>
  );
}

export function RecipeRating({ recipeId, authorId, onSummary }) {
  const { user, accessToken } = useAuth();
  const location = useLocation();
  const [state, setState] = useState({ status: 'loading', summary: null, error: null });
  const [hovered, setHovered] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [justRated, setJustRated] = useState(0);

  const apply = useCallback((summary) => {
    setState({ status: 'success', summary, error: null });
    onSummary?.(summary);
  }, [onSummary]);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const result = await communityApi.rating(recipeId, accessToken);
      apply(result.rating);
    } catch (error) {
      setState({ status: 'error', summary: null, error });
    }
  }, [recipeId, accessToken, apply]);

  useEffect(() => { load(); }, [load]);

  const isAuthor = Boolean(user && user.id === authorId);
  const summary = state.summary;
  const myStars = summary?.myStars ?? 0;
  const preview = hovered || myStars;

  const submit = async (stars) => {
    if (saving || stars === myStars) return;
    setSaving(true);
    setMessage('');
    try {
      const result = await communityApi.rate(recipeId, stars, accessToken);
      apply(result.rating);
      setJustRated(stars);
      setMessage(__translateUiValue((`Đã lưu đánh giá ${stars} sao. Cảm ơn bạn!`)));
    } catch (error) {
      setMessage(error.message || __translateUiText('Không thể lưu đánh giá. Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  const clear = async () => {
    setSaving(true);
    setMessage('');
    try {
      const result = await communityApi.removeRating(recipeId, accessToken);
      apply(result.rating);
      setJustRated(0);
      setMessage(__translateUiText('Đã xóa đánh giá của bạn.'));
    } catch (error) {
      setMessage(error.message || __translateUiText('Không thể xóa đánh giá. Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rating-section" aria-labelledby="rating-title">
      <h2 id="rating-title">{__translateUiText("Đánh giá món ăn")}</h2>

      {state.status === 'loading' && !summary && <div className="rating-skeleton skeleton-block" aria-hidden="true" />}
      {state.status === 'error' && (
        <p className="home-section-state" role="alert">{__translateUiText("Không thể tải đánh giá.")}{' '}
          <button className="text-button" type="button" onClick={load}>{__translateUiText("Thử lại")}</button>
        </p>
      )}

      {summary && (
        <div className="rating-layout">
          <div className="rating-summary">
            <strong className="rating-average">{summary.count ? formatStars(summary.average) : '–'}</strong>
            <StarRow average={summary.average} size={20} />
            <span className="rating-count">
              {__translateUiValue((summary.count ? `${summary.count} lượt đánh giá` : 'Chưa có đánh giá'))}
            </span>
            {summary.count > 0 && <span className="sr-only">{__translateUiValue((`Trung bình ${formatStars(summary.average)} trên 5 sao`))}</span>}
          </div>

          <ul className="rating-bars" aria-label={__translateUiText("Phân bố số sao")}>
            {[...STAR_VALUES].reverse().map((stars) => {
              const share = distributionShare(summary.distribution, stars, summary.count);
              return (
                <li key={stars}>
                  <span>{stars}<Icon name="star" size={12} /></span>
                  <span className="rating-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></span>
                  <span className="rating-bar-value">{summary.distribution?.[stars] || 0}</span>
                </li>
              );
            })}
          </ul>

          <div className="rating-mine">
            {isAuthor && <p className="rating-note">{__translateUiText("Đây là công thức của bạn, nên bạn không tự chấm điểm được.")}</p>}
            {!isAuthor && !accessToken && (
              <p className="rating-note">
                <Link to="/dang-nhap" state={{ from: location.pathname }}>{__translateUiText("Đăng nhập")}</Link>{' '}
                {__translateUiText("để chấm điểm món này.")}
              </p>
            )}
            {!isAuthor && accessToken && (
              <>
                <p className="rating-prompt">{__translateUiValue((myStars ? 'Bạn đã chấm' : 'Bạn đã nấu món này? Chấm điểm nhé'))}</p>
                <div className="rating-input" role="radiogroup" aria-label={__translateUiText("Chấm điểm món này")} onMouseLeave={() => setHovered(0)}>
                  {STAR_VALUES.map((stars) => (
                    <button
                      key={stars}
                      type="button"
                      role="radio"
                      aria-checked={myStars === stars}
                      aria-label={`${__translateUiValue((`${stars} sao`))} – ${__translateUiValue((STAR_LABELS[stars]))}`}
                      className={`rating-star${stars <= preview ? ' is-on' : ''}${justRated && stars <= justRated ? ' is-pop' : ''}`}
                      style={{ '--i': stars }}
                      disabled={saving}
                      onMouseEnter={() => setHovered(stars)}
                      onFocus={() => setHovered(stars)}
                      onBlur={() => setHovered(0)}
                      onClick={() => submit(stars)}
                    >
                      <Icon name="star" size={30} />
                    </button>
                  ))}
                </div>
                <p className="rating-hint" aria-hidden="true">{preview ? __translateUiValue((STAR_LABELS[preview])) : ' '}</p>
                {myStars > 0 && (
                  <button className="text-button" type="button" onClick={clear} disabled={saving}>{__translateUiText("Xóa đánh giá của tôi")}</button>
                )}
              </>
            )}
            {message && <p className="rating-message" role="status">{message}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
