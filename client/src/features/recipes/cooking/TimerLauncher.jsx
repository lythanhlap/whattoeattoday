import { useState } from 'react';
import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';

const QUICK_MINUTES = [1, 3, 5, 10, 15];

export function TimerLauncher({ step, onStart }) {
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState('5');
  const [error, setError] = useState('');
  const presetMinutes = step?.durationMinutes > 0 ? step.durationMinutes : null;

  const submit = (event) => {
    event.preventDefault();
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1 || value > 180) {
      setError(__translateUiText('Chọn từ 1 đến 180 phút.'));
      return;
    }
    setError('');
    setOpen(false);
    onStart(value * 60);
  };

  return (
    <section className="cook-timer-launcher" aria-labelledby="cook-timer-launch-title">
      <div className="cook-timer-launch-copy">
        <span className="cook-timer-orb" aria-hidden="true"><Icon name="timer" size={24} /></span>
        <div>
          <h2 id="cook-timer-launch-title">{__translateUiText("Đồng hồ bếp")}</h2>
          <p>{__translateUiText("Hẹn giờ để không bỏ lỡ bước này. Đồng hồ vẫn chạy khi bạn sang bước khác.")}</p>
        </div>
      </div>

      <div className="cook-timer-launch-actions">
        {presetMinutes ? (
          <button className="cook-preset-button" type="button" onClick={() => onStart(presetMinutes * 60)}>
            <Icon name="play" size={16} />
            {__translateUiText("Hẹn giờ")} {__translateUiValue(presetMinutes)} {__translateUiText("phút")}
          </button>
        ) : null}
        <button
          className="secondary-button"
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-controls="cook-custom-timer"
        >
          <Icon name="plus" size={15} />
          {__translateUiText("Tùy chỉnh")}
        </button>
      </div>

      {open && (
        <form className="cook-custom-timer" id="cook-custom-timer" onSubmit={submit}>
          <label htmlFor="cook-custom-minutes">{__translateUiText("Số phút")}</label>
          <input
            id="cook-custom-minutes"
            type="number"
            inputMode="numeric"
            min="1"
            max="180"
            step="1"
            value={minutes}
            onChange={(event) => { setMinutes(event.target.value); setError(''); }}
            aria-describedby={error ? 'cook-custom-error' : undefined}
          />
          <div className="cook-quick-minutes" aria-label={__translateUiText("Chọn nhanh số phút")}>
            {QUICK_MINUTES.map((value) => (
              <button
                key={value}
                type="button"
                className="cook-quick-minute"
                onClick={() => { setMinutes(String(value)); setError(''); }}
                aria-pressed={minutes === String(value)}
              >
                {__translateUiValue(value)}
              </button>
            ))}
          </div>
          <button className="primary-button" type="submit">
            <Icon name="play" size={15} />
            {__translateUiText("Bắt đầu")}
          </button>
          {error && <p className="form-error" id="cook-custom-error" role="alert">{__translateUiValue(error)}</p>}
        </form>
      )}
    </section>
  );
}
