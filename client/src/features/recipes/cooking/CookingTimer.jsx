import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';
import { TIMER_STATUS, formatTimer } from '../../../utils/cookTimer.js';

const STATUS_LABELS = {
  [TIMER_STATUS.RUNNING]: 'Đang chạy',
  [TIMER_STATUS.PAUSED]: 'Tạm dừng',
  [TIMER_STATUS.DONE]: 'Hết giờ',
};

export function CookingTimer({ timer, remainingMs, remainingRatio, onPause, onResume, onAddMinute, onReset, onDismiss }) {
  const isDone = timer.status === TIMER_STATUS.DONE;
  const isPaused = timer.status === TIMER_STATUS.PAUSED;
  const isWarning = !isDone && !isPaused && remainingMs <= 60_000;
  const statusLabel = STATUS_LABELS[timer.status] || STATUS_LABELS[TIMER_STATUS.RUNNING];
  const className = [
    'cook-timer',
    isDone ? 'is-done' : '',
    isPaused ? 'is-paused' : '',
    isWarning ? 'is-warning' : '',
  ].filter(Boolean).join(' ');

  return (
    <section className={className} aria-label={`${__translateUiText("Đồng hồ bếp")} ${__translateUiValue(timer.label)}`}>
      <div className="cook-timer-clock" role="timer" aria-live="off">
        <span
          className="cook-timer-ring"
          style={{ '--timer-left': `${remainingRatio * 360}deg` }}
          aria-hidden="true"
        />
        <span className="cook-timer-face" aria-hidden="true">
          <strong>{formatTimer(remainingMs)}</strong>
          <small>{__translateUiText(statusLabel)}</small>
        </span>
      </div>

      <div className="cook-timer-body">
        <p className="cook-timer-label">
          <Icon name="timer" size={15} />
          {__translateUiValue(timer.label)}
        </p>
        <p className="cook-timer-message">
          {isDone
            ? __translateUiText("Đã hết giờ. Kiểm tra món và bấm tắt khi đã xong.")
            : isPaused
              ? __translateUiText("Đồng hồ đang tạm dừng. Bấm tiếp tục khi bạn sẵn sàng.")
              : __translateUiText("Đồng hồ vẫn chạy khi bạn chuyển sang bước khác.")}
        </p>
        <div className="cook-timer-actions">
          {!isDone && (
            <button
              className="cook-control is-primary"
              type="button"
              onClick={isPaused ? onResume : onPause}
              aria-label={__translateUiText(isPaused ? 'Tiếp tục đồng hồ' : 'Tạm dừng đồng hồ')}
            >
              <Icon name={isPaused ? 'play' : 'pause'} size={16} />
              {__translateUiText(isPaused ? 'Tiếp tục' : 'Tạm dừng')}
            </button>
          )}
          <button className="cook-control" type="button" onClick={onAddMinute} aria-label={__translateUiText("Thêm một phút")}>
            <Icon name="plus" size={15} />
            {__translateUiText("1 phút")}
          </button>
          <button className="cook-control" type="button" onClick={onReset} aria-label={__translateUiText("Đặt lại đồng hồ")}>
            <Icon name="rotate" size={15} />
            {__translateUiText("Đặt lại")}
          </button>
          <button className="cook-control is-quiet" type="button" onClick={onDismiss} aria-label={__translateUiText("Tắt đồng hồ")}>
            <Icon name="close" size={15} />
            {__translateUiText("Tắt")}
          </button>
        </div>
      </div>

      {isDone && <span className="cook-timer-steam" aria-hidden="true"><i /><i /><i /></span>}
    </section>
  );
}
