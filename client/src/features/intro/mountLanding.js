import { createIntroSound } from './sound.js';
import { portraitLayout, searchShift } from './layout.js';
import { introSearch, linkedRecipe, recipePath, recipes } from './recipes.js';
import { translateTextForLocale } from '../../lib/locale.js';
import { makeKitchen } from './kitchen.js';

const paths = {
  muted: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
  chef: 'M20 38c-4.4-1.2-7-4.6-7-8.6C13 24.6 16.9 21 21.6 21c.9 0 1.7.1 2.5.4C25.9 17.6 28.7 15 32 15s6.1 2.6 7.9 6.4c.8-.3 1.6-.4 2.5-.4 4.7 0 8.6 3.6 8.6 8.4 0 4-2.6 7.4-7 8.6V44H20z M20 49h24',
  search: 'M18 10.5a7.5 7.5 0 1 0-15 0 7.5 7.5 0 1 0 15 0M16 16l5.5 5.5',
  right: 'M4 12h16m-7-7 7 7-7 7',
  upRight: 'M5 19 19 5 M6 5h13v13',
  down: 'M12 4v16m-7-7 7 7 7-7',
  up: 'M12 20V4m-7 7 7-7 7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  pause: 'M8 5v14 M16 5v14',
  play: 'M7 4v16l13-8z',
  close: 'M6 6l12 12M18 6 6 18',
  camera:
    'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2 M16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  leaf: 'M20 3C8 4 3 6 4 14c1 7 12 7 15 0 1.4-3.1.9-7.3 1-11ZM3 21 14 10',
  menu: 'M3 8h18m-18 8h18',
  replay: 'M4 10a8 8 0 1 1 1.7 7M4 4v6h6',
  sparkle: 'M12 1C12 8 9 11 2 12c7 1 10 4 10 11 1-7 3-10 10-11C15 11 13 8 12 1Z',
};
const icon = (name) =>
  `<svg aria-hidden="true" class="bn-ico" focusable="false" viewBox="0 0 ${name === 'chef' ? '64 64' : '24 24'}" fill="${name === 'play' || name === 'sparkle' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${name === 'chef' ? 3.6 : name === 'pause' ? 3 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const brush = `<svg viewBox="0 0 360 22" preserveAspectRatio="none" aria-hidden="true" class="bn-brush"><path d="M2 13C111 -5 258 22 357 3Q364 3 357 8C253 28 123 4 3 19Q-2 18 2 13"/><path d="M8 21Q70 13 165 18 Q83 16 8 22"/></svg>`;
export function mountLanding(root, navigate, locale) {
  const t = (text) => translateTextForLocale(text, locale);
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  const amount = (value, servings) => numbers.format((value * servings) / 4);
  let recipe = recipes[0];
  const instruction = () => t(recipe.steps[step]).replace(/\{([\d.]+)\}/g, (_, n) => amount(Number(n), servings));

  const label = (key, number) => `aria-label="${t(key)}${number ? ' ' + number : ''}"`;
  const placeholder = t('Tìm công thức...');
  const amountControls = `<div class="bn-qty"><button ${label('Bớt một người')} data-by="-1">${icon('minus')}</button><output aria-live="polite"></output><button ${label('Thêm một người')} data-by="1">${icon('plus')}</button></div>`;
  const jumplinks = ['Công thức', 'Cách nấu', 'Cooksnap']
    .map((name, i) => `<button data-go="${i + 1}">${t(name)}</button>`)
    .join('');
  const markup = `
    <div class="bn-surface" aria-hidden="true"><div class="bn-green"></div><div class="bn-apricot"></div></div>
    <canvas class="bn-art" aria-hidden="true"></canvas>
    <div class="bn-paper" aria-hidden="true"></div>
    <header class="bn-top">
     <button class="bn-brand" data-go="0" ${label('Về đầu trang')}><span>${icon('chef')}</span>Bếp Nhà</button>
     <nav ${label('Nội dung trang')} class="bn-mainlinks">${jumplinks}<a data-route="/gioi-thieu/cong-dong">${t('Cộng đồng')}</a></nav>
     <a class="bn-explore" data-route="/trang-chu">${t('Khám phá')} ${icon('upRight')}</a>
     <button class="bn-menu-btn" ${label('Mở menu')} aria-expanded="false">${icon('menu')}</button>
     <nav hidden class="bn-pop" ${label('Điều hướng điện thoại')}>${jumplinks}<a data-route="/gioi-thieu/cong-dong">${t('Cộng đồng')}</a><a data-route="/tu-lanh">${t('Nấu từ tủ lạnh')} ${icon('leaf')}</a></nav>
    </header>
    <main class="bn-track" aria-label="Bếp Nhà" tabindex="0">
      <section class="bn-panel" aria-labelledby="bn-title">
        <div class="bn-copy">
          <h1 id="bn-title" class="bn-heading"><span>${t('Hôm nay')}</span><em>${t('nấu gì?')}${brush}</em></h1>
          <form class="bn-search" role="search">
            ${icon('search')}<input name="q" type="search" maxlength="100" placeholder="${placeholder}" autocomplete="off" ${label('Tìm công thức')} enterkeyhint="search">
            <button class="bn-submit" type="submit" ${label('Tìm kiếm')}>${icon('right')}</button>
          </form>
          <div class="bn-suggest" role="group" ${label('Gợi ý món ăn')}>
            <span>${t('Gợi ý')}</span>
            ${recipes.map(dish => `<button data-dish="${dish.slug}">${dish.title}</button>`).join('')}
            <a data-route="${recipePath(linkedRecipe)}" ${label('Xem công thức Bánh xèo trên Bếp Nhà')}>${linkedRecipe.title}${icon('upRight')}</a>
          </div>
        </div>
      </section>
      <section class="bn-panel bn-even" aria-labelledby="bn-food">
        <div class="bn-copy">
          <h2 id="bn-food" class="bn-heading"><span data-title></span><span class="bn-stars">${icon('sparkle')}${icon('sparkle')}</span></h2>
          <div class="bn-serves"><span>${t('Khẩu phần')}</span>${amountControls}</div>
          <ul class="bn-ingredients"></ul>
          <div class="bn-actions"><button class="bn-pill" data-go="2">${t('Cách nấu')} ${icon('down')}</button><button class="bn-link" data-open aria-haspopup="dialog">${t('Xem nguyên liệu')}</button></div>
        </div>
      </section>
      <section class="bn-panel" aria-labelledby="bn-cook">
        <div class="bn-copy">
          <h2 id="bn-cook" class="bn-heading"><span>${t('Nấu theo')}</span><em>${t('từng bước.')}</em></h2>
          <div class="bn-stepbar"><strong></strong><div></div></div>
          <p class="bn-instruction" aria-live="polite"></p>
          <div class="bn-actions">
            <button class="bn-round" ${label('Bước trước')} data-prev>${icon('back')}</button>
            <button class="bn-pill" data-next>${t('Bước tiếp')} ${icon('right')}</button>
            <a data-recipe-link="/nau" class="bn-link">${t('Chế độ nấu')} ${icon('upRight')}</a>
          </div>
        </div>
      </section>
      <section class="bn-panel bn-even" aria-labelledby="bn-end">
        <div class="bn-copy">
          <h2 id="bn-end" class="bn-heading"><span>${t('Mỗi bữa cơm,')}</span><em>${t('một câu chuyện.')}${brush}</em></h2>
          <div class="bn-actions">
            <a data-recipe-link="#chia-se-anh" class="bn-pill bn-share">${icon('camera')} ${t('Chia sẻ Cooksnap')}</a>
            <button class="bn-round" data-go="0" ${label('Về đầu trang')}>${icon('replay')}</button>
          </div>
        </div>
      </section>
    </main>
    <footer class="bn-bottom">
      <button class="bn-scroll" data-scroll><span>${icon('down')}</span><b>${t('Cuộn để khám phá')}</b></button>
      <div class="bn-index" ${label('Chuyển cảnh')}>
        <span class="bn-current">01</span>
        ${[0, 1, 2, 3].map((i) => `<button ${label('Đến cảnh', i + 1)} data-go="${i}"></button>`).join('')}
        <span>04</span>
      </div>
      <div class="bn-playback">
        <button class="bn-sound"></button>
        <button class="bn-demo">${icon('play')}<b>${t('Tự động')}</b></button>
        <span class="bn-sound-status" role="status"></span>
      </div>
    </footer>
    <div class="bn-iris" aria-hidden="true"><div class="bn-wipe"></div><span>${icon('chef')}</span></div>
    <dialog class="bn-dialog" aria-labelledby="bn-dialog-title">
      <header><h2 id="bn-dialog-title">${t('Nguyên liệu')}</h2><button class="bn-round" data-close ${label('Đóng')}>${icon('close')}</button></header>
      <div class="bn-serves"><span data-title></span>${amountControls}</div>
      <ul class="bn-ingredients" ${label('Danh sách nguyên liệu')} tabindex="0"></ul>
      <div class="bn-actions">
        <button class="bn-pill" data-go="2">${t('Xem cách nấu')} ${icon('right')}</button>
        <a class="bn-link" data-recipe-link="">${t('Xem công thức')} ${icon('upRight')}</a>
      </div>
    </dialog>
  `;

  const node = document.createElement('div');
  node.className = 'bn-page';
  node.lang = locale;
  node.dataset.scene = '0';
  node.innerHTML = markup;
  root.append(node);
  const $ = (s) => node.querySelector(s);
  const all = (s) => Array.from(node.querySelectorAll(s));
  const track = $('.bn-track'),
    panels = all('.bn-panel'),
    canvas = $('.bn-art');
  const query = $('.bn-search input'),
    menu = $('.bn-pop'),
    menuButton = $('.bn-menu-btn');
  const modal = $('.bn-dialog'),
    demo = $('.bn-demo');
  const header = $('.bn-top');
  const footer = $('.bn-bottom');
  const soundStatus = $('.bn-sound-status');
  const copies = all('.bn-copy');
  const form = $('.bn-search');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stop = new AbortController();
  const listen = (el, event, fn, opts = {}) =>
    el.addEventListener(event, fn, { ...opts, signal: stop.signal });
  const clamp = (value, low, high) => Math.min(high, Math.max(value, low));
  const smooth = (v) => v * v * (3 - 2 * v);
  const playingMotion = () => !reduced.matches || autoplay;
  let index = 0,
    servings = 4,
    step = 0,
    position = 0,
    from = 0,
    transition = 0;
  let time = 0,
    buildStart = -10,
    likeStart = -10,
    autoClock = 0,
    lastAuto = -1,
    autoplay = false;
  let frame = 0,
    last = 0,
    alive = true,
    seen = true,
    dirty = true,
    pausedAt = 0;
  let targetX = 0,
    targetY = 0,
    mouseX = 0,
    mouseY = 0;
  let kitchen;
  let settleTimer,
    scrollOrigin = null,
    held = false;
  let lastTop,
    lastWidth = -1,
    lastHeight = -1;
  const original = { servings, step };
  const soundButton = $('.bn-sound');
  const sound = createIntroSound((status) => {
    const enabled = status === 'playing' || status === 'loading';
    const action = enabled ? t('Tắt âm thanh') : t('Bật âm thanh');
    soundButton.innerHTML = icon(enabled ? 'sound' : 'muted');
    soundButton.title = action;
    soundButton.setAttribute('aria-label', action);
    soundButton.setAttribute('aria-busy', String(status === 'loading'));
    soundStatus.textContent = status === 'waiting'
      ? t('Chạm vào trang để nghe nhạc')
      : status === 'error' ? t('Không thể phát âm thanh. Nhấn loa để thử lại.') : '';
  });

  function setMenu(open) {
    if (!open && menu.contains(document.activeElement)) menuButton.focus();
    menu.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? t('Đóng menu') : t('Mở menu'));
    menuButton.innerHTML = icon(open ? 'close' : 'menu');
  }
  function setRecipe(dish) {
    recipe = dish;
    const row = (i) => `<li><span>${t(dish.ingredients[i][0])}</span><strong data-amount="${i}"></strong></li>`;
    all('[data-title]').forEach((el) => (el.textContent = dish.title));
    $('.bn-panel .bn-ingredients').innerHTML = dish.highlights.map(row).join('');
    $('.bn-dialog .bn-ingredients').innerHTML = dish.ingredients.map((_, i) => row(i)).join('');
    $('.bn-stepbar div').innerHTML = dish.steps.map((_, i) =>
      `<button data-step="${i}" ${label('Bước', i + 1)}></button>`).join('');
    for (const link of all('[data-recipe-link]')) {
      link.dataset.route = recipePath(dish) + link.dataset.recipeLink;
      link.href = link.dataset.route;
    }
    kitchen?.selectDish(dish);
    showStep(0);
    quantities();
    dirty = true;
    schedule();
  }
  function quantities() {
    all('output').forEach((el) => (el.textContent = servings + ' ' + (locale === 'en' && servings === 1 ? 'person' : t('người'))));
    all('[data-by]').forEach(
      (btn) => (btn.disabled = Number(btn.dataset.by) > 0 ? servings >= 20 : servings <= 1),
    );
    all('[data-amount]').forEach((el) => {
      const [, value, unit] = recipe.ingredients[Number(el.dataset.amount)];
      el.textContent = value === null ? t(unit) : amount(value, servings) + ' ' + t(unit);
    });
    $('.bn-instruction').textContent = instruction();
  }
  function showStep(value) {
    step = clamp(value, 0, recipe.steps.length - 1);
    $('.bn-stepbar strong').textContent = t('Bước') + ' ' + (step + 1) + ' / ' + recipe.steps.length;
    all('[data-step]').forEach((btn, i) => {
      btn.classList.toggle('bn-visited', i < step);
      if (i === step) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
    const el = $('.bn-instruction');
    el.textContent = instruction();
    if (playingMotion() && index === 2)
      el.animate(
        [
          { opacity: 0.3, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 270 },
      );
    $('[data-prev]').disabled = step === 0;
    $('[data-next]').innerHTML = (step === recipe.steps.length - 1 ? t('Hoàn tất') : t('Bước tiếp')) + icon('right');
  }
  function scene(value, instant = false) {
    value = clamp(value, 0, 3);
    if (!instant && value === index) return;
    index = value;
    sound.setScene(index);
    node.dataset.scene = String(value);
    panels.forEach((panel, i) => {
      panel.classList.toggle('bn-current-panel', i === value);
      panel.inert = i !== value;
    });
    all('button[data-go]').forEach((btn) => {
      if (Number(btn.dataset.go) === value) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
    $('.bn-current').textContent = '0' + (value + 1);
    $('[data-scroll]').innerHTML =
      '<span>' +
      icon(value === 3 ? 'up' : 'down') +
      '</span><b>' +
      (value === 3 ? t('Về đầu trang') : t('Cuộn để khám phá')) +
      '</b>';
    $('[data-scroll]').setAttribute('aria-label', value === 3 ? t('Về đầu trang') : t('Đến cảnh tiếp theo'));
    if (value === 2) buildStart = time;
    if (value === 3) likeStart = time + 0.3;
    from = position;
    if (Math.abs(from - index) > 1.25) from = index + (from < index ? -0.8 : 0.8);
    transition = instant || !playingMotion() ? 1 : 0;
    if (transition === 1) position = index;
    dirty = true;
    schedule();
  }
  function go(n) {
    clearTimeout(settleTimer);
    scrollOrigin = null;
    if (modal.open) modal.close();
    setMenu(false);
    const next = clamp(n, 0, 3);
    if (document.activeElement === query) query.blur();
    // For a single scene use native scrolling. Skip distant sections directly.
    const direct = Math.abs(next - index) > 1 || !playingMotion();
    track.scrollTo({ top: next * track.clientHeight, behavior: direct ? 'instant' : 'smooth' });
    if (direct) scene(next);
    if (!autoplay && document.activeElement?.closest('.bn-panel')) track.focus({ preventScroll: true });
  }

  function search(raw) {
    const { route, dish } = introSearch(raw);
    if (route) return navigate(route);
    query.value = dish.title;
    setRecipe(dish);
    go(1);
  }

  function stopShow(restore = true) {
    if (!autoplay) return;
    autoplay = false;
    sound.setDemo(null);
    node.classList.remove('bn-reset');
    if (restore) {
      query.value = original.query;
      servings = original.servings;
      showStep(original.step);
      quantities();
    }
    query.placeholder = placeholder;
    demo.innerHTML = icon('play') + '<b>' + t('Tự động') + '</b>';
    demo.setAttribute('aria-pressed', 'false');
    demo.setAttribute('aria-label', t('Tự động xem bốn cảnh'));
    if (reduced.matches) {
      position = index;
      transition = 1;
    }
    dirty = true;
    schedule();
  }
  function startShow() {
    original.servings = servings;
    original.query = query.value;
    query.value = '';
    original.step = step;
    servings = 4;
    quantities();
    showStep(recipe.steps.length - 1);
    autoClock = 0;
    lastAuto = -1;
    autoplay = true;
    sound.setDemo(() => autoClock);
    demo.innerHTML = icon('pause') + '<b>' + t('Dừng') + '</b>';
    demo.setAttribute('aria-pressed', 'true');
    demo.setAttribute('aria-label', t('Dừng tự động'));
    go(0);
    schedule();
  }
  function runShow(dt) {
    autoClock += dt;
    const elapsed = autoClock;
    // Eighteen seconds, matching the four scenes of the original animation.
    if (elapsed >= 16.72 && !reduced.matches) node.classList.add('bn-reset');
    const desired = elapsed < 3.42 ? 0 : elapsed < 7.95 ? 1 : elapsed < 12.98 ? 2 : elapsed < 17.3 ? 3 : 0;
    if (lastAuto !== desired) {
      lastAuto = desired;
      go(desired);
      if (elapsed >= 17.3) {
        position = 0;
        transition = 1;
      }
    }
    const hint =
      elapsed > 0.85 && elapsed < 3.7 ? recipe.title.slice(0, Math.ceil((elapsed - 0.85) * 5)) : placeholder;
    if (query.placeholder !== hint) query.placeholder = hint;
    const n = elapsed < 6.18 ? 4 : elapsed < 6.78 ? 3 : 2;
    if (servings !== n) {
      servings = n;
      quantities();
    }
    if (elapsed >= 18) stopShow();
  }

  function schedule() {
    if (!frame && alive && seen && !document.hidden && !modal.open) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!seen || document.hidden || modal.open || !alive) return;
    if (!kitchen) {
      if (!canvas.getContext('2d')) return;
      kitchen = makeKitchen(canvas);
      kitchen.selectDish(recipe);
      size(true);
    }
    if (!dirty && now - last < 30) {
      schedule();
      return;
    }
    const dt = last ? Math.max(0, (now - last) / 1000) : 0;
    last = now;
    if (autoplay) runShow(dt);
    if (playingMotion()) {
      time += Math.min(0.09, dt);
      transition = clamp(transition + dt / 0.84, 0, 1);
      position = from + (index - from) * smooth(transition);
      mouseX += (targetX - mouseX) * Math.min(dt * 6, 1);
      mouseY += (targetY - mouseY) * Math.min(dt * 6, 1);
    } else {
      position = index;
      mouseX = mouseY = 0;
    }
    const age = time - buildStart;
    const build = playingMotion() && index === 2 && age < 3.12 ? 8.05 + age * 1.45 : null;
    const like = playingMotion() ? clamp((time - likeStart) / 1.75, 0, 1) : 1;
    kitchen.render({ time, position, build, mouseX, mouseY, like });
    dirty = false;
    if (playingMotion()) schedule();
  }
  function size(force = false) {
    const w = node.clientWidth,
      h = node.clientHeight;
    if (!w || !h) return;
    const portrait = matchMedia('(orientation: portrait)').matches;
    let layout;
    if (portrait) {
      const bottom = footer.offsetTop - (soundStatus.offsetHeight ? soundStatus.offsetHeight + 4 : 0);
      const contentHeight = Math.max(...copies.map((copy) => copy.scrollHeight));
      layout = portraitLayout(h, header.offsetTop + header.offsetHeight, bottom, contentHeight);
      node.style.setProperty('--copy-top', layout.top + 'px');
      node.style.setProperty('--copy-room', layout.room + 'px');
      node.style.setProperty('--copy-overflow', contentHeight > layout.room ? 'auto' : 'visible');
    }
    if (!force && w === lastWidth && h === lastHeight && layout?.top === lastTop) return;
    lastTop = layout?.top;
    // Initial canvas setup must not cancel a search already scrolling to a dish.
    if (h !== lastHeight) track.scrollTop = index * track.clientHeight;
    lastWidth = w;
    lastHeight = h;
    kitchen?.resize(w, h, layout);
    dirty = true;
    schedule();
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    pausedAt = performance.now();
    sound.setPaused(true);
  }
  function resume() {
    if (!seen || document.hidden || modal.open || !alive) return;
    sound.setPaused(false);
    if (pausedAt) {
      last = 0;
      pausedAt = 0;
    }
    dirty = true;
    schedule();
  }
  for (const a of all('[data-route], [data-recipe-link]')) {
    if (a.dataset.route) a.href = a.dataset.route;
    listen(a, 'click', (event) => {
      if (
        event.ctrlKey ||
        event.shiftKey ||
        event.metaKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      event.preventDefault();
      const route = a.dataset.route;
      const state = route.endsWith('/nau')
        ? { servings }
        : route.includes('#chia-se-anh')
          ? { focusCooksnap: true }
          : undefined;
      navigate(route, state);
    });
  }
  listen(
    node,
    'pointerdown',
    (event) => {
      if (!event.target.closest('.bn-sound')) sound.unlock();
      if (!event.target.closest('.bn-playback')) stopShow();
      if (!menu.hidden && !event.target.closest('.bn-pop,.bn-menu-btn')) setMenu(false);
    },
    { capture: true },
  );
  // Touch activation can arrive on release rather than pointerdown.
  listen(node, 'pointerup', (event) => {
    if (event.pointerType !== 'mouse' && !event.target.closest('.bn-sound')) sound.unlock();
  }, { capture: true });
  listen(node, 'click', (event) => {
    if (!event.target.closest('.bn-sound')) sound.unlock();
    const btn = event.target.closest('button');
    if (!btn || (btn.type === 'submit' && btn.form)) return;
    if (btn === soundButton) {
      sound.toggle();
      return;
    }
    sound.click();
    if (btn === demo) {
      if (autoplay) stopShow();
      else startShow();
      return;
    }
    stopShow();
    const data = btn.dataset;
    if (data.go !== undefined) go(Number(data.go));
    else if (data.by) {
      servings = clamp(servings + Number(data.by), 1, 20);
      quantities();
    } else if (data.dish) search(data.dish);
    else if (data.step !== undefined) showStep(Number(data.step));
    else if ('next' in data) {
      if (step === recipe.steps.length - 1) go(3);
      else showStep(step + 1);
    } else if ('prev' in data) showStep(step - 1);
    else if ('open' in data) {
      modal.showModal();
      $('.bn-dialog .bn-ingredients').scrollTop = 0;
      pause();
    } else if ('close' in data) modal.close();
    else if ('scroll' in data) go((index + 1) % 4);
    else if (btn === menuButton) setMenu(menu.hidden);
  });
  listen(modal, 'close', resume);
  listen(modal, 'click', (event) => {
    if (event.target === modal) {
      const r = modal.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        modal.close();
    }
  });
  listen(form, 'submit', (event) => {
    event.preventDefault();
    stopShow();
    search(query.value);
  });
  const screen = window.visualViewport;
  function fitSearch() {
    let shift = 0;
    if (screen && document.activeElement === query && screen.scale === 1 && screen.height < node.clientHeight - 80) {
      const top = panels[0].getBoundingClientRect().top + copies[0].offsetTop;
      shift = searchShift(top + form.offsetTop, top + copies[0].offsetHeight, screen.offsetTop, screen.height);
    }
    node.classList.toggle('bn-keyboard', shift < 0);
    node.style.setProperty('--search-shift', shift + 'px');
  }
  listen(query, 'focus', () => {
    stopShow();
    fitSearch();
  });
  listen(query, 'blur', fitSearch);
  if (screen) {
    listen(screen, 'resize', fitSearch);
    listen(screen, 'scroll', fitSearch);
  }
  listen(
    node,
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const rect = node.getBoundingClientRect();
      targetX = clamp((2 * (e.clientX - rect.left)) / rect.width - 1, -1, 1);
      targetY = clamp((2 * (e.clientY - rect.top)) / rect.height - 1, -1, 1);
    },
    { passive: true },
  );
  listen(node, 'pointerleave', () => {
    targetX = targetY = 0;
  });
  listen($('.bn-share'), 'pointerenter', () => {
    likeStart = time;
  });
  // Settle only after a user scroll. Browser scroll snapping can move focus
  // to a neighboring panel while a cook is repeatedly pressing Next.
  function startScroll() {
    stopShow();
    if (scrollOrigin === null) scrollOrigin = index;
  }
  function settle() {
    clearTimeout(settleTimer);
    if (held || scrollOrigin === null || modal.open) return;
    settleTimer = setTimeout(() => {
      if (modal.open) return;
      const fraction = track.scrollTop / Math.max(1, track.clientHeight);
      const origin = scrollOrigin;
      scrollOrigin = null;
      let target = Math.round(fraction);
      if (origin !== null && Math.abs(fraction - origin) > 0.095 && target === origin) {
        target = origin + Math.sign(fraction - origin);
      }
      if (Math.abs(fraction - target) > 0.001) go(target);
    }, 155);
  }
  listen(
    track,
    'wheel',
    () => {
      startScroll();
      settle();
    },
    { passive: true },
  );
  listen(
    track,
    'touchstart',
    () => {
      held = true;
      clearTimeout(settleTimer);
      startScroll();
    },
    { passive: true },
  );
  for (const type of ['touchend', 'touchcancel']) {
    listen(
      track,
      type,
      () => {
        held = false;
        settle();
      },
      { passive: true },
    );
  }
  listen(
    track,
    'scroll',
    () => {
      const next = Math.round(track.scrollTop / Math.max(1, track.clientHeight));
      if (next !== index) {
        setMenu(false);
        scene(next);
      }
      settle();
    },
    { passive: true },
  );
  listen(document, 'keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || modal.open) return;
    if (e.target !== soundButton) sound.unlock();
    if (e.key === 'Escape') {
      setMenu(false);
      stopShow();
      return;
    }
    if (e.key === 'Tab') stopShow();
    if (e.target === query || (e.target !== document.body && !node.contains(e.target))) return;
    const next = {
      ArrowDown: index + 1,
      PageDown: index + 1,
      ArrowUp: index - 1,
      PageUp: index - 1,
      Home: 0,
      End: 3,
    }[e.key];
    if (typeof next === 'number') {
      e.preventDefault();
      stopShow();
      go(next);
    }
  });
  listen(document, 'visibilitychange', () => (document.hidden ? pause() : resume()));
  listen(reduced, 'change', () => {
    stopShow();
    position = index;
    transition = 1;
    dirty = true;
    schedule();
  });
  const observer = new ResizeObserver(() => size());
  for (const el of [node, header, footer, soundStatus, ...copies]) observer.observe(el);
  const viewport = new IntersectionObserver((entries) => {
    seen = entries[0].isIntersecting;
    if (seen) resume();
    else pause();
  });
  viewport.observe(node);
  document.fonts.ready.then(() => {
    if (alive) {
      kitchen?.refreshType();
      dirty = true;
      schedule();
    }
  });
  demo.setAttribute('aria-label', t('Tự động xem bốn cảnh'));
  demo.setAttribute('aria-pressed', 'false');
  setRecipe(recipe);
  scene(0, true);
  size();
  return () => {
    alive = false;
    clearTimeout(settleTimer);
    stop.abort();
    pause();
    sound.dispose();
    observer.disconnect();
    viewport.disconnect();
    if (modal.open) modal.close();
    kitchen?.dispose();
    node.remove();
  };
}
