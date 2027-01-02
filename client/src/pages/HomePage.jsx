import { getIntlLocale, localizeText as __translateUiText, localizeUnit, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { RecipeCard } from '../features/recipes/RecipeCard.jsx';
import { TonightPicker } from '../features/recipes/TonightPicker.jsx';
import { SkeletonGrid } from '../features/recipes/RecipeStates.jsx';
import { challengeApi, discoveryApi, recipeApi, taxonomyApi, bannerApi } from '../services/apiClient.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { optimizedImageUrl } from '../utils/image.js';
import { buildWebsiteJsonLd } from '../utils/seo.js';
import { Icon } from '../components/Icon.jsx';
import { revealClass, useCountUp, usePointerParallax, useReveal } from '../lib/useMotion.js';

function Reveal({ as: Tag = 'section', className = '', children, ...rest }) {
  const [ref, visible] = useReveal();
  return <Tag ref={ref} className={revealClass(visible, className)} {...rest}>{children}</Tag>;
}

function CountUpStat({ label, value }) {
  const shown = useCountUp(value);
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <span className="sr-only">{__translateUiValue((value))}</span>
        <span aria-hidden="true">{__translateUiValue((shown))}</span>
      </dd>
    </div>
  );
}

const HOW_STEPS = [
  { icon: 'search', title: 'Tìm món hợp khẩu vị', body: 'Lọc theo nguyên liệu, danh mục, thời gian nấu và chế độ ăn.' },
  { icon: 'timer', title: 'Nấu theo từng bước', body: 'Chế độ nấu toàn màn hình, hẹn giờ cho từng bước, màn hình luôn sáng.' },
  { icon: 'camera', title: 'Khoe món đã nấu', body: 'Đăng ảnh đã nấu, tham gia thử thách và nhận góp ý từ cộng đồng.' },
];

function HeroStamp() {
  return (
    <span className="hero-stamp" aria-hidden="true">
      <svg viewBox="0 0 120 120" width="120" height="120">
        <defs>
          <path id="hero-stamp-circle" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text>
          <textPath href="#hero-stamp-circle" textLength="272" lengthAdjust="spacingAndGlyphs">
            {__translateUiText("NẤU THỬ • CHIA SẺ • LƯU LẠI •")}
          </textPath>
        </text>
      </svg>
      <span className="hero-stamp-core"><Icon name="chef" size={26} /></span>
    </span>
  );
}

function useSection(loader) {
  const [state, setState] = useState({ status: 'loading', items: [], meta: null, error: null });
  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const result = await loader();
      setState({ status: 'success', items: result.items, meta: result.meta ?? null, error: null });
    } catch (error) {
      setState({ status: 'error', items: [], meta: null, error });
    }
  }, [loader]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

function SectionState({ section, emptyLabel }) {
  if (section.status === 'loading') return <SkeletonGrid count={3} />;
  if (section.status === 'error') {
    return (
      <p className="home-section-state">{__translateUiText("\n        Không thể tải nội dung.")}{__translateUiValue((' '))}
        <button className="text-button" type="button" onClick={section.reload}>{__translateUiText("Thử lại")}</button>
      </p>
    );
  }
  if (section.items.length === 0) return <p className="home-section-state">{__translateUiValue((emptyLabel))}</p>;
  return null;
}

function ActiveChallengeLoader() {
  return challengeApi.list({ status: 'ACTIVE', limit: 3 }).then((result) => ({ items: result.data, meta: result.meta }));
}

function LatestRecipeLoader() {
  return recipeApi.list({ limit: 6, sort: 'newest' }).then((result) => ({ items: result.data, meta: result.meta }));
}

function PopularRecipeLoader() {
  return recipeApi.list({ limit: 3, sort: 'popular' }).then((result) => ({ items: result.data }));
}

function FeaturedRecipeLoader() {
  return recipeApi.list({ limit: 3, featured: true }).then((result) => ({ items: result.data }));
}

function VegetarianRecipeLoader() {
  return recipeApi.list({ limit: 3, diet: 'mon-chay' }).then((result) => ({ items: result.data, meta: result.meta }));
}

function EatCleanRecipeLoader() {
  return recipeApi.list({ limit: 3, diet: 'eat-clean' }).then((result) => ({ items: result.data }));
}

function CooksnapRecipeLoader() {
  return recipeApi.list({ limit: 3, hasCooksnap: true, sort: 'cooksnaps' }).then((result) => ({ items: result.data }));
}

