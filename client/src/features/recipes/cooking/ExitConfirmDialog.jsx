import { useEffect, useRef } from 'react';
import { localizeText as __translateUiText, localizeUnit, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';

export function ExitConfirmDialog({ open, onStay, onLeave, timerLabel, completedCount, totalSteps }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="cook-dialog"
      aria-labelledby="cook-exit-title"
      aria-describedby="cook-exit-description"
      onClose={onStay}
      onClick={(event) => { if (event.target === dialogRef.current) onStay(); }}
    >
      <div className="cook-dialog-inner">
        <span className="cook-dialog-icon" aria-hidden="true"><Icon name="chef" size={26} /></span>
        <h2 id="cook-exit-title">{__translateUiText("Thoát chế độ nấu?")}</h2>
        <p id="cook-exit-description">
          {__translateUiText("Tiến trình của bạn được lưu trên thiết bị này. Bạn có thể quay lại và tiếp tục bất cứ lúc nào.")}
        </p>
        {timerLabel ? (
          <p className="cook-dialog-note">
            <Icon name="timer" size={16} />
            <span>{`${__translateUiText("Đồng hồ")} ${__translateUiValue(timerLabel)} ${__translateUiText("sẽ chạy tiếp khi bạn quay lại.")}`}</span>
          </p>
        ) : null}
        {completedCount > 0 ? (
          <p className="cook-dialog-note">
            <Icon name="check" size={16} />
            <span>{`${__translateUiText("Đã xong")} ${__translateUiValue(completedCount)}/${__translateUiValue(totalSteps)} ${localizeUnit(totalSteps, 'bước')}.`}</span>
          </p>
        ) : null}
        <div className="cook-dialog-actions">
          <button className="primary-button" type="button" onClick={onStay} autoFocus>
            {__translateUiText("Ở lại nấu")}
          </button>
          <button className="secondary-button" type="button" onClick={onLeave}>
            {__translateUiText("Thoát")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
