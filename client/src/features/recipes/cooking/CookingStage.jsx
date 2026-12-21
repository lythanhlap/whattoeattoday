import { useCallback, useEffect, useRef, useState } from 'react';
import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';
import {
  TIMER_STATUS,
  getRemainingMs,
  timerRemainingRatio,
} from '../../../utils/cookTimer.js';
import { playChime, vibrateTimerDone } from './chime.js';
import { useCookingSession } from './useCookingSession.js';
import { useNow } from './useNow.js';
import { useWakeLock } from './useWakeLock.js';
import { StepCard } from './StepCard.jsx';
import { CookingTimer } from './CookingTimer.jsx';
import { TimerLauncher } from './TimerLauncher.jsx';
import { TimerDock } from './TimerDock.jsx';
import { IngredientDrawer } from './IngredientDrawer.jsx';
import { ExitConfirmDialog } from './ExitConfirmDialog.jsx';
import { CookingComplete } from './CookingComplete.jsx';

import { useAssistantTrial } from './useAssistantTrial.js';
import { AssistantPanel } from './AssistantPanel.jsx';
import { canAssist } from './assistant.js';

export function CookingStage({ recipe, servings: requested, owner, isAuthenticated, onExit, onShare, assistant }) {
  const [showAssistant, setShowAssistant] = useState(assistant);
  const session = useCookingSession(recipe, requested, owner);
  const servings = session.servings;
  const trial = useAssistantTrial(assistant && canAssist(recipe), session);
  const leave = () => {
    trial.end('exit');
    onExit();
  };
  const activeTimer = session.timer;
  const activeStep = session.currentStep;
  const completeTimer = session.completeTimer;
  const [direction, setDirection] = useState('forward');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSection, setDrawerSection] = useState('ingredients');
  const [exitOpen, setExitOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [timerInView, setTimerInView] = useState(true);
  const announcementSeq = useRef(0);
  const scrollRef = useRef(null);
  const headingRef = useRef(null);
  const timerRef = useRef(null);
  const previousStatusRef = useRef(session.timer?.status);
  const previousTitleRef = useRef('');
  const lastMinuteTimerRef = useRef(null);
  const previousStepRef = useRef(session.currentStep?.id ?? null);
  const prefersReducedMotionRef = useRef(false);

  const timerNow = useNow(session.timer?.status === TIMER_STATUS.RUNNING);
  const remainingMs = getRemainingMs(session.timer, timerNow);
  const remainingRatio = timerRemainingRatio(session.timer, timerNow);

  useWakeLock(!session.finishedAt);

  const announce = useCallback((text) => {
    announcementSeq.current += 1;
    setAnnouncement(`${text}${announcementSeq.current % 2 ? '\u200B' : ''}`);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { prefersReducedMotionRef.current = media.matches; };
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  // The floating dock only duplicates the timer card, so hide it while that card is on screen.
  const isFinished = Boolean(session.finishedAt);
  useEffect(() => {
    const target = timerRef.current;
    if (isFinished || !target || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setTimerInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [isFinished]);

  useEffect(() => {
    if (activeTimer?.status === TIMER_STATUS.RUNNING && remainingMs <= 0) {
      completeTimer();
    }
  }, [activeTimer?.status, completeTimer, remainingMs]);

  useEffect(() => {
    const status = activeTimer?.status;
    const previousStatus = previousStatusRef.current;
    const label = activeTimer?.label || '';

    if (previousStatus === TIMER_STATUS.RUNNING && status === TIMER_STATUS.DONE) {
      if (!session.muted) playChime();
      vibrateTimerDone();
      announce(`${__translateUiText('Hết giờ')} ${__translateUiValue(label)}`);
      previousTitleRef.current = document.title;
      document.title = `⏰ 00:00 · ${__translateUiValue(label)} — Bếp Nhà`;
    } else if (previousTitleRef.current && (status === TIMER_STATUS.RUNNING || !status)) {
      document.title = previousTitleRef.current;
      previousTitleRef.current = '';
    }

    previousStatusRef.current = status;
  }, [announce, activeTimer?.label, activeTimer?.status, session.muted]);

  useEffect(() => {
    if (!activeTimer || activeTimer.status !== TIMER_STATUS.RUNNING) return;
    if (activeTimer.durationSeconds <= 60) return;
    const warnKey = `${activeTimer.id}:${activeTimer.targetAt}`;
    if (remainingMs > 0 && remainingMs <= 60_000 && lastMinuteTimerRef.current !== warnKey) {
      lastMinuteTimerRef.current = warnKey;
      announce(`${__translateUiText('Còn một phút')} ${__translateUiValue(activeTimer.label || '')}`);
    }
  }, [activeTimer, announce, remainingMs]);

  useEffect(() => {
    if (!activeStep) return;
    const stepId = activeStep.id;
    if (previousStepRef.current !== null && previousStepRef.current !== stepId) {
      scrollRef.current?.scrollTo({
        top: 0,
        behavior: prefersReducedMotionRef.current ? 'auto' : 'smooth',
      });
      window.setTimeout(() => headingRef.current?.focus({ preventScroll: true }), 60);
    }
    previousStepRef.current = stepId;
  }, [activeStep]);

  useEffect(() => {
    if (session.finishedAt) {
      setDrawerOpen(false);
      setExitOpen(false);
    }
  }, [session.finishedAt]);

  useEffect(() => () => {
    if (previousTitleRef.current) document.title = previousTitleRef.current;
  }, []);

  const servingFactor = recipe.servings > 0 ? (servings || recipe.servings) / recipe.servings : 1;
  const noteCount = [recipe.tips, recipe.substitutions, recipe.storageInstructions].filter(Boolean).length;
  const ingredientCount = Array.isArray(recipe.ingredients) ? recipe.ingredients.length : 0;
  const isFirstStep = session.stepIndex <= 0;
  const isLastStep = session.stepIndex >= session.steps.length - 1;

  const handleNext = () => {
    setDirection('forward');
    if (isLastStep) {
      if (activeTimer && remainingMs > 0 && !window.confirm(__translateUiText('Dừng đồng hồ và hoàn thành món ăn?'))) return;
      session.finish();
    } else {
      session.goNext();
    }
  };

  const handlePrev = () => {
    if (isFirstStep) return;
    setDirection('back');
    session.goPrev();
  };

  const requestExit = () => {
    if (!session.hasProgress) {
      leave();
      return;
    }
    setExitOpen(true);
  };

  const focusTimer = () => {
    timerRef.current?.scrollIntoView({
      behavior: prefersReducedMotionRef.current ? 'auto' : 'smooth',
      block: 'center',
    });
  };

  if (session.finishedAt) {
    return (
      <CookingComplete
        recipe={recipe}
        elapsedMs={session.finishedAt - session.startedAt}
        completedCount={session.completedSteps.length}
        totalSteps={session.steps.length}
        isAuthenticated={isAuthenticated}
        onCookAgain={() => { setDirection('forward'); session.restart(); }}
        onBack={onExit}
        onShare={onShare}
      />
    );
  }

  if (!session.currentStep) {
    return (
      <div className="cook-route">
        <div className="cook-empty-state">
          <h1>{__translateUiText("Công thức chưa có bước nấu")}</h1>
          <p>{__translateUiText("Công thức này chưa có hướng dẫn từng bước để mở chế độ nấu.")}</p>
          <button className="primary-button" type="button" onClick={onExit}>
            {__translateUiText("Về công thức")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cook-mode" ref={scrollRef}>
      <div className="cook-ambient" aria-hidden="true">
        <span /><span /><span />
      </div>

      <header className="cook-topbar">
        <button className="cook-icon-button" type="button" onClick={requestExit} aria-label={__translateUiText("Thoát chế độ nấu")}>
          <Icon name="close" size={21} />
        </button>
        <div className="cook-topbar-title">
          <span className="cook-topbar-recipe">{__translateUiValue(recipe.title)}</span>
          <span className="cook-topbar-step">
            {__translateUiText("Bước")} {__translateUiValue(session.stepIndex + 1)}/{__translateUiValue(session.steps.length)}
          </span>
        </div>
        <button
          className="cook-icon-button"
          type="button"
          onClick={session.toggleMuted}
          aria-pressed={session.muted}
          aria-label={__translateUiText(session.muted ? 'Bật âm thanh' : 'Tắt âm thanh')}
        >
          <Icon name={session.muted ? 'volume-off' : 'volume'} size={20} />
        </button>
      </header>

      <div
        className="cook-progress"
        role="progressbar"
        aria-label={__translateUiText("Tiến trình nấu")}
        aria-valuemin={1}
        aria-valuemax={session.steps.length}
        aria-valuenow={session.stepIndex + 1}
      >
        <span style={{ width: `${((session.stepIndex + 1) / session.steps.length) * 100}%` }} />
      </div>

      <main className="cook-main">
        <h1 className="sr-only">{__translateUiValue(recipe.title)} — {__translateUiText("Chế độ nấu")}</h1>

        {session.showResume ? (
          <div className="cook-resume-banner" role="status">
            <span className="cook-resume-icon" aria-hidden="true"><Icon name="book" size={20} /></span>
            <div>
              <strong>{__translateUiText("Tiếp tục từ bước")} {__translateUiValue(session.stepIndex + 1)}?</strong>
              <p>{__translateUiText(session.changed ? 'Công thức đã đổi. Kiểm tra lại bước và khẩu phần.'
                : session.legacy ? 'Phiên cũ thiếu khẩu phần. Hãy kiểm tra lại số phần.'
                  : 'Tiến trình trước đó đã được khôi phục trên thiết bị này.')} {servings} {__translateUiText('phần')}</p>
            </div>
            <div className="cook-resume-actions">
              <button className="cook-control" type="button" onClick={session.restart}>{__translateUiText("Bắt đầu lại")}</button>
              <button className="cook-control is-primary" type="button" onClick={session.dismissResume}>{__translateUiText("Tiếp tục")}</button>
            </div>
          </div>
        ) : null}

        <StepCard
          key={session.currentStep.id}
          step={session.currentStep}
          direction={direction}
          totalSteps={session.steps.length}
          headingRef={headingRef}
        />

        <div className="cook-timer-slot" ref={timerRef}>
          {session.timer ? (
            <CookingTimer
              timer={session.timer}
              remainingMs={remainingMs}
              remainingRatio={remainingRatio}
              onPause={session.pause}
              onResume={session.resume}
              onAddMinute={session.addOneMinute}
              onReset={session.reset}
              onDismiss={session.dismissTimer}
            />
          ) : (
            <TimerLauncher
              step={session.currentStep}
              onStart={(durationSeconds) => session.startTimer(durationSeconds)}
            />
          )}
        </div>

        {showAssistant && canAssist(recipe) && !session.showResume && (
          <AssistantPanel key={session.sessionId} recipe={recipe} servings={servings}
            session={session} trial={trial} suspended={drawerOpen || exitOpen} onClose={() => setShowAssistant(false)} />
        )}

        <div className="cook-tools">
          <button className="cook-tool" type="button" onClick={() => { setDrawerSection('ingredients'); setDrawerOpen(true); }}>
            <Icon name="utensils" size={16} />
            {__translateUiText("Nguyên liệu")}
            <span className="count-badge">{__translateUiValue(ingredientCount)}</span>
          </button>
          {noteCount > 0 ? (
            <button className="cook-tool" type="button" onClick={() => { setDrawerSection('tips'); setDrawerOpen(true); }}>
              <Icon name="sparkles" size={16} />
              {__translateUiText("Mẹo & ghi chú")}
            </button>
          ) : null}
        </div>

        <div className="cook-nav">
          <button className="secondary-button" type="button" onClick={handlePrev} disabled={isFirstStep}>
            <Icon name="arrow-left" size={16} />
            {__translateUiText("Bước trước")}
          </button>
          <button className="primary-button" type="button" onClick={handleNext}>
            {__translateUiText(isLastStep ? 'Hoàn thành' : 'Xong bước')}
            <Icon name={isLastStep ? 'check' : 'arrow-right'} size={16} />
          </button>
        </div>

        <p className="cook-autosave">
          <Icon name="check" size={14} />
          {__translateUiText(session.storageFailed ? 'Không thể lưu. Đóng trang có thể mất tiến độ.' : 'Tiến trình được lưu tự động trên thiết bị này.')}
        </p>
      </main>

      <TimerDock
        timer={timerInView ? null : session.timer}
        remainingMs={remainingMs}
        remainingRatio={remainingRatio}
        onPause={session.pause}
        onResume={session.resume}
        onAddMinute={session.addOneMinute}
        onFocusTimer={focusTimer}
      />

      <IngredientDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        recipe={recipe}
        servings={servings}
        servingFactor={servingFactor}
        initialSection={drawerSection}
      />

      <ExitConfirmDialog
        open={exitOpen}
        onStay={() => setExitOpen(false)}
        onLeave={leave}
        timerLabel={session.timer?.label || ''}
        completedCount={session.completedSteps.length}
        totalSteps={session.steps.length}
      />

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
    </div>
  );
}