function TrendingLoader() {
  return discoveryApi.trendingKeywords().then((result) => ({ items: result.keywords }));
}

function CategoriesLoader() {
  return taxonomyApi.categories().then((items) => ({ items }));
}

function BannerLoader() {
  return bannerApi.list().then((items) => ({ items }));
}

function BannerCard({ banner }) {
  const cover = optimizedImageUrl(banner.image?.secureUrl, { width: 900, height: 420 });
  const body = (
    <>
      {cover
        ? <img src={cover} alt={__translateUiValue((banner.title))} loading="lazy" width="900" height="420" />
        : <span className="banner-placeholder" aria-hidden="true"><Icon name="sparkles" size={28} /></span>}
      <span className="banner-copy">
        <strong>{__translateUiValue((banner.title))}</strong>
        {banner.subtitle && <span>{__translateUiValue((banner.subtitle))}</span>}
        {banner.linkUrl && <span className="banner-more">{__translateUiText("Xem ngay")}<Icon name="arrow-right" size={15} /></span>}
      </span>
    </>
  );

  if (!banner.linkUrl) return <article className="home-banner">{__translateUiValue((body))}</article>;
  const external = /^https?:\/\//i.test(banner.linkUrl);
  return external
    ? <a className="home-banner" href={banner.linkUrl} target="_blank" rel="noreferrer noopener">{__translateUiValue((body))}</a>
    : <Link className="home-banner" to={banner.linkUrl}>{__translateUiValue((body))}</Link>;
}

function RecipeSection({ id, title, subtitle, section, emptyLabel, moreHref, moreLabel = 'Xem tất cả' }) {
  return (
    <Reveal className="home-section" aria-labelledby={id}>
      <div className="home-section-heading">
        <div>
          <h2 id={id}>{__translateUiValue((title))}</h2>
          {subtitle && <p>{__translateUiValue((subtitle))}</p>}
        </div>
        <Link className="section-link" to={moreHref}>
          {__translateUiValue((moreLabel))}<Icon name="arrow-right" size={16} />
        </Link>
      </div>
      <SectionState section={section} emptyLabel={emptyLabel} />
      {section.items.length > 0 && (
        <div className="recipe-grid">
          {section.items.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} />)}
        </div>
      )}
    </Reveal>
  );
}

function formatDate(value, style = 'short') {
  if (!value) return '';
  return new Intl.DateTimeFormat(getIntlLocale(), { dateStyle: style }).format(new Date(value));
}

