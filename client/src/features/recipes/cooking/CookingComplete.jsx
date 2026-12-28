import { localizeText as __translateUiText, localizeUnit, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';
import { formatElapsed } from '../../../utils/cookTimer.js';

export function CookingComplete({
  recipe,
  elapsedMs,
  completedCount,
  totalSteps,
  isAuthenticated,
  onCookAgain,
  onBack,
  onShare,
}) {
  const elapsed = formatElapsed(elapsedMs);
  const elapsedLabel = elapsed.hours > 0
    ? (
      <>
        <strong>{__translateUiValue(elapsed.hours)}</strong> {localizeUnit(elapsed.hours, 'giờ')}{' '}
        <strong>{__translateUiValue(elapsed.minutes)}</strong> {localizeUnit(elapsed.minutes, 'phút')}
      </>
    )
    : elapsed.minutes > 0
      ? (
        <>
          <strong>{__translateUiValue(elapsed.minutes)}</strong> {localizeUnit(elapsed.minutes, 'phút')}
        </>
      )
      : __translateUiText("Vừa xong");

  return (
    <section className="cook-complete" aria-labelledby="cook-complete-title">
      <div className="cook-confetti" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, index) => (
          <span
            key={index}
            style={{
              '--confetti-x': `${(index * 37) % 100}%`,
              '--confetti-delay': `${(index % 7) * 0.09}s`,
              '--confetti-rotate': `${(index * 53) % 180}deg`,
              '--confetti-drift': `${((index % 5) - 2) * 18}px`,
            }}
          />
        ))}
      </div>

      <div className="cook-complete-inner">
        <p className="cook-start-eyebrow"><Icon name="sparkles" size={14} />{__translateUiText("Hoàn thành")}</p>
        <span className="cook-complete-stamp" aria-hidden="true"><Icon name="check" size={38} /></span>
        <h1 id="cook-complete-title">{__translateUiText("Bữa ăn đã sẵn sàng")}</h1>
        <p className="cook-complete-lead">
          {__translateUiText("Bạn đã nấu xong")} <strong>{__translateUiValue(recipe.title)}</strong>.
          {__translateUiText(" Chụp lại thành quả và chia sẻ với căn bếp khác nhé.")}
        </p>

        <div className="cook-complete-stats">
          <div>
            <span aria-hidden="true"><Icon name="clock" size={18} /></span>
            <strong>{elapsedLabel}</strong>
            <small>{__translateUiText("thời gian đã nấu")}</small>
          </div>
          <div>
            <span aria-hidden="true"><Icon name="utensils" size={18} /></span>
            <strong>{__translateUiValue(completedCount || totalSteps)}/{__translateUiValue(totalSteps)}</strong>
            <small>{localizeUnit(totalSteps, 'bước hoàn thành')}</small>
          </div>
        </div>

        <div className="cook-complete-actions">
          <button className="primary-button" type="button" onClick={onShare}>
            <Icon name="camera" size={17} />
            {__translateUiText(isAuthenticated ? 'Chụp ảnh thành quả' : 'Đăng nhập để chia sẻ ảnh')}
          </button>
          <button className="secondary-button" type="button" onClick={onCookAgain}>
            <Icon name="rotate" size={16} />
            {__translateUiText("Nấu lại")}
          </button>
          <button className="text-button" type="button" onClick={onBack}>
            <Icon name="arrow-left" size={15} />
            {__translateUiText("Về công thức")}
          </button>
        </div>
      </div>
    </section>
  );
}
