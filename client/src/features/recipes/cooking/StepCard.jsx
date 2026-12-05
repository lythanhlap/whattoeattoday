import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';

export function StepCard({ step, direction = 'forward', totalSteps, headingRef }) {
  const stepNumber = step.stepNumber ?? 1;
  const paddedNumber = String(stepNumber).padStart(2, '0');

  return (
    <article className={`cook-step-card is-${direction}`}>
      <div className="cook-step-meta">
        <p className="cook-step-kicker">
          {__translateUiText("Bước")}
          <span>{__translateUiValue(stepNumber)}</span>
          <small>/ {__translateUiValue(totalSteps)}</small>
        </p>
        {step.durationMinutes > 0 && (
          <span className="cook-step-duration">
            <Icon name="clock" size={14} />
            {__translateUiValue(step.durationMinutes)} {__translateUiText("phút")}
          </span>
        )}
      </div>

      <span className="cook-step-watermark" aria-hidden="true">{paddedNumber}</span>

      <h2
        className="cook-step-instruction"
        id={`cook-step-${step.id}`}
        tabIndex={-1}
        ref={headingRef}
      >
        {__translateUiValue(step.instruction)}
      </h2>

      <span className="cook-step-steam" aria-hidden="true"><i /><i /><i /></span>
    </article>
  );
}
