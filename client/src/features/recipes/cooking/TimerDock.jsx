import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';
import { TIMER_STATUS, formatTimer } from '../../../utils/cookTimer.js';

export function TimerDock({ timer, remainingMs, remainingRatio, onPause, onResume, onAddMinute, onFocusTimer }) {
  if (!timer) return null;
  const isDone = timer.status === TIMER_STATUS.DONE;
  const isPaused = timer.status === TIMER_STATUS.PAUSED;

  return (
    <aside className={`cook-dock${isDone ? ' is-done' : ''}`} aria-label={__translateUiText(isDone ? 'Hết giờ' : isPaused ? 'Đồng hồ đang tạm dừng' : 'Đồng hồ đang chạy')}>
      <button className="cook-dock-main" type="button" onClick={onFocusTimer}>
        <span className="cook-dock-ring" style={{ '--timer-left': `${remainingRatio * 360}deg` }} aria-hidden="true" />
        <span className="cook-dock-copy">
          <strong>{formatTimer(remainingMs)}</strong>
          <small>{isDone ? __translateUiText("Hết giờ") : __translateUiValue(timer.label)}</small>
        </span>
      </button>
      {!isDone && (
        <button
          className="cook-dock-button"
          type="button"
          onClick={isPaused ? onResume : onPause}
          aria-label={__translateUiText(isPaused ? 'Tiếp tục đồng hồ' : 'Tạm dừng đồng hồ')}
        >
          <Icon name={isPaused ? 'play' : 'pause'} size={16} />
        </button>
      )}
      <button className="cook-dock-button" type="button" onClick={onAddMinute} aria-label={__translateUiText("Thêm một phút")}>
        <Icon name="plus" size={16} />
      </button>
    </aside>
  );
}
