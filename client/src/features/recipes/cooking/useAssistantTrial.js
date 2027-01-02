import { useCallback, useEffect, useRef, useState } from 'react';
import { cookingAssistantApi } from '../../../services/apiClient.js';

export function useAssistantTrial(enabled, session) {
  const [capabilities, setCapabilities] = useState(null);
  const collect = useRef(false);
  const turns = useRef(0);
  const ended = useRef(false);
  const started = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    cookingAssistantApi.capabilities(controller.signal).then(data => {
      if (controller.signal.aborted) return;
      collect.current = data?.metrics === true;
      setCapabilities(data);
    }).catch(() => {});
    return () => {
      collect.current = false;
      controller.abort();
    };
  }, [enabled]);

  useEffect(() => {
    turns.current = 0;
    ended.current = false;
    started.current = performance.now();
  }, [session.sessionId]);

  const track = useCallback((event, result, fields) => {
    if (collect.current) cookingAssistantApi.event({ event, result, ...fields });
  }, []);

  const end = useCallback((result) => {
    if (ended.current || !capabilities?.metrics) return;
    ended.current = true;
    cookingAssistantApi.event({ event: 'cook_end', result, steps: session.completedSteps.length,
      durationMs: Math.round(performance.now() - started.current), turns: turns.current });
  }, [capabilities, session.completedSteps.length]);

  useEffect(() => {
    if (session.finishedAt) end('finished');
  }, [end, session.finishedAt]);

  useEffect(() => {
    const exit = event => { if (!event.persisted) end('exit'); };
    window.addEventListener('pagehide', exit);
    return () => window.removeEventListener('pagehide', exit);
  }, [end]);

  return { track, end, count: () => { turns.current += 1; }, voice: capabilities?.voice === true,
    openAI: capabilities?.openAI === true, realtime: capabilities?.realtime === true };
}
