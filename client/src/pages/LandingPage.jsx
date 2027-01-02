import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { localizeText as __translateUiText, localizeUnit, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { RecipeCard } from '../features/recipes/RecipeCard.jsx';
import { ErrorState, SkeletonGrid } from '../features/recipes/RecipeStates.jsx';
import { challengeApi, discoveryApi, recipeApi, taxonomyApi } from '../services/apiClient.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import {
  revealClass,
  useCountUp,
  useDocumentVisible,
  useMediaQuery,
  useOnScreen,
  usePointerParallax,
  usePrefersReducedMotion,
  useReveal,
  useStickyProgress,
} from '../lib/useMotion.js';
import { optimizedImageUrl } from '../utils/image.js';
import { activeStepIndex, pickHeroRecipes, timeLeft, timeLeftLabel } from '../utils/landing.js';
import { buildWebPageJsonLd } from '../utils/seo.js';
import { Icon } from '../components/Icon.jsx';

const FALLBACK_MARQUEE = [
  'Món nhà làm',
  'Món chay',
  'Bữa sáng',
  'Eat clean',
  'Dưới 30 phút',
  'Cơm nhà',
  'Món nước',
  'Bữa tối',
];

const STEPS = [
  { icon: 'search', title: 'Tìm món hợp khẩu vị', body: 'Khám phá công thức theo nguyên liệu, thời gian và chế độ ăn.' },
  { icon: 'timer', title: 'Nấu theo từng bước', body: 'Theo dõi hướng dẫn rõ ràng và dùng hẹn giờ ngay trong bếp.' },
  { icon: 'camera', title: 'Khoe món đã nấu', body: 'Chia sẻ Cooksnap để truyền cảm hứng cho người nấu tiếp theo.' },
];

function useSection(loader) {
  const [state, setState] = useState({ status: 'loading', items: [], meta: null, error: null });
  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const result = await loader();
      setState({ status: 'success', items: result.items || [], meta: result.meta || null, error: null });
    } catch (error) {
      setState({ status: 'error', items: [], meta: null, error });
    }
  }, [loader]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

function Reveal({ as: Tag = 'section', className = '', children, ...rest }) {
  const [revealRef, visible] = useReveal();
  const [screenRef, onScreen] = useOnScreen('150px');
  const setRef = useCallback((node) => {
    revealRef(node);
    screenRef(node);
  }, [revealRef, screenRef]);
  const classes = `${revealClass(visible, className)}${onScreen ? '' : ' is-paused'}`;
  return <Tag ref={setRef} className={classes} {...rest}>{children}</Tag>;
}

function SectionMessage({ section, empty, count = 3 }) {
  if (section.status === 'loading') return <SkeletonGrid count={count} className="lp-skeleton-grid" />;
  if (section.status === 'error') {
    // Network failures have no status; use a generic error so a raw browser
    // message ("Failed to fetch") never reaches the page.
    const error = section.error && Number.isFinite(section.error.status) ? section.error : { status: 500 };
    return <ErrorState error={error} onRetry={section.reload} />;
  }
  if (!section.items.length) return <p className="lp-state">{__translateUiText(empty)}</p>;
  return null;
}

function HeroStamp() {
  const stampId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const circleId = `lp-stamp-${stampId}`;
  return (
    <span className="lp-stamp" aria-hidden="true">
      <svg viewBox="0 0 120 120" width="120" height="120">
        <defs>
          <path id={circleId} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text>
          <textPath href={`#${circleId}`} textLength="272" lengthAdjust="spacingAndGlyphs">
            {__translateUiText('NẤU THỬ • CHIA SẺ • LƯU LẠI •')}
          </textPath>
        </text>
      </svg>
      <span><Icon name="chef" size={25} /></span>
    </span>
  );
}

