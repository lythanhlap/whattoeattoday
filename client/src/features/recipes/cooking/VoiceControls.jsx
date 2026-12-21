import { clearFinalSpeech, recordLatency } from './assistant.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getIntlLocale, localizeText as t } from '../../../lib/locale.js';
import { unlockChime } from './chime.js';

export function VoiceControls({ revision, proposalId, timing, message, pending, track, onInterrupt, onText }) {
  const [reading, setReading] = useState(false);
  const [status, setStatus] = useState('ready');
  const [heard, setHeard] = useState('');
  const mic = useRef(null);
  const [conversation, setConversation] = useState(false);
  const [pack, setPack] = useState('');
  const continuous = useRef(false);
  const restart = useRef(null);
  const latestListen = useRef(null);
  const finish = useCallback(() => {
    continuous.current = false;
    clearTimeout(restart.current);
    setConversation(false);
  }, []);
  const fallback = useCallback(reason => {
    finish();
    setStatus(reason);
    track('voice_fallback', reason === 'unrecognized' ? 'unclear' : reason);
  }, [track, finish]);
  const speech = useRef(null);
  const language = getIntlLocale();

  useEffect(() => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    window.speechSynthesis?.getVoices();
    let disposed = false;
    setPack('');
    let poll;
    async function checkPack(attempt = 0) {
      if (!Recognition?.available || !Recognition.install) return;
      try {
        const value = await Recognition.available({ langs: [language], processLocally: true });
        if (disposed) return;
        if (value === 'available') setPack('');
        else if (['downloadable', 'downloading'].includes(value)) {
          setPack(old => old || 'offer');
          if (attempt < 4) poll = setTimeout(() => checkPack(attempt + 1), 1000);
        }
      } catch { /* The browser can still attempt local recognition on a user gesture. */ }
    }
    checkPack();
    return () => { disposed = true; clearTimeout(poll); };
  }, [language]);

  async function installPack() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    setPack('loading');
    try {
      const installed = await Recognition.install({ langs: [language], processLocally: true });
      setPack(installed ? '' : 'failed');
      setStatus(installed ? 'ready' : 'unsupported');
    } catch {
      setPack('failed');
      fallback('unsupported');
    }
  }

  const stop = useCallback(() => {
    clearTimeout(restart.current);
    const current = mic.current;
    mic.current = null;
    if (current) {
      clearTimeout(current.deadline);
      current.abort();
    }
    if (speech.current) {
      speech.current = null;
      window.speechSynthesis.cancel();
    }
    setStatus('ready');
  }, []);

  const end = useCallback(() => {
    finish();
    stop();
    setHeard('');
  }, [finish, stop]);

  useEffect(() => {
    function hide(event) {
      if (document.hidden || event.type === 'pagehide') end();
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', hide);
      end();
    };
  }, [end]);

  useEffect(() => { end(); }, [language, end]);
  // A voice command may itself change the step or open a confirmation.
  // Invalidate the listener on unrelated manual changes only.
  const previous = useRef({});
  useEffect(() => {
    const before = previous.current;
    previous.current = { revision, proposalId, pending };
    const changed = revision !== before.revision || proposalId !== before.proposalId;
    if (changed && (mic.current || speech.current || (!pending && !timing))) end();
    if (before.pending && !pending && !timing && !mic.current) finish();
  }, [revision, proposalId, end, pending, timing, finish]);

  useEffect(() => {
    if (!pending && (mic.current || (!message && !speech.current))) return;
    stop();
    if (pending || !message || document.hidden) return;
    if (continuous.current && timing?.channel !== 'voice') finish();
    if (!reading && !continuous.current) return;
    const measureSpeech = timing?.channel === 'voice' && timing.readAloud;
    const synth = window.speechSynthesis;
    const voice = synth?.getVoices().find(v => v.localService && v.lang.startsWith(language.slice(0, 2)));
    if (!voice || !window.SpeechSynthesisUtterance) {
      fallback('silent');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.voice = voice;
    utterance.lang = language;
    utterance.onstart = () => {
      if (measureSpeech && speech.current === utterance && !document.hidden) recordLatency(timing, 'speech', track);
    };
    utterance.onend = utterance.onerror = event => {
      if (speech.current === utterance) {
        speech.current = null;
        if (event?.type === 'error') fallback('silent');
        else {
          setStatus('ready');
          if (continuous.current) {
            restart.current = setTimeout(() => {
              if (continuous.current && !document.hidden) latestListen.current(true, true);
            }, 250);
          }
        }
      }
    };
    speech.current = utterance;
    setStatus('speaking');
    try {
      synth.speak(utterance);
    } catch {
      speech.current = null;
      fallback('silent');
    }
  }, [revision, pending, message, language, reading, stop, timing, track, fallback, finish]);

  function listen(loop = false, automatic = false) {
    stop();
    if (document.hidden) return;
    if (loop) {
      continuous.current = true;
      setConversation(true);
    } else finish();
    if (!automatic) onInterrupt();
    setHeard('');
    unlockChime();
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      if (!Recognition || !window.isSecureContext) return fallback('unsupported');
      const current = new Recognition();
      if (!('processLocally' in current)) return fallback('unsupported');
      current.processLocally = true;
      if (current.processLocally !== true) return fallback('unsupported');
      current.lang = language;
      // Listen across short pauses, but stop as soon as the first final result arrives.
      current.continuous = loop;
      current.interimResults = true;
      current.maxAlternatives = 2;
      mic.current = current;
      let speechEnd;
      let detected = false;
      current.onspeechstart = () => { detected = true; };
      current.onspeechend = () => {
        if (mic.current === current) speechEnd = performance.now();
      };
      current.onresult = event => {
        if (mic.current !== current || document.hidden) return;
        const result = event.results?.[event.resultIndex];
        const text = result?.[0]?.transcript?.trim() ?? '';
        if (text) detected = true;
        setHeard(text.slice(0, 500));
        if (!result?.isFinal) return;
        stop();
        if (/^(?:bếp ơi,? )?(?:dừng đọc|dừng nói|im một chút|dừng nghe|dừng hội thoại|kết thúc hội thoại|stop listening|stop conversation|stop reading)[.!]?$/i.test(text)) {
          end();
          return;
        }
        if (event.results.length !== 1 || !clearFinalSpeech(result)) {
          fallback('unclear');
          return;
        }
        onText(text, speechEnd, reading || continuous.current);
      };
      current.onerror = event => {
        if (mic.current !== current) return;
        stop();
        const code = event?.error;
        if (code === 'not-allowed') fallback('denied');
        else if (code === 'language-not-supported' || code === 'service-not-allowed') {
          if (code === 'language-not-supported' && Recognition.install) setPack('offer');
          fallback('unsupported');
        }
        else if (code === 'no-speech') fallback(detected ? 'unrecognized' : 'no_speech');
        else fallback('service');
      };
      current.onend = () => {
        if (mic.current !== current) return;
        clearTimeout(current.deadline);
        mic.current = null;
        fallback(detected ? 'unrecognized' : 'no_speech');
      };
      current.deadline = setTimeout(() => {
        if (mic.current !== current) return;
        stop();
        fallback(detected ? 'unrecognized' : 'timeout');
      }, 15000);
      setStatus('listening');
      current.start();
    } catch (error) {
      stop();
      fallback(error.name === 'NotAllowedError' ? 'denied' : 'service');
    }
  }

  useEffect(() => { latestListen.current = listen; });

  const labels = {
    denied: t('Không dùng được mic. Bạn chưa cấp quyền. Bạn vẫn có thể gõ lệnh.'),
    unsupported: t('Thiết bị chưa hỗ trợ nhận giọng cục bộ cho ngôn ngữ này. Bạn hãy gõ lệnh.'),
    timeout: t('Đã hết thời gian nghe. Nhấn để thử lại.'),
    unrecognized: t('Đã nghe thấy tiếng nhưng chưa nhận ra câu. Hãy nói lại hoặc dùng ô nhập.'),
    no_speech: t('Chưa nghe thấy lời nói. Bạn có thể thử lại hoặc gõ lệnh.'),
    ready: t('Sẵn sàng'), listening: t('Đang nghe'), speaking: t('Đang đọc'),
    silent: t('Thiếu giọng đọc trên thiết bị.'),
    unclear: t('Mình chưa nghe rõ. Bạn hãy gõ lại lệnh.'),
    service: t('Không dùng được mic. Bạn vẫn có thể gõ hoặc dùng các nút bên dưới.'),
  };
  return (
    <div className="cook-assistant-options">
      <small>{t('Nhận giọng trên thiết bị. Chỉ gửi văn bản cuối cùng đến máy chủ Bếp Nhà.')}</small>
      {pack && !conversation && <button type="button" className="cook-control" disabled={pack === 'loading'} onClick={installPack}>
        {t(pack === 'loading' ? 'Đang tải gói nhận giọng…' : pack === 'failed' ? 'Thử tải lại gói nhận giọng' : 'Tải gói nhận giọng trên máy')}
      </button>}
      <button type="button" className="cook-control is-primary" aria-pressed={conversation}
        disabled={!conversation && (pending || Boolean(pack))}
        onClick={() => {
          if (!conversation) listen(true);
          else {
            end();
            if (pending) onInterrupt();
          }
        }}>{t(conversation ? 'Dừng hội thoại' : 'Bắt đầu hội thoại')}</button>
      {conversation && <>
        <small>{t('Bếp tự nghe tiếp sau khi đọc. Nói “Dừng hội thoại” khi đang nghe để kết thúc.')}</small>
        {(status === 'speaking' || pending) && <button type="button" className="cook-control"
          onClick={() => listen(true)}>{t('Ngắt lời')}</button>}
      </>}
      {!conversation && <>
        <button type="button" className="cook-control" disabled={Boolean(pack) && !mic.current}
          onClick={status === 'listening' ? end : () => listen()}>
          {t(status === 'listening' ? 'Dừng nghe' : 'Nói một lượt')}
        </button>
        <button type="button" className="cook-control" aria-pressed={reading}
          onClick={() => { stop(); setReading(!reading); }}>{t(reading ? 'Tắt đọc' : 'Bật đọc')}</button>
        {status === 'speaking' && <button className="cook-control" type="button" onClick={stop}>{t('Dừng đọc')}</button>}
      </>}
      <small role="status">{pending ? t('Đang xử lý…') : labels[status]}</small>
      {heard && <small style={{ overflowWrap: 'anywhere' }}>{heard}</small>}
    </div>
  );
}
