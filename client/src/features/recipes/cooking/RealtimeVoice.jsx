import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext.jsx';
import { getActiveLocale, localizeText as t } from '../../../lib/locale.js';
import { cookingAssistantApi } from '../../../services/apiClient.js';
import { buildTurn } from './assistant.js';

function commandLabel(args, en) {
  if (!args || typeof args.command !== 'string') return null;
  if (args.command === 'START_TIMER' && Object.keys(args).length === 2 &&
      Number.isInteger(args.minutes) && args.minutes >= 1 && args.minutes <= 180) {
    return en ? 'Set a timer for ' + args.minutes + ' minutes' : 'Hẹn ' + args.minutes + ' phút';
  }
  const labels = {
    NEXT_STEP: ['Sang bước tiếp', 'Next step'], PREV_STEP: ['Về bước trước', 'Previous step'],
    PAUSE_TIMER: ['Tạm dừng giờ', 'Pause timer'], RESUME_TIMER: ['Tiếp tục giờ', 'Resume timer'],
    ADD_MINUTE: ['Thêm một phút', 'Add one minute'],
  };
  return Object.keys(args).length === 1 && Object.hasOwn(labels, args.command)
    ? labels[args.command][en ? 1 : 0] : null;
}

export function RealtimeVoice({ session, recipe, servings, setCalling, disabled, onCommand }) {
  const { accessToken, isLoading, user } = useAuth();
  const accountId = user?.id;
  const canConnect = Boolean(accountId && accessToken);
  const current = useRef(null);
  const [state, setState] = useState('');
  const [caption, setCaption] = useState('');
  const [command, setCommand] = useState(null);
  const [error, setError] = useState('');
  const locale = getActiveLocale();
  const stepNumber = session.currentStep.stepNumber;

  const stop = useCallback((reason = '') => {
    const call = current.current;
    if (!call) return;
    current.current = null;
    clearTimeout(call.deadline);
    call.abort.abort();
    call.mic?.getTracks().forEach(track => track.stop());
    call.events?.close();
    call.peer?.close();
    call.player.pause();
    call.player.srcObject = null;
    setCalling(false);
    setState('');
    setCaption('');
    setCommand(null);
    setError(reason);
  }, [setCalling]);

  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    const leave = () => stop();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      stop();
    };
  }, [stop, locale, recipe.updatedAt, session.sessionId, accountId, canConnect]);

  useEffect(() => {
    setCommand(null);
    const call = current.current;
    if (!call) return;
    if (call.events?.readyState !== 'open') return stop();
    const snapshot = { stepNumber, servings, instruction: session.currentStep.instruction.slice(0, 600),
      timer: session.timer?.status ?? 'idle' };
    call.events.send(JSON.stringify({ type: 'conversation.item.create', item: {
      type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Updated cooking state ' + JSON.stringify(snapshot) }],
    } }));
  }, [session.revision, servings, stepNumber, session.currentStep.instruction, session.timer?.status, stop]);

  useEffect(() => {
    if (!command) return;
    const timer = setTimeout(() => setCommand(null), 30000);
    return () => clearTimeout(timer);
  }, [command]);

  async function connect() {
    if (current.current || disabled || !canConnect || document.hidden) return;
    const call = { player: new Audio(), abort: new AbortController(), seen: new Set() };
    current.current = call;
    const valid = () => current.current === call;
    const fail = () => { if (valid()) stop(t('Không kết nối được. Kiểm tra mạng hoặc dùng chế độ trên máy.')); };
    setCalling(true);
    setState('connecting');
    setError('');
    call.deadline = setTimeout(fail, 25000);
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return fail();
      const mic = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: true, noiseSuppression: true, autoGainControl: true,
      } });
      if (!valid()) { mic.getTracks().forEach(track => track.stop()); return; }
      call.mic = mic;
      const peer = call.peer = new RTCPeerConnection();
      const track = mic.getAudioTracks()[0];
      track.onended = fail;
      peer.addTrack(track, mic);
      peer.ontrack = event => {
        if (!valid()) return;
        call.player.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        call.player.play().catch(fail);
      };
      peer.onconnectionstatechange = () => {
        if (['disconnected', 'failed', 'closed'].includes(peer.connectionState)) fail();
      };
      const events = call.events = peer.createDataChannel('oai-events');
      events.onclose = events.onerror = fail;
      events.onopen = () => {
        if (!valid()) return;
        clearTimeout(call.deadline);
        call.deadline = setTimeout(() => { if (valid()) stop(t('Đã hết phiên 5 phút.')); }, 300000);
        setState('ready');
      };
      events.onmessage = event => {
        if (!valid() || typeof event.data !== 'string' || event.data.length > 65536) return;
        try {
          const data = JSON.parse(event.data);
          switch (data.type) {
            case 'error': return fail();
            case 'input_audio_buffer.speech_started':
              setCaption(''); setCommand(null); setState('listening'); break;
            case 'input_audio_buffer.speech_stopped': setState('thinking'); break;
            case 'output_audio_buffer.started': setState('speaking'); break;
            case 'output_audio_buffer.stopped': setState('ready'); break;
            case 'response.output_audio_transcript.delta':
              if (typeof data.delta === 'string') setCaption(old => (old + data.delta).slice(-700));
              break;
            case 'response.done': {
              if (data.response?.status === 'failed') return fail();
              if (data.response?.status !== 'completed') return;
              const calls = data.response.output.filter(item => item.type === 'function_call');
              if (calls.length !== 1) return;
              const action = calls[0];
              if (!action.call_id || call.seen.has(action.call_id)) return;
              call.seen.add(action.call_id);
              if (action.name === 'end_call') return stop();
              const label = action.name === 'propose_command' && commandLabel(JSON.parse(action.arguments), locale === 'en');
              if (label) setCommand({ label, id: action.call_id });
              events.send(JSON.stringify({ type: 'conversation.item.create', item: {
                type: 'function_call_output', call_id: action.call_id, output: label ? 'Awaiting manual confirmation' : 'Rejected',
              } }));
              events.send(JSON.stringify({ type: 'response.create', response: { tool_choice: 'none' } }));
              break;
            }
          }
        } catch { fail(); }
      };
      await peer.setLocalDescription(await peer.createOffer());
      if (!valid()) return;
      const turn = buildTurn(session, recipe, servings, 'connect', locale);
      turn.channel = 'voice';
      const answer = await cookingAssistantApi.realtime({ sdp: peer.localDescription.sdp, turn, consent: true },
        call.abort.signal, accessToken);
      if (valid()) await peer.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
    } catch (e) {
      if (!valid()) return;
      if (e.name === 'NotAllowedError') stop(t('Chưa cấp quyền mic.'));
      else if (e.status === 401) stop(t('Đăng nhập để dùng OpenAI Realtime.'));
      else if (e.status === 429) stop(t('Đã đạt giới hạn phiên.'));
      else fail();
    }
  }

  const labels = { connecting: t('Đang kết nối…'), ready: t('Mic đang bật'), listening: t('Đang nghe'),
    thinking: t('Đang xử lý…'), speaking: t('Đang đọc') };
  const signInStatus = isLoading ? t('Đang tải…') : t('Đăng nhập để dùng OpenAI Realtime.');
  return <section className="cook-assistant-options cook-realtime" aria-label="OpenAI Realtime">
    <strong>OpenAI Realtime</strong>
    <small>{t('Kết nối sẽ gửi âm thanh và thông tin món ăn tới OpenAI. Giọng trả lời do AI tạo. Tối đa 5 phút.')}</small>
    <button type="button" className="cook-control is-primary" disabled={!state && (disabled || !canConnect)}
      onClick={state ? () => stop() : connect}>{state ? t('Kết thúc cuộc gọi') : t('Kết nối giọng nói')}</button>
    <span role="status">{error || labels[state] || (!canConnect && signInStatus)}</span>
    {caption && <div className="cook-caption">{caption}</div>}
    {command && <>
      <button type="button" className="cook-control" disabled={disabled} onClick={() => {
        setCommand(null);
        onCommand(command.label);
      }}>{t('Xác nhận')} · {command.label}</button>
      <button type="button" className="cook-control" onClick={() => setCommand(null)}>{t('Giữ nguyên')}</button>
    </>}
  </section>;
}