function HeroVisual({ recipes, status, onRetry }) {
  const parallax = usePointerParallax();
  const mobile = useMediaQuery('(max-width: 767px)');
  const [screenRef, onScreen] = useOnScreen();
  const picked = pickHeroRecipes(recipes, 4);

  if (status === 'loading') {
    return (
      <div className="lp-hero-visual" aria-hidden="true">
        <span className="lp-hero-glow" />
        <span className="lp-photo lp-photo-1 lp-photo-skeleton" />
        <span className="lp-photo lp-photo-2 lp-photo-skeleton" />
        <span className="lp-photo lp-photo-3 lp-photo-skeleton" />
      </div>
    );
  }

  return (
    <div
      className={`lp-hero-visual${onScreen ? '' : ' is-paused'}`}
      ref={screenRef}
      {...(mobile ? {} : parallax)}
    >
      <span className="lp-hero-glow" aria-hidden="true" />
      <svg className="lp-steam" viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
        <path d="M18 72 C2 52 34 40 18 12" />
        <path d="M40 72 C24 52 56 32 40 4" />
        <path d="M62 72 C46 52 78 40 62 12" />
      </svg>
      {picked.map((recipe, index) => {
        const src = optimizedImageUrl(recipe.coverImage.secureUrl, { width: 520, height: 680 });
        return (
          <Link className={`lp-photo lp-photo-${index + 1}`} key={recipe.id} to={`/cong-thuc/${recipe.slug}`}>
            <img
              src={src}
              alt={__translateUiValue((`Ảnh món ${recipe.title}`))}
              width="520"
              height="680"
              loading={index ? 'lazy' : 'eager'}
            />
          </Link>
        );
      })}
      {!picked.length && (
        <div className="lp-photo lp-photo-empty">
          <Icon name="chef" size={46} />
          <span>
            {__translateUiText(status === 'error'
              ? 'Không thể tải ảnh món lúc này.'
              : 'Căn bếp đang chờ món đầu tiên')}
          </span>
          {status === 'error' && (
            <button className="lp-photo-retry" type="button" onClick={onRetry}>
              {__translateUiText('Thử lại')}
            </button>
          )}
        </div>
      )}
      <HeroStamp />
    </div>
  );
}

function Marquee({ categories, tags, trending }) {
  const [paused, setPaused] = useState(false);
  const [marqueeRef, onScreen] = useOnScreen('120px');
  const pageVisible = useDocumentVisible();
  const reduced = usePrefersReducedMotion();
  const sections = [categories, tags, trending];
  const loading = sections.every((section) => section.status === 'loading');
  const failed = sections.some((section) => section.status === 'error');
  const categoryItems = categories.items.map((item) => item.name).filter(Boolean);
  const tagItems = [...tags.items.map((item) => item.name), ...trending.items.map((item) => item.keyword)].filter(Boolean);
  const firstRow = categoryItems.length ? categoryItems : FALLBACK_MARQUEE.slice(0, 4);
  const secondRow = tagItems.length ? tagItems : FALLBACK_MARQUEE.slice(4);
  const holding = paused || !onScreen || !pageVisible || reduced;

  if (loading) {
    return (
      <section className="lp-marquee" aria-label={__translateUiText('Khám phá Bếp Nhà')} aria-busy="true">
        <span className="lp-marquee-skeleton" aria-hidden="true" />
        <span className="lp-marquee-skeleton" aria-hidden="true" />
        <span className="sr-only">{__translateUiText('Đang tải danh mục và nguyên liệu.')}</span>
      </section>
    );
  }

  return (
    <section
      className={`lp-marquee${holding ? ' is-paused' : ''}`}
      aria-label={__translateUiText('Khám phá Bếp Nhà')}
      ref={marqueeRef}
    >
      {[firstRow, secondRow].map((row, rowIndex) => (
        <div className={`lp-marquee-row lp-marquee-row-${rowIndex + 1}`} key={rowIndex} aria-hidden="true">
          <div>
            {[...row, ...row].map((item, index) => (
              <span key={`${item}-${index}`}>{__translateUiValue((item))}<b>•</b></span>
            ))}
          </div>
        </div>
      ))}
      <div className="lp-marquee-controls">
        {failed && (
          <button
            className="lp-marquee-retry"
            type="button"
            onClick={() => sections.forEach((section) => section.reload())}
          >
            {__translateUiText('Thử lại')}
          </button>
        )}
        {!reduced && (
          <button
            className="lp-marquee-toggle"
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
          >
            {__translateUiText(paused ? 'Tiếp tục chuyển động' : 'Tạm dừng chuyển động')}
          </button>
        )}
      </div>
    </section>
  );
}

