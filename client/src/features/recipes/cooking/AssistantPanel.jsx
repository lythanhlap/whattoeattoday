import { VoiceControls } from './VoiceControls.jsx';
import { RealtimeVoice } from './RealtimeVoice.jsx';
import { validDecision, stepGuidance, followUpTopic } from '../../../../../shared/cookingDecision.mjs';
import { formatTimer, getRemainingMs } from '../../../utils/cookTimer.js';
import { useEffect, useRef, useState } from 'react';
import { getActiveLocale, localizeText as t } from '../../../lib/locale.js';
import { cookingAssistantApi } from '../../../services/apiClient.js';
import { beginTiming, buildTurn, matchesTurn, recordLatency } from './assistant.js';
import { unlockChime } from './chime.js';

export function AssistantPanel({ recipe, servings, session, trial, suspended, onClose }) {
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [openAI, setOpenAI] = useState(false);
  const [calling, setCalling] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const feedbackBox = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const [proposal, setProposal] = useState(null);
  const [undo, setUndo] = useState(null);
  const lastTimer = useRef(session.timer?.status);
  useEffect(() => {
    if (lastTimer.current === 'running' && session.timer?.status === 'done') {
      setFeedback({ revision: session.revision, message: t('Hết giờ. Món của bạn thế nào rồi?') });
    }
    lastTimer.current = session.timer?.status;
  }, [session.timer?.status, session.revision]);
  const { track } = trial;
  const active = useRef(null);
  const lastResult = useRef(null);
  const recent = useRef([]);
  const remember = text => {
    const topic = followUpTopic(text);
    const pair = topic ? { user: topic, assistant: 'acknowledged' } : null;
    recent.current = [...recent.current, pair].slice(-2);
  };

  useEffect(() => {
    setPending(false);
    setProposal(null);
    return () => {
      if (active.current) track('action_result', 'rejected', { action: 'unknown', reason: 'stale' });
      active.current?.abort();
      active.current = null;
    };
  }, [session.sessionId, session.revision, servings, suspended, track]);

  useEffect(() => {
    if (!proposal) return undefined;
    const timeout = setTimeout(() => {
      track('action_result', 'expired', { action: proposal.action.type, reason: 'deadline' });
      setProposal(null);
    }, Math.max(0, proposal.expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [proposal, track]);

  function propose(action, meta, timing) {
    setFeedback(null);
    setProposal({ action, meta, timing, timerId: session.timer?.id, stepNumber: session.currentStep.stepNumber,
      remaining: formatTimer(getRemainingMs(session.timer)), expiresAt: Date.now() + 30000 });
  }

  function approve(timing) {
    setProposal(null);
    if (!proposal) return;
    if (Date.now() >= proposal.expiresAt) {
      track('action_result', 'expired', { action: proposal.action.type, reason: 'deadline' });
      return;
    }
    const { action, meta } = proposal;
    session.dispatch(action, meta, proposal);
    setFeedback({ turnId: meta.turnId, action, timing });
    if (action.ingredientId) setUndo({ turnId: meta.turnId, action });
  }

  function decline() {
    if (proposal) track('action_result', 'cancelled', { action: proposal.action.type, reason: 'declined' });
    setProposal(null);
  }

  function interrupt() {
    if (active.current) track('action_result', 'cancelled', { action: 'unknown', reason: 'interrupted' });
    active.current?.abort();
    active.current = null;
    setPending(false);
    setFeedback(null);
  }

  async function submit(text, channel = 'text', speechEnd, readAloud = false) {
    if (suspended || blocked || active.current || !text.trim()) return;
    const timing = beginTiming(channel, speechEnd, import.meta.env.VITE_COOKING_TRIAL_NETWORK);
    timing.readAloud = readAloud;
    trial.count();
    const normalized = text.trim().toLowerCase().replace(/[.!]$/, '');
    const matchesLabel = proposal && /^(?:đồng ý|confirm) /.test(normalized)
      && normalized.replace(/^(?:đồng ý|confirm) /, '') === proposalLabel.toLowerCase();
    if (proposal && (matchesLabel || /^(đồng ý|confirm)$/.test(normalized))) {
      approve(timing);
      setInput('');
      return;
    }
    decline();
    if (/^(giữ nguyên|cancel)$/i.test(text.trim())) {
      setInput('');
      setFeedback({ timing, revision: session.revision, message: t('Giữ nguyên') });
      return;
    }
    if (/^(còn bao lâu|time left)\??$/i.test(text.trim())) {
      setInput('');
      setFeedback({ timing, message: session.timer ? formatTimer(getRemainingMs(session.timer)) : t('Chưa có đồng hồ.'),
        revision: session.revision });
      return;
    }
    unlockChime();
    const turn = buildTurn(session, recipe, servings, text, getActiveLocale());
    turn.channel = channel;
    if (trial.openAI && openAI) turn.openAI = true;
    turn.recentTurns = recent.current.filter(Boolean);
    const controller = new AbortController();
    active.current = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    setPending(true);
    setFeedback(null);
    try {
      const result = await cookingAssistantApi.turn(turn, controller.signal);
      if (active.current !== controller) return;
      if (!matchesTurn(result, turn)) throw Object.assign(new Error(), { reason: result?.meta?.turnId && result.meta.turnId === session.lastTurnId ? 'duplicate' : 'stale' });
      if (!validDecision(result.data, recipe.ingredients)) throw Object.assign(new Error(), { reason: 'invalid' });
      const { action, source, reply } = result.data;
      remember(text);
      if (!action) {
        const labels = { recipe: t('Theo công thức'), suggestion: t('Gợi ý'), clarification: t('Cần làm rõ') };
        setFeedback({ timing, message: labels[source] + ' · ' + reply, revision: turn.revision });
      } else if (action.ingredientId || (action.type === 'START_TIMER' && session.timer && session.timer.status !== 'done')) {
        propose(action, result.meta, timing);
      } else {
        session.dispatch(action, result.meta);
        setFeedback({ turnId: turn.turnId, action, timing });
      }
      setInput('');
    } catch (error) {
      if (active.current !== controller) return;
      const reason = error.status === 429 ? 'limit' : error.status ? 'unavailable'
        : controller.signal.aborted ? 'timeout' : error.reason || 'network';
      track('action_result', 'rejected', { action: 'unknown', reason });
      if (error.status === 429) {
        const seconds = error.details?.retryAfterSeconds;
        setFeedback({ revision: turn.revision, message: t('Đã đạt giới hạn. Thử lại sau') + ' '
          + (Number.isInteger(seconds) ? seconds : 60) + ' ' + t('giây') });
        return;
      }
      const unavailable = error.status === 404 || error.status === 409;
      setBlocked(unavailable);
      const message = unavailable ? t('Hãy mở lại công thức để kiểm tra trước khi dùng trợ lý.')
        : t('Bếp ơi đang gián đoạn. Bạn vẫn có thể nấu bằng các nút bên dưới.');
      setFeedback({ message, revision: turn.revision });
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setPending(false);
      }
    }
  }

  const confirmed = feedback?.turnId && feedback.turnId === session.lastTurnId;
  const messages = {
    OMIT_INGREDIENT: t('Đã bỏ nguyên liệu cho bữa này.'), RESTORE_INGREDIENT: t('Đã khôi phục nguyên liệu.'),
    NEXT_STEP: t('Bước'), PREV_STEP: t('Bước'), PAUSE_TIMER: t('Đã tạm dừng đồng hồ.'),
    RESUME_TIMER: t('Đồng hồ đang chạy.'), ADD_MINUTE: t('Đã cộng một phút.'),
  };
  const type = feedback?.action?.type;
  const instruction = type?.endsWith('_STEP') && confirmed
    ? stepGuidance(session.currentStep, recipe.ingredients, session.omittedIngredientIds) : '';
  const confirmation = type === 'START_TIMER'
    ? [t('Đã hẹn'), feedback.action.minutes, t('phút'), '·', t('Bước'), session.timer?.stepNumber].join(' ')
    : type?.endsWith('_STEP') ? [messages[type] + ' ' + session.currentStep.stepNumber, instruction].filter(Boolean).join('. ') : messages[type];
  const message = confirmed ? confirmation
    : (blocked || feedback?.revision === session.revision) ? feedback?.message : '';
  const timing = proposal?.timing ?? (message ? feedback?.timing : null);
  useEffect(() => {
    if (message && !pending && !suspended && !document.hidden) {
      feedbackBox.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [message, pending, suspended]);
  useEffect(() => {
    if (!feedback?.turnId || lastResult.current === feedback.turnId) return;
    lastResult.current = feedback.turnId;
    track('action_result', confirmed ? 'applied' : 'rejected', {
      action: feedback.action.type, reason: confirmed ? 'confirmed' : 'state',
    });
  }, [confirmed, feedback, track]);

  useEffect(() => {
    if (!timing || pending || document.hidden) return;
    const frame = requestAnimationFrame(() => {
      if (!document.hidden) recordLatency(timing, 'display', track);
    });
    return () => cancelAnimationFrame(frame);
  }, [timing, pending, track]);

  const proposed = proposal?.action;
  const ingredient = recipe.ingredients.find(row => row.id === proposed?.ingredientId);
  const proposalLabel = ingredient
    ? [proposed.type === 'OMIT_INGREDIENT' ? t('Bỏ') : t('Dùng lại'), ingredient.displayName].join(' ')
    : [t('Thay đồng hồ'), proposal?.remaining, '→', proposed?.minutes, t('phút')].join(' ');
  return (
    <form className="cook-assistant" onSubmit={event => { event.preventDefault(); submit(input); }}>
      <label htmlFor="cook-command">{t('Bếp ơi')} · {servings} {t('phần')}</label>
      <button className="cook-control" type="button" onClick={pending ? interrupt : onClose}>{t(pending ? 'Hủy' : 'Đóng')}</button>
      <div className="cook-assistant-options">
        <button className="cook-control" type="button" aria-label={t('Giảm khẩu phần')} disabled={servings <= 1}
          onClick={() => session.dispatch({ type: 'SET_SERVINGS', value: servings - 1 })}>−</button>
        <button className="cook-control" type="button" aria-label={t('Tăng khẩu phần')}
          onClick={() => session.dispatch({ type: 'SET_SERVINGS', value: servings + 1 })}>+</button>
        <small>{recipe.servings ? t('Lượng đã cho vào nồi không tự thay đổi.') : t('Thiếu số phần gốc để quy đổi.')}</small>
      </div>
      {trial.openAI && !calling && <div className="cook-assistant-options">
        <label className="cook-ai-consent"><input type="checkbox" checked={openAI} disabled={pending || blocked}
          onChange={event => setOpenAI(event.target.checked)} /> {t('Hỏi OpenAI')}</label>
        <small>{t('Gửi câu hỏi ngoài mẫu và thông tin món ăn tới OpenAI. Không gửi âm thanh hoặc lịch sử trò chuyện.')}</small>
      </div>}
      {import.meta.env.VITE_COOKING_VOICE_ENABLED === 'true' && trial.voice && !blocked && !suspended && (
        <>
          {trial.realtime && <RealtimeVoice session={session} recipe={recipe} servings={servings}
            setCalling={setCalling} disabled={pending || Boolean(proposal)}
            onCommand={text => submit(text, 'voice')} />}
          {!calling && <VoiceControls timing={timing} proposalId={proposal?.meta.turnId} track={track} revision={session.revision} message={proposal ? proposalLabel : message} pending={pending}
            onInterrupt={interrupt} onText={(text, speechEnd, reading) => { setInput(text); submit(text, 'voice', speechEnd, reading); }} />}
        </>
      )}
      <input id="cook-command" maxLength={500} value={input} autoComplete="off"
        placeholder={t(openAI ? 'Làm sao để đậu không bị nát?' : 'Hẹn 5 phút')} onChange={event => setInput(event.target.value)}
        disabled={pending || blocked} aria-describedby="cook-feedback" />
      <button className="cook-control is-primary" type="submit" disabled={blocked || pending || !input.trim()}>
        {t('Gửi')}
      </button>
      {proposal && <div className="cook-assistant-options">
        <button className="cook-control is-primary" type="button" onClick={() => approve()}>{proposalLabel}</button>
        <button className="cook-control" type="button" onClick={decline}>{t('Giữ nguyên')}</button>
      </div>}
      {!proposal && undo && undo.turnId === session.lastTurnId && <button className="cook-control" type="button"
        onClick={() => propose({ ingredientId: undo.action.ingredientId,
          type: undo.action.type === 'OMIT_INGREDIENT' ? 'RESTORE_INGREDIENT' : 'OMIT_INGREDIENT' },
        { sessionId: session.sessionId, revision: session.revision, turnId: crypto.randomUUID() })}>{t('Hoàn tác')}</button>}
      <div ref={feedbackBox} id="cook-feedback" role="status">{pending ? t('Đang xử lý…') : message}</div>
    </form>
  );
}
