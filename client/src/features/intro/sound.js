// Start and duration in seconds in kitchen.mp3. The demo uses the supplied film audio.
const tracks = {
  music: [0, 24],
  demo: [24, 18],
  birds: [42, 3],
  simmer: [45, 4],
  prep: [49, 4],
  photo: [53, 2],
  sweep: [55, 0.6],
  click: [56, 0.2],
};
const scenes = ['birds', 'simmer', 'prep', 'photo'];

export function createIntroSound(update, browser = window) {
  let enabled = true;
  let context, buffer, background, effect;
  let loading = false;
  let pendingSync = false;
  let paused = browser.document.hidden;
  let disposed = false;
  let scene = 0;
  let demoTime = null;
  const request = new AbortController();
  let status;
  function report(next) {
    if (!disposed && status !== next) {
      status = next;
      update(next);
    }
  }
  report('loading');

  function play(name, volume, offset = 0) {
    if (!enabled || !buffer || paused || disposed || context.state !== 'running') return;
    const [start, duration] = tracks[name];
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    const now = context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + (name === 'music' ? 0.45 : 0.008));
    if (name === 'music') {
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start + duration;
      source.start(now, start);
    } else {
      source.start(now, start + offset, duration - offset);
    }
    return () => {
      const time = context.currentTime;
      gain.gain.cancelScheduledValues(time);
      gain.gain.setTargetAtTime(0, time, 0.025);
      source.stop(time + 0.12);
    };
  }

  function sync() {
    background?.();
    effect?.();
    pendingSync = enabled && (paused || !buffer || context.state !== 'running');
    if (pendingSync) return;
    if (demoTime !== null) {
      background = play('demo', 0.75, Math.min(demoTime(), 17.99));
    } else {
      background = play('music', 0.55);
      effect = play(scenes[scene], 0.85);
    }
  }

  function fail() {
    if (disposed || !enabled) return;
    enabled = false;
    sync();
    report('error');
  }

  function refresh() {
    if (disposed || !enabled || paused) return;
    if (context.state !== 'running') {
      report('waiting');
    } else if (!buffer) {
      report('loading');
    } else {
      if (pendingSync) sync();
      report('playing');
    }
  }

  // Fetch in parallel with browser permission. resume() can stay pending until
  // a trusted gesture, so it must never hold the loading lock.
  async function load() {
    loading = true;
    try {
      const response = await browser.fetch(new URL('./kitchen.mp3', import.meta.url), { signal: request.signal });
      if (!response.ok) throw new Error('Audio unavailable');
      buffer = await context.decodeAudioData(await response.arrayBuffer());
      refresh();
    } catch {
      fail();
    } finally {
      loading = false;
    }
  }

  function unlock() {
    if (!enabled || disposed || paused) return;
    try {
      if (!context) {
        const Audio = browser.AudioContext || browser.webkitAudioContext;
        context = new Audio();
        context.onstatechange = refresh;
        pendingSync = true;
      }
      if (context.state !== 'running') {
        context.resume().then(refresh, (error) => {
          if (error.name === 'NotAllowedError') refresh();
          else if (!paused && context.state !== 'running') fail();
        });
      }
      if (!buffer && !loading) load();
      refresh();
    } catch {
      fail();
    }
  }

  // Skip the transient mount in React Strict Mode.
  queueMicrotask(unlock);

  return {
    unlock,
    toggle() {
      if (!enabled || status === 'waiting') {
        enabled = true;
        pendingSync = true;
        unlock();
      } else {
        enabled = false;
        sync();
        report('muted');
      }
    },
    setScene(index) {
      scene = index;
      if (demoTime !== null) return;
      effect?.();
      play('sweep', 0.45);
      effect = play(scenes[index], 0.85);
    },
    setDemo(clock) {
      demoTime = clock;
      sync();
    },
    click() {
      play('click', 0.35);
    },
    setPaused(value) {
      if (paused === value) return;
      paused = value;
      if (paused) context?.suspend().catch(() => {});
      else unlock();
    },
    dispose() {
      disposed = true;
      request.abort();
      if (context) context.onstatechange = null;
      context?.close().catch(() => {});
    },
  };
}