function StepsSection() {
  const [node, setNode] = useState(null);
  const reduced = usePrefersReducedMotion();
  const mobile = useMediaQuery('(max-width: 767px)');
  const flat = reduced || mobile;
  const progress = useStickyProgress(node, flat);
  const current = activeStepIndex(progress, STEPS.length);
  const phoneProgress = flat ? (current + 1) / STEPS.length : progress;

  return (
    <section className={`lp-steps${flat ? ' is-flat' : ''}`} ref={setNode} aria-labelledby="lp-steps-title">
      <div className="lp-steps-sticky">
        <div className="lp-section-heading">
          <p className="eyebrow">{__translateUiText('Cách Bếp Nhà hoạt động')}</p>
          <h2 id="lp-steps-title">{__translateUiText('Nấu theo từng bước')}</h2>
        </div>
        <div className="lp-steps-layout">
          <ol className="lp-step-list">
            {STEPS.map((step, index) => (
              <li className={!flat && index === current ? 'is-active' : ''} key={step.title}>
                <span className="lp-step-icon"><Icon name={step.icon} size={22} /></span>
                <span>
                  <strong>{__translateUiText(step.title)}</strong>
                  <small>{__translateUiText(step.body)}</small>
                </span>
              </li>
            ))}
          </ol>
          <div className="lp-phone" aria-hidden="true">
            <div className="lp-phone-screen">
              <span className="lp-phone-notch" />
              <Icon name={STEPS[current].icon} size={38} />
              <strong>{__translateUiText(STEPS[current].title)}</strong>
              <span className="lp-phone-line" />
              <span className="lp-phone-line short" />
              <span className="lp-phone-timer">
                <Icon name="timer" size={15} />
                {current === 1 ? '12:40' : __translateUiText('Sẵn sàng')}
              </span>
              <span className="lp-phone-progress">
                <i style={{ transform: `scaleX(${Math.max(0.04, phoneProgress)})` }} />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PantrySection({ section }) {
  const suggestion = section.status === 'success' ? section.items[0] : null;
  return (
    <Reveal className="lp-pantry" aria-labelledby="lp-pantry-title">
      <div>
        <p className="eyebrow"><Icon name="leaf" size={15} />{__translateUiText('Tủ lạnh còn gì?')}</p>
        <h2 id="lp-pantry-title">{__translateUiText('Nấu ngon từ những gì đang có')}</h2>
        <p>{__translateUiText('Nhập nguyên liệu trong bếp, Bếp Nhà gợi ý những món bạn có thể bắt tay vào nấu.')}</p>
        <Link className="primary-button button-link" to="/tu-lanh">
          {__translateUiText('Mở tủ lạnh')}<Icon name="arrow-right" size={16} />
        </Link>
      </div>
      <div className="lp-pot">
        <span className="lp-pot-decor" aria-hidden="true">
          <span className="lp-ingredient lp-ingredient-a">{__translateUiText('trứng')}</span>
          <span className="lp-ingredient lp-ingredient-b">{__translateUiText('cà chua')}</span>
          <span className="lp-ingredient lp-ingredient-c">{__translateUiText('rau xanh')}</span>
          <span className="lp-pot-body"><Icon name="utensils" size={40} /></span>
        </span>
        <div className="lp-pantry-result" aria-busy={section.status === 'loading'}>
          <SectionMessage section={section} empty="Chưa có công thức gợi ý." count={1} />
          {suggestion && (
            <Link className="lp-pantry-suggestion" to={`/cong-thuc/${suggestion.slug}`}>
              {suggestion.coverImage?.secureUrl ? (
                <img src={optimizedImageUrl(suggestion.coverImage.secureUrl, { width: 88, height: 88 })} alt="" width="88" height="88" loading="lazy" />
              ) : (
                <Icon name="chef" size={32} />
              )}
              <span>
                <small>{__translateUiText('Gợi ý hôm nay')}</small>
                <strong>{__translateUiValue(suggestion.title)}</strong>
              </span>
              <Icon name="arrow-right" size={16} />
            </Link>
          )}
        </div>
      </div>
    </Reveal>
  );
}

function Stat({ label, value }) {
  const [ref, visible] = useReveal();
  const shown = useCountUp(value, 1400, visible);
  return (
    <div className="lp-stat" ref={ref}>
      <dt>{localizeUnit(value, label)}</dt>
      <dd>
        <span className="sr-only">{__translateUiValue((value))}</span>
        <span aria-hidden="true">{__translateUiValue((shown))}</span>
      </dd>
    </div>
  );
}

function StatsSection({ recipes, challenges }) {
  if (recipes.status === 'loading' || challenges.status === 'loading') {
    return (
      <section className="lp-stats" aria-busy="true" aria-label={__translateUiText('Số liệu Bếp Nhà')}>
        <div className="lp-stat-skeleton" aria-hidden="true" />
        <div className="lp-stat-skeleton" aria-hidden="true" />
      </section>
    );
  }

  const values = [
    { label: 'Công thức', value: recipes.meta?.total },
    { label: 'Thử thách', value: challenges.meta?.total },
  ].filter((item) => typeof item.value === 'number');

  // The brief says to hide this section rather than invent a number.
  if (!values.length) return null;

  return (
    <Reveal as="dl" className="lp-stats" aria-label={__translateUiText('Số liệu Bếp Nhà')}>
      {values.map((item) => <Stat key={item.label} {...item} />)}
    </Reveal>
  );
}

function FeaturedSection({ section }) {
  return (
    <Reveal className="lp-featured" aria-labelledby="lp-featured-title" aria-busy={section.status === 'loading'}>
      <div className="lp-section-heading">
        <p className="eyebrow">{__translateUiText('Từ căn bếp cộng đồng')}</p>
        <h2 id="lp-featured-title">{__translateUiText('Món nổi bật để nấu hôm nay')}</h2>
      </div>
      <SectionMessage section={section} empty="Chưa có công thức nổi bật." />
      {section.items.length > 0 && (
        <div className="lp-recipe-grid">
          {section.items.map((recipe) => <RecipeCard recipe={recipe} key={recipe.id} />)}
        </div>
      )}
    </Reveal>
  );
}

function ChallengesSection({ section }) {
  return (
    <Reveal className="lp-challenges" aria-labelledby="lp-challenges-title" aria-busy={section.status === 'loading'}>
      <div className="lp-section-heading">
        <p className="eyebrow">{__translateUiText('Cùng nhau vào bếp')}</p>
        <h2 id="lp-challenges-title">{__translateUiText('Thử thách đang diễn ra')}</h2>
      </div>
      <SectionMessage section={section} empty="Hiện chưa có thử thách nào đang diễn ra." count={2} />
      {section.items.length > 0 && (
        <div className="lp-challenge-grid">
          {section.items.map((challenge) => {
            const remaining = timeLeft(challenge.endsAt);
            return (
              <article className="lp-challenge" key={challenge.id}>
                {challenge.bannerUrl ? (
                  <img
                    src={optimizedImageUrl(challenge.bannerUrl, { width: 800, height: 400 })}
                    alt={__translateUiValue((`Banner thử thách ${challenge.title}`))}
                    width="800"
                    height="400"
                    loading="lazy"
                  />
                ) : (
                  <span className="lp-challenge-placeholder" aria-hidden="true">
                    <Icon name="trophy" size={40} />
                  </span>
                )}
                <div>
                  <span className="status-badge status-active">{__translateUiText('Đang diễn ra')}</span>
                  <h3><Link to={`/thu-thach/${challenge.id}`}>{__translateUiValue((challenge.title))}</Link></h3>
                  <p>{__translateUiValue((challenge.description || 'Tham gia bằng công thức public của bạn.'))}</p>
                  {remaining && (
                    <small>
                      <Icon name="clock" size={15} />
                      {__translateUiValue(timeLeftLabel(remaining))}
                    </small>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Reveal>
  );
}

export function LandingPage() {
  const { locale } = useLocale();
  const { isAuthenticated } = useAuth();
  const pageVisible = useDocumentVisible();
  const featured = useSection(useCallback(
    () => recipeApi.list({ featured: true, limit: 3 }).then((result) => ({ items: result.data, meta: result.meta })),
    [],
  ));
  const latest = useSection(useCallback(
    () => recipeApi.list({ limit: 6, sort: 'newest' }).then((result) => ({ items: result.data, meta: result.meta })),
    [],
  ));
  const challenges = useSection(useCallback(
    () => challengeApi.list({ status: 'ACTIVE', limit: 3 }).then((result) => ({ items: result.data, meta: result.meta })),
    [],
  ));
  const categories = useSection(useCallback(
    () => taxonomyApi.categories().then((items) => ({ items })),
    [],
  ));
  const tags = useSection(useCallback(
    () => taxonomyApi.tags().then((items) => ({ items })),
    [],
  ));
  const trending = useSection(useCallback(
    () => discoveryApi.trendingKeywords().then((result) => ({ items: result.keywords })),
    [],
  ));

  const heroRecipes = latest.items.length ? latest.items : featured.items;
  const heroStatus = latest.status === 'error' && featured.status === 'success' ? 'success' : latest.status;
  const heroLeadImage = pickHeroRecipes(heroRecipes, 1)[0];

  const landingDescription = 'Bếp Nhà giúp bạn tìm món, nấu theo từng bước và chia sẻ món đã nấu cùng cộng đồng.';
  const landingJsonLd = useMemo(
    () => buildWebPageJsonLd({
      origin: window.location.origin,
      path: '/gioi-thieu/cong-dong',
      type: 'AboutPage',
      name: 'Giới thiệu Bếp Nhà | Bếp Nhà',
      description: landingDescription,
      locale,
      breadcrumbs: [
        { name: 'Trang chủ', path: '/trang-chu' },
        { name: 'Giới thiệu', path: '/gioi-thieu/cong-dong' },
      ],
    }),
    [locale],
  );

  useDocumentMeta({
    title: 'Giới thiệu Bếp Nhà | Bếp Nhà',
    description: landingDescription,
    keywords: 'giới thiệu Bếp Nhà, cộng đồng công thức nấu ăn Việt Nam, chế độ nấu từng bước',
    url: `${window.location.origin}/gioi-thieu/cong-dong`,
    image: heroLeadImage?.coverImage?.secureUrl,
    imageAlt: heroLeadImage ? `Ảnh món ${heroLeadImage.title}` : undefined,
    jsonLd: landingJsonLd,
  });

  return (
    <div className={`lp-page${pageVisible ? '' : ' is-paused'}`}>
      <section className="lp-hero" aria-labelledby="lp-hero-title">
        <div className="lp-hero-copy">
          <p className="eyebrow"><Icon name="sparkles" size={15} />{__translateUiText('Cộng đồng công thức nấu ăn')}</p>
          <h1 id="lp-hero-title">
            <span className="lp-title-line"><span>{__translateUiText('Mở nắp nồi,')}</span></span>
            <span className="lp-title-line"><em>{__translateUiText('bắt đầu bữa ngon.')}</em></span>
          </h1>
          <p>{__translateUiText('Bếp Nhà giúp bạn tìm món, nấu theo từng bước và chia sẻ món đã nấu cùng cộng đồng.')}</p>
          <div className="lp-hero-actions">
            <Link className="primary-button button-link" to="/cong-thuc">{__translateUiText('Khám phá công thức')}</Link>
            <Link className="secondary-button button-link" to={isAuthenticated ? '/cong-thuc-moi' : '/dang-ky'}>
              {__translateUiText(isAuthenticated ? 'Viết công thức' : 'Tham gia cộng đồng')}
            </Link>
          </div>
        </div>
        <HeroVisual recipes={heroRecipes} status={heroStatus} onRetry={latest.reload} />
      </section>

      <Marquee categories={categories} tags={tags} trending={trending} />

      <StepsSection />

      <PantrySection section={latest} />

      <StatsSection recipes={latest} challenges={challenges} />

      <FeaturedSection section={featured} />

      <ChallengesSection section={challenges} />

      <Reveal className="lp-cta">
        <HeroStamp />
        <div>
          <p className="eyebrow">{__translateUiText('Bếp Nhà')}</p>
          <h2>{__translateUiText('Mỗi bữa cơm, một câu chuyện.')}</h2>
          <p>{__translateUiText('Tìm cảm hứng cho bữa ăn tiếp theo, rồi chia sẻ câu chuyện của bạn.')}</p>
        </div>
        <Link className="primary-button button-link" to={isAuthenticated ? '/cong-thuc-moi' : '/dang-ky'}>
          {__translateUiText(isAuthenticated ? 'Viết công thức' : 'Tham gia cộng đồng')}<Icon name="arrow-right" size={16} />
        </Link>
      </Reveal>
    </div>
  );
}