export function HomePage() {
  const { locale } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const challenges = useSection(ActiveChallengeLoader);
  const latest = useSection(LatestRecipeLoader);
  const popular = useSection(PopularRecipeLoader);
  const featured = useSection(FeaturedRecipeLoader);
  const vegetarian = useSection(VegetarianRecipeLoader);
  const eatClean = useSection(EatCleanRecipeLoader);
  const cooksnaps = useSection(CooksnapRecipeLoader);
  const trending = useSection(TrendingLoader);
  const categories = useSection(CategoriesLoader);
  const banners = useSection(BannerLoader);
  const [searchTerm, setSearchTerm] = useState('');
  const parallax = usePointerParallax();

  const spotlight = featured.items[0] || latest.items[0] || null;
  const spotlightCover = optimizedImageUrl(spotlight?.coverImage?.secureUrl, { width: 900, height: 1000 });
  const secondary = featured.items[1] || latest.items[1] || null;
  const secondaryCover = optimizedImageUrl(secondary?.coverImage?.secureUrl, { width: 360, height: 280 });

  const homeDescription = 'Khám phá công thức món Việt, món chay, eat clean và chia sẻ món ngon của riêng bạn.';
  const websiteJsonLd = useMemo(
    () => buildWebsiteJsonLd({ origin: window.location.origin, locale, description: homeDescription }),
    [locale],
  );

  useDocumentMeta({
    title: 'Bếp Nhà — Cộng đồng công thức nấu ăn',
    description: homeDescription,
    keywords: 'công thức nấu ăn, món Việt, món chay, eat clean, nấu ăn tại nhà, Bếp Nhà',
    url: `${window.location.origin}/trang-chu`,
    image: spotlight?.coverImage?.secureUrl,
    imageAlt: spotlight ? `Ảnh món ${spotlight.title}` : undefined,
    jsonLd: websiteJsonLd,
  });

  // Sections above the target load after the first render and push it down,
  // so scroll again once every section has settled.
  const sectionsSettled = [challenges, latest, popular, featured, vegetarian, eatClean, cooksnaps, trending, categories, banners]
    .every((section) => section.status !== 'loading');
  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    // offsetTop ignores the reveal animation's transform, which would otherwise shift the landing spot.
    let top = 0;
    for (let node = target; node; node = node.offsetParent) top += node.offsetTop;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    window.scrollTo({ top: Math.max(top - margin, 0), behavior: 'instant' });
  }, [location.hash, sectionsSettled]);

  const teaserTitles = [...latest.items, ...popular.items].map((recipe) => recipe.title);

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(searchTerm.trim() ? `/cong-thuc?q=${encodeURIComponent(searchTerm.trim())}` : '/cong-thuc');
  };

  return (
    <div className="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="eyebrow"><Icon name="sparkles" size={15} />{__translateUiText("Cộng đồng công thức nấu ăn")}</p>
          <h1 id="home-title">
            <span className="hero-line"><span>{__translateUiText("Mỗi bữa cơm,")}</span></span>{' '}
            <span className="hero-line">
              <em>
                {__translateUiText("một câu chuyện.")}
                <svg className="hero-underline" viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M3 12 C 60 2, 110 2, 160 9 S 260 16, 297 5" />
                </svg>
              </em>
            </span>
          </h1>
          <p className="lead">{__translateUiText("\n            Khám phá công thức được cộng đồng nấu thử mỗi ngày, hoặc lưu lại món ngon của riêng bạn\n            để cả nhà cùng thưởng thức.\n          ")}</p>

          <form className="hero-search" role="search" onSubmit={submitSearch}>
            <Icon name="search" size={20} />
            <input
              type="search"
              name="q"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={__translateUiText("Bạn muốn nấu món gì hôm nay?")}
              aria-label={__translateUiText("Tìm công thức nấu ăn")}
            />
            <button className="primary-button" type="submit">{__translateUiText("Tìm món")}</button>
          </form>

          <Link className="hero-pantry-link" to="/tu-lanh">
            <Icon name="leaf" size={16} />{__translateUiText("Hoặc nấu từ những gì đang có trong tủ lạnh")}<Icon name="arrow-right" size={15} />
          </Link>

          <div className="trending-keywords" aria-label={__translateUiText("Từ khóa thịnh hành")}>
            <span className="trending-label">{__translateUiText("Đang được tìm:")}</span>
            {trending.status === 'loading' && <span className="trending-placeholder">{__translateUiText("đang cập nhật…")}</span>}
            {trending.status === 'success' && trending.items.length === 0 && <em>{__translateUiText("Chưa có dữ liệu")}</em>}
            {trending.items.slice(0, 5).map((keyword) => (
              <Link key={keyword.slug} className="keyword-chip" to={`/cong-thuc?q=${encodeURIComponent(keyword.keyword)}`}>
                {__translateUiValue((keyword.keyword))}
              </Link>
            ))}
          </div>

          <dl className="hero-stats">
            <CountUpStat label={localizeUnit(latest.meta?.total, 'Công thức')} value={latest.meta?.total ?? '—'} />
            <CountUpStat label={localizeUnit(challenges.meta?.total, 'Thử thách')} value={challenges.meta?.total ?? '—'} />
            <CountUpStat label={localizeUnit(vegetarian.meta?.total, 'Món chay')} value={vegetarian.meta?.total ?? '—'} />
          </dl>
        </div>

        <div className="hero-visual" {...parallax}>
          <span className="hero-visual-glow" aria-hidden="true" />
          <span className="hero-floaty hero-floaty-a" aria-hidden="true"><Icon name="leaf" size={18} /></span>
          <span className="hero-floaty hero-floaty-b" aria-hidden="true"><Icon name="flame" size={18} /></span>
          <span className="hero-floaty hero-floaty-c" aria-hidden="true"><Icon name="heart" size={16} /></span>
          <div className="hero-feature-wrap">
          <span className="hero-steam" aria-hidden="true"><i /><i /><i /></span>
          {spotlight ? (
            <Link className="hero-feature" to={`/cong-thuc/${spotlight.slug}`}>
              {spotlightCover ? (
                <img src={spotlightCover} alt={__translateUiValue((`Ảnh món ${spotlight.title}`))} width="900" height="1000" />
              ) : (
                <span className="hero-feature-placeholder" aria-hidden="true"><Icon name="chef" size={44} /></span>
              )}
              <span className="hero-feature-body">
                <span className="hero-feature-label">{__translateUiValue((spotlight.featured ? 'Nổi bật tuần này' : 'Mới lên sóng'))}</span>
                <strong>{__translateUiValue((spotlight.title))}</strong>
                <span>{__translateUiValue((spotlight.category?.name || 'Công thức cộng đồng'))}{__translateUiText(" · ")}{__translateUiValue((spotlight.totalTimeMinutes ? `${spotlight.totalTimeMinutes} phút` : 'Dễ làm'))}</span>
              </span>
            </Link>
          ) : (
            <div className="hero-feature hero-feature-empty">
              <span className="hero-feature-placeholder" aria-hidden="true"><Icon name="chef" size={44} /></span>
              <span className="hero-feature-body">
                <strong>{__translateUiText("Căn bếp đang chờ món đầu tiên")}</strong>
                <span>{__translateUiText("Chia sẻ công thức của bạn với cộng đồng.")}</span>
              </span>
            </div>
          )}
          <HeroStamp />
          </div>

          {secondary && (
            <Link className="hero-side-card" to={`/cong-thuc/${secondary.slug}`}>
              {secondaryCover
                ? <img src={secondaryCover} alt={__translateUiValue((`Ảnh món ${secondary.title}`))} width="360" height="280" loading="lazy" />
                : <span className="hero-side-placeholder" aria-hidden="true"><Icon name="utc" size={22} /></span>}
              <span>
                <small>{__translateUiText("Gợi ý cho bạn")}</small>
                <strong>{__translateUiValue((secondary.title))}</strong>
              </span>
            </Link>
          )}
        </div>
      </section>

      {categories.items.length > 0 && (
        <Reveal as="nav" className="category-strip" aria-label={__translateUiText("Danh mục công thức")}>
          {categories.items.slice(0, 8).map((category) => (
            <Link key={category.id} className="category-pill" to={`/cong-thuc?categoryId=${category.id}`}>
              {__translateUiValue((category.name))}
            </Link>
          ))}
          <Link className="category-pill category-pill-more" to="/cong-thuc">{__translateUiText("\n            Tất cả")}<Icon name="arrow-right" size={15} />
          </Link>
        </Reveal>
      )}

      <Reveal className="home-section home-how" aria-labelledby="home-how-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-how-title">{__translateUiText("Ba bước vào bếp")}</h2>
            <p>{__translateUiText("Từ ý tưởng đến bữa cơm trọn vị, Bếp Nhà đi cùng bạn ở mỗi bước.")}</p>
          </div>
        </div>
        <ol className="how-steps">
          {HOW_STEPS.map((step, index) => (
            <li className="how-step" key={step.title}>
              <span className="how-step-icon" aria-hidden="true"><Icon name={step.icon} size={22} /></span>
              <span className="how-step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <h3>{__translateUiValue((step.title))}</h3>
              <p>{__translateUiValue((step.body))}</p>
            </li>
          ))}
        </ol>
      </Reveal>

      <Reveal className="home-section home-tonight" id="hom-nay-nau-gi" aria-labelledby="home-tonight-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-tonight-title">{__translateUiText("Hôm nay nấu gì?")}</h2>
            <p>{__translateUiText("Phân vân mỗi chiều? Đặt vài điều kiện, Bếp Nhà chọn giúp bạn một món.")}</p>
          </div>
          <Link className="section-link" to="/tu-lanh">{__translateUiText("Nấu từ tủ lạnh")}<Icon name="arrow-right" size={16} /></Link>
        </div>
        <TonightPicker categories={categories.items} teaserTitles={teaserTitles} />
      </Reveal>

      {banners.items.length > 0 && (
        <Reveal className="home-section home-banners" aria-labelledby="home-banners-title">
          <div className="home-section-heading">
            <div>
              <h2 id="home-banners-title">{__translateUiText("Góc biên tập")}</h2>
              <p>{__translateUiText("Gợi ý nấu ăn và chủ đề do ban biên tập chọn.")}</p>
            </div>
          </div>
          <div className="banner-strip">
            {banners.items.map((banner) => <BannerCard key={banner.id} banner={banner} />)}
          </div>
        </Reveal>
      )}

      <Reveal className="home-section" aria-labelledby="home-challenges">
        <div className="home-section-heading">
          <div>
            <h2 id="home-challenges">{__translateUiText("Thử thách đang diễn ra")}</h2>
            <p>{__translateUiText("Nấu theo chủ đề, khoe thành quả và học từ những căn bếp khác.")}</p>
          </div>
          <Link className="section-link" to="/thu-thach">{__translateUiText("Tất cả thử thách")}<Icon name="arrow-right" size={16} /></Link>
        </div>
        <SectionState section={challenges} emptyLabel="Hiện chưa có thử thách nào đang diễn ra." />
        {challenges.items.length > 0 && (
          <div className="challenge-grid">
            {challenges.items.map((challenge) => (
              <article className="challenge-card" key={challenge.id}>
                <Link className="challenge-media" to={`/thu-thach/${challenge.id}`} tabIndex={-1} aria-hidden="true">
                  {challenge.bannerUrl
                    ? <img src={optimizedImageUrl(challenge.bannerUrl, { width: 1200, height: 600 })} alt={__translateUiValue((`Banner thử thách ${challenge.title}`))} loading="lazy" width="1200" height="600" />
                    : <span className="challenge-placeholder"><Icon name="trophy" size={34} /></span>}
                  <span className="status-badge status-active">{__translateUiText("Đang diễn ra")}</span>
                </Link>
                <div className="challenge-card-body">
                  <h3><Link to={`/thu-thach/${challenge.id}`}>{__translateUiValue((challenge.title))}</Link></h3>
                  <p>{__translateUiValue((challenge.description || 'Gửi công thức public của bạn để tham gia.'))}</p>
                  <div className="challenge-meta">
                    <span><Icon name="calendar" size={15} />{__translateUiValue((formatDate(challenge.endsAt)))}</span>
                    <span><Icon name="users" size={15} />{__translateUiValue((`${challenge.entryCount} bài dự thi`))}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Reveal>

      <RecipeSection
        id="home-featured"
        title={__translateUiText("Nội dung biên tập nổi bật")}
        subtitle="Những công thức được ban biên tập chọn lọc."
        section={featured}
        emptyLabel="Chưa có công thức nổi bật."
        moreHref="/cong-thuc"
      />

      <RecipeSection
        id="home-latest"
        title={__translateUiText("Công thức mới nhất")}
        subtitle="Vừa ra lò từ các căn bếp trong cộng đồng."
        section={latest}
        emptyLabel="Chưa có công thức nào. Hãy là người đầu tiên chia sẻ."
        moreHref="/cong-thuc?sort=newest"
      />

      <RecipeSection
        id="home-vegetarian"
        title={__translateUiText("Món chay dễ nấu")}
        subtitle="Bữa cơm thanh đạm mà vẫn tròn vị."
        section={vegetarian}
        emptyLabel="Chưa có công thức món chay."
        moreHref="/cong-thuc?diet=mon-chay"
      />

      <RecipeSection
        id="home-eat-clean"
        title={__translateUiText("Eat clean lành mạnh")}
        subtitle="Nguyên liệu tươi, cách nấu nhẹ nhàng."
        section={eatClean}
        emptyLabel="Chưa có công thức eat clean."
        moreHref="/cong-thuc?diet=eat-clean"
      />

      <RecipeSection
        id="home-cooksnaps"
        title={__translateUiText("Được nấu nhiều nhất")}
        subtitle="Công thức có nhiều ảnh thực hành từ cộng đồng."
        section={cooksnaps}
        emptyLabel="Chưa có ảnh đã nấu nào."
        moreHref="/cong-thuc?hasCooksnap=true&sort=cooksnaps"
      />

      <RecipeSection
        id="home-popular"
        title={__translateUiText("Được lưu nhiều")}
        section={popular}
        emptyLabel="Chưa có công thức nổi bật."
        moreHref="/cong-thuc?sort=popular"
      />

      <Reveal className="home-cta" aria-labelledby="home-cta-title">
        <div>
          <p className="eyebrow">{__translateUiText("Dành cho bạn")}</p>
          <h2 id="home-cta-title">{__translateUiText("Có một món ngon đang chờ được kể?")}</h2>
          <p>{__translateUiText("Đăng công thức, nhận góp ý từ cộng đồng và lưu lại những lần nấu thành công.")}</p>
        </div>
        <div className="home-cta-actions">
          <Link className="primary-button button-link" to="/cong-thuc-moi">{__translateUiText("Viết công thức")}</Link>
          <Link className="secondary-button button-link" to="/thu-thach">{__translateUiText("Xem thử thách")}</Link>
        </div>
      </Reveal>
    </div>
  );
}
