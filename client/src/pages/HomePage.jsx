import { getIntlLocale, localizeText as __translateUiText, localizeValue as __translateUiValue } from '../lib/locale.js';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RecipeCard } from '../features/recipes/RecipeCard.jsx';
import { SkeletonGrid } from '../features/recipes/RecipeStates.jsx';
import { challengeApi, discoveryApi, recipeApi, taxonomyApi, bannerApi } from '../services/apiClient.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { optimizedImageUrl } from '../utils/image.js';
import { Icon } from '../components/Icon.jsx';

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
        {banner.linkUrl && <span className="banner-more">Xem ngay<Icon name="arrow-right" size={15} /></span>}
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
    <section className="home-section" aria-labelledby={id}>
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
    </section>
  );
}

function formatDate(value, style = 'short') {
  if (!value) return '';
  return new Intl.DateTimeFormat(getIntlLocale(), { dateStyle: style }).format(new Date(value));
}

export function HomePage() {
  const navigate = useNavigate();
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

  useDocumentMeta({
    title: 'Bếp Nhà — Cộng đồng công thức nấu ăn',
    description: 'Khám phá công thức món Việt, món chay, eat clean và chia sẻ món ngon của riêng bạn.',
    url: window.location.origin,
  });

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(searchTerm.trim() ? `/cong-thuc?q=${encodeURIComponent(searchTerm.trim())}` : '/cong-thuc');
  };

  const spotlight = featured.items[0] || latest.items[0] || null;
  const spotlightCover = optimizedImageUrl(spotlight?.coverImage?.secureUrl, { width: 900, height: 1000 });
  const secondary = featured.items[1] || latest.items[1] || null;
  const secondaryCover = optimizedImageUrl(secondary?.coverImage?.secureUrl, { width: 360, height: 280 });

  return (
    <div className="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="eyebrow"><Icon name="sparkles" size={15} />{__translateUiText("Cộng đồng công thức nấu ăn")}</p>
          <h1 id="home-title">{__translateUiText("Mỗi bữa cơm,")}<br /><em>{__translateUiText("một câu chuyện.")}</em></h1>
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
            <div><dt>{__translateUiText("Công thức")}</dt><dd>{__translateUiValue((latest.meta?.total ?? '—'))}</dd></div>
            <div><dt>{__translateUiText("Thử thách")}</dt><dd>{__translateUiValue((challenges.meta?.total ?? '—'))}</dd></div>
            <div><dt>{__translateUiText("Món chay")}</dt><dd>{__translateUiValue((vegetarian.meta?.total ?? '—'))}</dd></div>
          </dl>
        </div>

        <div className="hero-visual">
          <span className="hero-visual-glow" aria-hidden="true" />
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
        <nav className="category-strip" aria-label={__translateUiText("Danh mục công thức")}>
          {categories.items.slice(0, 8).map((category) => (
            <Link key={category.id} className="category-pill" to={`/cong-thuc?categoryId=${category.id}`}>
              {__translateUiValue((category.name))}
            </Link>
          ))}
          <Link className="category-pill category-pill-more" to="/cong-thuc">{__translateUiText("\n            Tất cả")}<Icon name="arrow-right" size={15} />
          </Link>
        </nav>
      )}

      {banners.items.length > 0 && (
        <section className="home-section home-banners" aria-labelledby="home-banners-title">
          <div className="home-section-heading">
            <div>
              <h2 id="home-banners-title">{__translateUiText("Góc biên tập")}</h2>
              <p>{__translateUiText("Gợi ý nấu ăn và chủ đề do ban biên tập chọn.")}</p>
            </div>
          </div>
          <div className="banner-strip">
            {banners.items.map((banner) => <BannerCard key={banner.id} banner={banner} />)}
          </div>
        </section>
      )}

      <section className="home-section" aria-labelledby="home-challenges">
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
                    <span><Icon name="users" size={15} />{__translateUiValue((challenge.entryCount))}{__translateUiText(" bài dự thi")}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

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

      <section className="home-cta" aria-labelledby="home-cta-title">
        <div>
          <p className="eyebrow">{__translateUiText("Dành cho bạn")}</p>
          <h2 id="home-cta-title">{__translateUiText("Có một món ngon đang chờ được kể?")}</h2>
          <p>{__translateUiText("Đăng công thức, nhận góp ý từ cộng đồng và lưu lại những lần nấu thành công.")}</p>
        </div>
        <div className="home-cta-actions">
          <Link className="primary-button button-link" to="/cong-thuc-moi">{__translateUiText("Viết công thức")}</Link>
          <Link className="secondary-button button-link" to="/thu-thach">{__translateUiText("Xem thử thách")}</Link>
        </div>
      </section>
    </div>
  );
}
