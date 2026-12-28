import { getIntlLocale, localizeText as __translateUiText, localizeUnit, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { RecipeRating } from '../features/recipes/RecipeRating.jsx';
import { formatStars } from '../utils/rating.js';
import { communityApi, recipeApi, uploadImageToCloudinary } from '../services/apiClient.js';
import { ErrorState, LoadingState, NotFoundState } from '../features/recipes/RecipeStates.jsx';
import { RecipeCard } from '../features/recipes/RecipeCard.jsx';
import { StartCookingBanner } from '../features/recipes/cooking/StartCookingBanner.jsx';
import { scaleQuantity } from '../utils/quantity.js';
import { optimizedImageUrl } from '../utils/image.js';
import { buildRecipeJsonLd } from '../utils/seo.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { Icon } from '../components/Icon.jsx';

const REPORT_REASONS = [
  { value: 'SPAM', label: 'Spam' },
  { value: 'COPIED_CONTENT', label: 'Sao chép nội dung' },
  { value: 'IRRELEVANT_IMAGE', label: 'Hình ảnh không liên quan' },
  { value: 'DANGEROUS_OR_MISLEADING', label: 'Nguy hiểm hoặc gây hiểu lầm' },
  { value: 'HARASSMENT', label: 'Quấy rối hoặc công kích' },
  { value: 'COPYRIGHT', label: 'Vi phạm bản quyền' },
  { value: 'OFF_TOPIC', label: 'Không liên quan đến nấu ăn' },
  { value: 'OTHER', label: 'Lý do khác' },
];

const STATUS_LABELS = {
  DRAFT: 'Bản nháp',
  PENDING_REVIEW: 'Đang chờ duyệt',
  PUBLISHED: 'Đã xuất bản',
  REJECTED: 'Bị từ chối',
  ARCHIVED: 'Đã lưu trữ',
};

const DIFFICULTY_LABELS = { EASY: 'Dễ', MEDIUM: 'Vừa', HARD: 'Khó' };

function displayName(person) {
  return person?.profile?.displayName || person?.username || 'Thành viên';
}

function initialOf(person) {
  return displayName(person).trim().slice(0, 1).toUpperCase();
}

function formatDate(value, style = 'long') {
  if (!value) return '';
  return new Intl.DateTimeFormat(getIntlLocale(), { dateStyle: style }).format(new Date(value));
}

function relativeTime(value) {
  if (!value) return '';
  const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  const units = [
    ['năm', 31_536_000],
    ['tháng', 2_592_000],
    ['tuần', 604_800],
    ['ngày', 86_400],
    ['giờ', 3_600],
    ['phút', 60],
  ];
  for (const [label, size] of units) {
    if (seconds >= size) return `${Math.floor(seconds / size)} ${label} trước`;
  }
  return 'vừa xong';
}

function Avatar({ person, size = 40 }) {
  const url = person?.profile?.avatarUrl;
  return url ? (
    <img className="comment-avatar" src={url} alt="" width={size} height={size} loading="lazy" />
  ) : (
    <span className="comment-avatar comment-avatar-initial" aria-hidden="true">{__translateUiValue((initialOf(person)))}</span>
  );
}

export function RecipeDetailPage() {
  const { slug } = useParams();
  const { user, accessToken, isLoading } = useAuth();
  if (isLoading) return <LoadingState label="Đang tải công thức..." />;

  // Reset recipe data and account-specific form state when the viewer changes.
  const detailKey = JSON.stringify([slug, user?.id, user?.role, Boolean(accessToken)]);
  return <RecipeDetail key={detailKey} slug={slug} user={user} accessToken={accessToken} />;
}

function RecipeDetail({ slug, user, accessToken }) {
  const { locale } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState({ status: 'loading', recipe: null, error: null });
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState(false);
  const [ratingSummary, setRatingSummary] = useState(null);
  const [bookmarking, setBookmarking] = useState(false);
  const [collections, setCollections] = useState([]);
  const [collectionId, setCollectionId] = useState('');
  const [reportReason, setReportReason] = useState('OTHER');
  const [reportDescription, setReportDescription] = useState('');
  const [reportMessage, setReportMessage] = useState(null);
  const [cooksnaps, setCooksnaps] = useState([]);
  const [cooksnapError, setCooksnapError] = useState(null);
  const [cooksnapStatus, setCooksnapStatus] = useState('idle');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [comments, setComments] = useState([]);
  const [commentContent, setCommentContent] = useState('');
  const [commentError, setCommentError] = useState(null);
  const [commentStatus, setCommentStatus] = useState('idle');
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyStatus, setReplyStatus] = useState('idle');
  const [servings, setServings] = useState(1);
  const [shareMessage, setShareMessage] = useState(null);
  const [related, setRelated] = useState([]);
  const [editingCooksnapId, setEditingCooksnapId] = useState(null);
  const [editCaption, setEditCaption] = useState('');

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', recipe: null, error: null });
    recipeApi.getBySlug(slug, accessToken).then((result) => {
      if (active) setState({ status: 'success', recipe: result.recipe, error: null });
    }).catch((error) => {
      if (active) setState({ status: error.code === 'RECIPE_NOT_FOUND' ? 'not-found' : 'error', recipe: null, error });
    });
    return () => { active = false; };
  }, [accessToken, slug, retry]);

  useEffect(() => {
    if (!imageFile) { setImagePreview(''); return undefined; }
    const preview = URL.createObjectURL(imageFile);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [imageFile]);

  const recipeId = state.recipe?.id;
  const categoryId = state.recipe?.categoryId;
  const servingFactor = useMemo(() => {
    const base = state.recipe?.servings;
    return base > 0 ? servings / base : 1;
  }, [servings, state.recipe?.servings]);

  useEffect(() => {
    if (state.recipe?.servings) setServings(state.recipe.servings);
  }, [state.recipe?.id, state.recipe?.servings]);

  useEffect(() => {
    if (!recipeId) return undefined;
    const storageKey = `recipe-viewed:${recipeId}`;
    let alreadyViewed = false;
    try {
      alreadyViewed = window.sessionStorage.getItem(storageKey) === '1';
      if (!alreadyViewed) window.sessionStorage.setItem(storageKey, '1');
    } catch {
      alreadyViewed = false;
    }
    if (alreadyViewed) return undefined;
    let active = true;
    recipeApi.recordView(recipeId, accessToken).then((result) => {
      if (!active || !result?.recorded) return;
      setState((current) => (current.recipe?.id === recipeId ? { ...current, recipe: { ...current.recipe, viewCount: result.viewCount } } : current));
    }).catch(() => {});
    return () => { active = false; };
  }, [accessToken, recipeId]);

  useEffect(() => {
    if (!recipeId) return;
    communityApi.cooksnaps(recipeId, accessToken).then(setCooksnaps).catch(setCooksnapError);
    communityApi.comments(recipeId, accessToken).then(setComments).catch(setCommentError);
    if (accessToken) {
      communityApi.collections(accessToken).then(setCollections).catch(() => {});
      communityApi.bookmarks(accessToken).then((bookmarks) => {
        const current = bookmarks.find((bookmark) => bookmark.recipeId === recipeId);
        if (current) { setSaved(true); setCollectionId(current.collection?.id || ''); }
      }).catch(() => {});
    }
  }, [accessToken, recipeId]);

  useEffect(() => {
    if (!location.hash.startsWith('#binh-luan-') || comments.length === 0) return;
    const element = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [comments, location.hash]);

  useEffect(() => {
    if (!location.state?.focusCooksnap || state.status !== 'success') return undefined;
    const target = document.getElementById('chia-se-anh');
    if (!target) return undefined;
    const timer = window.setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      target.focus({ preventScroll: true });
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [location.pathname, location.search, location.state?.focusCooksnap, navigate, state.status]);

  useEffect(() => {
    if (!categoryId || !recipeId) { setRelated([]); return; }
    recipeApi.list({ categoryId, limit: 4 })
      .then((result) => setRelated(result.data.filter((item) => item.id !== recipeId).slice(0, 3)))
      .catch(() => setRelated([]));
  }, [categoryId, recipeId]);

  const recipeForSeo = state.recipe;
  const isIndexableRecipe = Boolean(
    state.status === 'success'
    && recipeForSeo
    && recipeForSeo.status === 'PUBLISHED'
    && recipeForSeo.visibility === 'PUBLIC'
    && !recipeForSeo.hiddenAt
    && !recipeForSeo.deletedAt,
  );
  const seoRating = recipeForSeo && ratingSummary?.recipeId === recipeForSeo.id
    ? ratingSummary
    : undefined;

  const jsonLd = useMemo(() => {
    if (!isIndexableRecipe || !recipeForSeo) return null;
    return buildRecipeJsonLd({
      recipe: recipeForSeo,
      origin: window.location.origin,
      authorName: displayName(recipeForSeo.author),
      locale,
      ratingSummary: seoRating,
    });
  }, [isIndexableRecipe, locale, recipeForSeo, seoRating]);

  useDocumentMeta({
    title: recipeForSeo ? `${recipeForSeo.title} | Bếp Nhà` : 'Công thức | Bếp Nhà',
    description: recipeForSeo?.description || 'Công thức nấu ăn từ cộng đồng Bếp Nhà.',
    url: recipeForSeo
      ? `${window.location.origin}/cong-thuc/${encodeURIComponent(recipeForSeo.slug)}`
      : `${window.location.origin}${location.pathname}`,
    image: recipeForSeo?.coverImage?.secureUrl,
    imageAlt: recipeForSeo ? `Ảnh món ${recipeForSeo.title}` : undefined,
    type: 'article',
    jsonLd,
    noindex: !isIndexableRecipe,
  });

  if (state.status === 'loading') return <LoadingState label="Đang tải công thức..." />;
  if (state.status === 'not-found') return <NotFoundState />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={() => setRetry((value) => value + 1)} />;

  const { recipe } = state;
  const isAuthor = user?.id === recipe.authorId;
  const canEdit = isAuthor || ['EDITOR', 'ADMIN'].includes(user?.role);
  // Saving, cooksnaps, comments and reports only apply to published public recipes (BUSINESS_REQUIREMENTS §13–§15).
  // The rating widget reports fresh numbers after a vote; ignore any left over from a previous recipe.
  const liveRating = ratingSummary?.recipeId === recipe.id
    ? ratingSummary
    : { average: recipe.ratingAverage ?? 0, count: recipe.ratingCount ?? 0 };
  const isCommunityOpen = recipe.status === 'PUBLISHED' && recipe.visibility === 'PUBLIC' && !recipe.hiddenAt && !recipe.deletedAt;
  const replyCount = comments.reduce((total, comment) => total + (comment.replies?.length || 0), 0);

  const shareRecipe = async () => {
    const url = window.location.href;
    const shareData = { title: recipe.title, text: recipe.description || __translateUiText('Công thức từ Bếp Nhà'), url };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(url);
        setShareMessage('Đã sao chép đường dẫn công thức.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') setShareMessage('Không thể chia sẻ tự động. Hãy sao chép đường dẫn trên trình duyệt.');
    }
  };

  const toggleBookmark = async () => {
    if (!accessToken) { navigate('/dang-nhap', { state: { from: location.pathname } }); return; }
    setBookmarking(true);
    try {
      if (saved) await communityApi.removeBookmark(recipe.id, accessToken);
      else await communityApi.addBookmark(recipe.id, collectionId || undefined, accessToken);
      setSaved(!saved);
    } catch (error) {
      setReportMessage(error.message);
    } finally { setBookmarking(false); }
  };

  const changeCollection = async (value) => {
    setCollectionId(value);
    if (saved && accessToken) { setBookmarking(true); try { await communityApi.addBookmark(recipe.id, value || undefined, accessToken); } finally { setBookmarking(false); } }
  };

  const report = async () => {
    if (!accessToken) { navigate('/dang-nhap', { state: { from: location.pathname } }); return; }
    try {
      await communityApi.reportRecipe(recipe.id, { reason: reportReason, description: reportDescription || undefined }, accessToken);
      setReportMessage('Đã gửi báo cáo để moderator kiểm tra.');
      setReportDescription('');
    } catch (error) { setReportMessage(error.message); }
  };

  const submitCooksnap = async (event) => {
    event.preventDefault();
    if (!accessToken) { navigate('/dang-nhap', { state: { from: location.pathname } }); return; }
    setCooksnapStatus('submitting'); setCooksnapError(null);
    try {
      const uploaded = imageFile ? await uploadImageToCloudinary(imageFile, accessToken, 'cooksnap') : null;
      const result = await communityApi.createCooksnap(recipe.id, { ...(uploaded?.mediaAssetId ? { mediaAssetId: uploaded.mediaAssetId } : { imageUrl }), caption }, accessToken);
      setCooksnaps((current) => [result.cooksnap, ...current]);
      setImageFile(null); setImageUrl(''); setCaption(''); setCooksnapStatus('success');
    } catch (error) { setCooksnapError(error); setCooksnapStatus('error'); }
  };

  const saveCooksnap = async (cooksnap) => {
    try {
      const result = await communityApi.updateCooksnap(cooksnap.id, { caption: editCaption }, accessToken);
      setCooksnaps((current) => current.map((item) => (item.id === cooksnap.id ? result.cooksnap : item)));
      setEditingCooksnapId(null);
      setEditCaption('');
    } catch (error) { setCooksnapError(error); }
  };

  const removeCooksnap = async (cooksnap) => {
    if (!window.confirm(__translateUiText('Xóa ảnh đã nấu này?'))) return;
    try {
      await communityApi.deleteCooksnap(cooksnap.id, accessToken);
      setCooksnaps((current) => current.filter((item) => item.id !== cooksnap.id));
    } catch (error) { setCooksnapError(error); }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    if (!accessToken) { navigate('/dang-nhap', { state: { from: location.pathname } }); return; }
    setCommentStatus('submitting'); setCommentError(null);
    try {
      const result = await communityApi.createComment(recipe.id, commentContent, accessToken);
      setComments((current) => [...current, { ...result.comment, replies: [] }]);
      setCommentContent('');
      setCommentStatus('success');
    } catch (error) { setCommentError(error); setCommentStatus('error'); }
  };

  const submitReply = async (event, parentId) => {
    event.preventDefault();
    if (!accessToken) { navigate('/dang-nhap', { state: { from: location.pathname } }); return; }
    setReplyStatus('submitting'); setCommentError(null);
    try {
      const result = await communityApi.createComment(recipe.id, replyContent, accessToken, parentId);
      setComments((current) => current.map((comment) => (
        comment.id === parentId ? { ...comment, replies: [...(comment.replies || []), result.comment] } : comment
      )));
      setReplyContent('');
      setReplyTarget(null);
      setReplyStatus('success');
    } catch (error) { setCommentError(error); setReplyStatus('error'); }
  };

  const removeComment = async (comment) => {
    if (!window.confirm(__translateUiText('Xóa bình luận này? Các phản hồi đi kèm cũng sẽ bị xóa.'))) return;
    try {
      await communityApi.deleteComment(comment.id, accessToken);
      if (comment.parentId) {
        setComments((current) => current.map((item) => (
          item.id === comment.parentId
            ? { ...item, replies: (item.replies || []).filter((reply) => reply.id !== comment.id) }
            : item
        )));
      } else {
        setComments((current) => current.filter((item) => item.id !== comment.id));
      }
    } catch (error) { setCommentError(error); }
  };

  const reportCommunityItem = async (targetType, id) => {
    if (!accessToken) { navigate('/dang-nhap', { state: { from: location.pathname } }); return; }
    try {
      await communityApi.reportTarget(targetType, id, { reason: 'OTHER' }, accessToken);
      setReportMessage('Đã gửi báo cáo để moderator kiểm tra.');
    } catch (error) { setReportMessage(error.message); }
  };

  const startReply = (comment) => {
    setReplyTarget(replyTarget?.id === comment.id ? null : comment);
    setReplyContent('');
    setReplyStatus('idle');
  };

  const renderComment = (comment, isReply = false) => (
    <li
      key={comment.id}
      id={`binh-luan-${comment.id}`}
      className={isReply ? 'comment-item comment-reply' : 'comment-item'}
    >
      <Avatar person={comment.author} size={isReply ? 34 : 40} />
      <div className="comment-main">
        <div className="comment-bubble">
          <div className="comment-heading">
            <strong>{__translateUiValue((displayName(comment.author)))}</strong>
            <time dateTime={comment.createdAt} title={__translateUiValue((formatDate(comment.createdAt, 'short')))}>{__translateUiValue((relativeTime(comment.createdAt)))}</time>
          </div>
          <p>{__translateUiValue((comment.content))}</p>
        </div>
        {accessToken && (
          <div className="comment-actions">
            {!isReply && (
              <button className="text-button" type="button" onClick={() => startReply(comment)}>
                <Icon name="reply" size={15} />{__translateUiText("Trả lời\n              ")}</button>
            )}
            {comment.authorId === user?.id && (
              <button className="text-button" type="button" onClick={() => removeComment(comment)}>{__translateUiText("Xóa")}</button>
            )}
            <button className="text-button" type="button" onClick={() => reportCommunityItem('COMMENT', comment.id)}>{__translateUiText("Báo cáo")}</button>
          </div>
        )}

        {!isReply && replyTarget?.id === comment.id && (
          <form className="reply-form" onSubmit={(event) => submitReply(event, comment.id)}>
            <label>
              <span className="sr-only">{__translateUiText("Trả lời ")}{__translateUiValue((displayName(comment.author)))}</span>
              <textarea
                required
                maxLength="2000"
                rows="2"
                value={replyContent}
                onChange={(event) => setReplyContent(event.target.value)}
                placeholder={__translateUiValue((`Trả lời ${displayName(comment.author)}…`))}
                autoFocus
              />
            </label>
            <div className="reply-form-actions">
              <button className="text-button" type="button" onClick={() => setReplyTarget(null)}>{__translateUiText("Hủy")}</button>
              <button className="primary-button" type="submit" disabled={replyStatus === 'submitting'}>
                {__translateUiValue((replyStatus === 'submitting' ? 'Đang gửi...' : 'Gửi phản hồi'))}
              </button>
            </div>
          </form>
        )}

        {!isReply && comment.replies?.length > 0 && (
          <ul className="comment-list comment-children">
            {__translateUiValue((comment.replies.map((reply) => renderComment(reply, true))))}
          </ul>
        )}
      </div>
    </li>
  );

  return (
    <article className="recipe-detail">
      <nav className="breadcrumb" aria-label={__translateUiText("Đường dẫn")}>
        <Link to="/trang-chu">{__translateUiText("Trang chủ")}</Link>
        <Icon name="chevron-right" size={13} />
        <Link to="/cong-thuc">{__translateUiText("Công thức")}</Link>
        {recipe.category && <><Icon name="chevron-right" size={13} /><Link to={`/cong-thuc?categoryId=${recipe.category.id}`}>{__translateUiValue((recipe.category.name))}</Link></>}
        <Icon name="chevron-right" size={13} />
        <span aria-current="page">{__translateUiValue((recipe.title))}</span>
      </nav>

      {isAuthor && recipe.status !== 'PUBLISHED' && (
        <div className="author-status" role="status">
          <strong>{__translateUiValue((STATUS_LABELS[recipe.status] || recipe.status))}</strong>
          {recipe.status === 'PENDING_REVIEW' && <span>{__translateUiText(" Công thức đang chờ biên tập viên duyệt.")}</span>}
          {recipe.reviewNote && <span>{__translateUiText(" Ghi chú từ biên tập: ")}{__translateUiValue((recipe.reviewNote))}</span>}
        </div>
      )}
      {recipe.hiddenAt && <p className="form-error">{__translateUiText("Công thức đang bị ẩn và chỉ bạn có thể xem.")}</p>}

      <header className="detail-header">
        <div className="detail-heading">
          <p className="eyebrow">{__translateUiValue((recipe.category?.name || 'Công thức cộng đồng'))}</p>
          <h1>{__translateUiValue((recipe.title))}</h1>
          {recipe.description && <p className="lead">{__translateUiValue((recipe.description))}</p>}

          <div className="detail-author">
            <Avatar person={recipe.author} size={44} />
            <div>
              <Link className="detail-author-name" to={`/nguoi-dung/${recipe.author?.username}`}>{__translateUiValue((displayName(recipe.author)))}</Link>
              <span>
                {__translateUiValue((recipe.publishedAt ? `Đăng ${formatDate(recipe.publishedAt)}` : 'Chưa xuất bản'))}
                {' · '}{__translateUiValue((`${recipe.viewCount ?? 0} lượt xem`))}
              </span>
            </div>
          </div>

          {recipe.tags?.length > 0 && (
            <ul className="tag-list" aria-label={__translateUiText("Thẻ công thức")}>
              {recipe.tags.map(({ tag }) => <li key={tag.id}><Link className="keyword-chip" to={`/cong-thuc?tags=${tag.slug}`}>{__translateUiValue((tag.name))}</Link></li>)}
            </ul>
          )}
        </div>

        <div className="detail-actions">
          {canEdit && (
            <Link className="secondary-button button-link" to={`/cong-thuc/${recipe.slug}/chinh-sua`}>
              <Icon name="pen" size={16} />{__translateUiText("Chỉnh sửa\n            ")}</Link>
          )}
          {isCommunityOpen && (
            <button className={saved ? 'primary-button is-saved' : 'primary-button'} type="button" disabled={bookmarking} onClick={toggleBookmark}>
              <Icon name="bookmark" size={16} />{__translateUiValue((saved ? 'Đã lưu' : 'Lưu công thức'))}
            </button>
          )}
          <button className="secondary-button" type="button" onClick={shareRecipe}>
            <Icon name="external" size={16} />{__translateUiText("Chia sẻ\n          ")}</button>
          <button className="secondary-button" type="button" onClick={() => window.print()}>
            <Icon name="book" size={16} />{__translateUiText("In")}
          </button>
          {isCommunityOpen && accessToken && collections.length > 0 && (
            <select className="collection-select" value={collectionId} onChange={(event) => changeCollection(event.target.value)} aria-label={__translateUiText("Bộ sưu tập lưu công thức")}>
              <option value="">{__translateUiText("Không phân loại")}</option>
              {collections.map((collection) => <option key={collection.id} value={collection.id}>{__translateUiValue((collection.name))}</option>)}
            </select>
          )}
        </div>
      </header>

      {reportMessage && <p className="form-success" role="status">{__translateUiValue((reportMessage))}</p>}
      {shareMessage && <p className="form-success" role="status">{__translateUiValue((shareMessage))}</p>}

      <div className="detail-hero">
        {recipe.coverImage?.secureUrl ? (
          <img className="recipe-cover" src={optimizedImageUrl(recipe.coverImage.secureUrl, { width: 1200, height: 700 })} alt={__translateUiValue((`Ảnh món ${recipe.title}`))} width="1200" height="700" />
        ) : (
          <div className="recipe-cover recipe-cover-placeholder" role="img" aria-label={__translateUiValue((`Công thức ${recipe.title} chưa có ảnh`))}>
            <Icon name="chef" size={46} />
            <span>{__translateUiValue((recipe.category?.name || 'Bếp Nhà'))}</span>
          </div>
        )}
      </div>

      <div className="detail-stats">
        <div><Icon name="clock" size={19} /><span><strong>{__translateUiValue((recipe.prepTimeMinutes ?? '—'))}</strong><small>{__translateUiText("phút chuẩn bị")}</small></span></div>
        <div><Icon name="flame" size={19} /><span><strong>{__translateUiValue((recipe.cookTimeMinutes ?? '—'))}</strong><small>{__translateUiText("phút nấu")}</small></span></div>
        <div><Icon name="clock" size={19} /><span><strong>{__translateUiValue((recipe.totalTimeMinutes ?? '—'))}</strong><small>{__translateUiText("phút tổng")}</small></span></div>
        <div><Icon name="users" size={19} /><span><strong>{__translateUiValue((recipe.servings ?? '—'))}</strong><small>{localizeUnit(recipe.servings, 'khẩu phần')}</small></span></div>
        <div><Icon name="chef" size={19} /><span><strong>{__translateUiValue((DIFFICULTY_LABELS[recipe.difficulty] || 'Dễ'))}</strong><small>{__translateUiText("độ khó")}</small></span></div>
        <div><Icon name="heart" size={19} /><span><strong>{__translateUiValue((recipe.saveCount ?? 0))}</strong><small>{localizeUnit(recipe.saveCount ?? 0, 'lượt lưu')}</small></span></div>
        <div>
          <Icon name="star" size={19} />
          <span>
            <strong>{liveRating.count ? formatStars(liveRating.average) : '—'}</strong>
            <small>{__translateUiValue((`${liveRating.count} đánh giá`))}</small>
          </span>
        </div>
      </div>

      <StartCookingBanner recipe={recipe} servings={servings} />

      {recipe.images?.length > 0 && (
        <section className="recipe-gallery" aria-label={__translateUiText("Ảnh bổ sung của công thức")}>
          <h2>{__translateUiText("Ảnh bổ sung")}</h2>
          <ul className="recipe-gallery-grid">
            {recipe.images.map((image, index) => image.mediaAsset?.secureUrl && (
              <li key={image.id}>
                <a href={image.mediaAsset.secureUrl} target="_blank" rel="noreferrer">
                  <img
                    src={optimizedImageUrl(image.mediaAsset.secureUrl, { width: 480, height: 360 })}
                    alt={__translateUiValue((`Ảnh bổ sung ${index + 1} của ${recipe.title}`))}
                    loading="lazy"
                    width="480"
                    height="360"
                  />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="detail-columns">
        <aside className="ingredients-panel">
          <div className="ingredient-heading">
            <h2>{__translateUiText("Nguyên liệu")}</h2>
            <div className="serving-control">
              <button className="icon-button" type="button" aria-label={__translateUiText("Giảm khẩu phần")} onClick={() => setServings((current) => Math.max(1, current - 1))}>{__translateUiText("−")}</button>
              <span>{__translateUiValue((`${servings} phần`))}</span>
              <button className="icon-button" type="button" aria-label={__translateUiText("Tăng khẩu phần")} onClick={() => setServings((current) => current + 1)}>+</button>
              {recipe.servings && servings !== recipe.servings && <button className="text-button" type="button" onClick={() => setServings(recipe.servings)}>{__translateUiText("Đặt lại")}</button>}
            </div>
          </div>
          <ul className="ingredient-list">
            {recipe.ingredients.map((ingredient) => (
              <li key={ingredient.id}>
                <span>{__translateUiValue((ingredient.displayName))}{__translateUiValue((ingredient.isOptional ? ' (tùy chọn)' : ''))}</span>
                <span>{__translateUiValue(([scaleQuantity(ingredient.quantity, servingFactor), ingredient.unit].filter(Boolean).join(' ') || 'Vừa đủ'))}</span>
              </li>
            ))}
          </ul>
          <p className="ingredient-note"><Icon name="leaf" size={15} />{__translateUiText("Khẩu phần được quy đổi tự động theo số người ăn.")}</p>
        </aside>

        <section className="steps-panel">
          <div className="steps-heading">
            <h2>{__translateUiText("Cách làm")}</h2>
            {recipe.steps?.length > 0 && (
              <Link className="cook-inline-start" to={`/cong-thuc/${recipe.slug}/nau`} state={{ servings }}>
                <Icon name="play" size={15} />
                {__translateUiText("Bắt đầu nấu")}
              </Link>
            )}
          </div>
          <ol className="steps-list">
            {recipe.steps.map((step) => (
              <li key={step.id}>
                <span className="step-number">{__translateUiValue((step.stepNumber))}</span>
                <div>
                  <p>{__translateUiValue((step.instruction))}</p>
                  {step.durationMinutes != null && <small><Icon name="clock" size={14} />{__translateUiValue((`${step.durationMinutes} phút`))}</small>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {(recipe.tips || recipe.substitutions || recipe.storageInstructions) && (
        <section className="recipe-notes">
          <div className="section-heading">
            <div>
              <h2>{__translateUiText("Mẹo và ghi chú")}</h2>
              <p>{__translateUiText("Những điều giúp món ăn ngon hơn.")}</p>
            </div>
          </div>
          <div className="notes-grid">
            {recipe.tips && <article><span aria-hidden="true"><Icon name="sparkles" size={20} /></span><h3>{__translateUiText("Mẹo nấu ăn")}</h3><p>{__translateUiValue((recipe.tips))}</p></article>}
            {recipe.substitutions && <article><span aria-hidden="true"><Icon name="leaf" size={20} /></span><h3>{__translateUiText("Gợi ý thay thế")}</h3><p>{__translateUiValue((recipe.substitutions))}</p></article>}
            {recipe.storageInstructions && <article><span aria-hidden="true"><Icon name="book" size={20} /></span><h3>{__translateUiText("Bảo quản")}</h3><p>{__translateUiValue((recipe.storageInstructions))}</p></article>}
          </div>
        </section>
      )}

      {isCommunityOpen ? (
        <>
      <RecipeRating recipeId={recipe.id} authorId={recipe.author?.id} onSummary={setRatingSummary} />

      <section className="cooksnap-section" id="chia-se-anh" tabIndex={-1}>
        <div className="section-heading">
          <div>
            <h2>{__translateUiText("Ảnh đã nấu ")}<span className="count-badge">{__translateUiValue((cooksnaps.length))}</span></h2>
            <p>{__translateUiText("Thành quả từ những người đã thử công thức này.")}</p>
          </div>
        </div>
        {cooksnapError && <p className="form-error">{__translateUiValue((cooksnapError.message))}</p>}
        {cooksnaps.length ? (
          <div className="cooksnap-grid">
            {cooksnaps.map((cooksnap) => (
              <figure key={cooksnap.id}>
                <img src={optimizedImageUrl(cooksnap.imageUrl, { width: 480, height: 360 })} alt={__translateUiValue((`Món ${recipe.title} do ${displayName(cooksnap.author)} thực hiện`))} loading="lazy" width="480" height="360" />
                <figcaption>
                  <div className="cooksnap-author">
                    <Avatar person={cooksnap.author} size={28} />
                    <strong>{__translateUiValue((displayName(cooksnap.author)))}</strong>
                  </div>
                  {editingCooksnapId === cooksnap.id ? (
                    <span className="figure-actions">
                      <input
                        aria-label={__translateUiText("Sửa nhận xét ảnh đã nấu")}
                        maxLength="1000"
                        value={editCaption}
                        onChange={(event) => setEditCaption(event.target.value)}
                        placeholder={__translateUiText("Nhận xét cho ảnh đã nấu")}
                      />
                      <button className="text-button" type="button" onClick={() => saveCooksnap(cooksnap)}>{__translateUiText("Lưu")}</button>
                      <button className="text-button" type="button" onClick={() => { setEditingCooksnapId(null); setEditCaption(''); }}>{__translateUiText("Hủy")}</button>
                    </span>
                  ) : (
                    <>
                      {cooksnap.caption && <p>{__translateUiValue((cooksnap.caption))}</p>}
                      {accessToken && (
                        <span className="figure-actions">
                          {cooksnap.authorId === user?.id && <button className="text-button" type="button" onClick={() => { setEditingCooksnapId(cooksnap.id); setEditCaption(cooksnap.caption || ''); }}>{__translateUiText("Sửa")}</button>}
                          {cooksnap.authorId === user?.id && <button className="text-button" type="button" onClick={() => removeCooksnap(cooksnap)}>{__translateUiText("Xóa")}</button>}
                          <button className="text-button" type="button" onClick={() => reportCommunityItem('COOKSNAP', cooksnap.id)}>{__translateUiText("Báo cáo")}</button>
                        </span>
                      )}
                    </>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : <p className="section-empty">{__translateUiText("Chưa có ảnh đã nấu. Hãy là người đầu tiên thử món này.")}</p>}

        {accessToken && (
          <form className="cooksnap-form" onSubmit={submitCooksnap}>
            <h3>{__translateUiText("Chia sẻ ảnh món bạn đã nấu")}</h3>
            <div className="cooksnap-form-grid">
              <label className="file-field">
                <span>{__translateUiText("Chọn ảnh")}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" required={!imageUrl} onChange={(event) => setImageFile(event.target.files?.[0] || null)} />
              </label>
              <label>
                <span>{__translateUiText("Hoặc URL ảnh")}</span>
                <input type="url" value={imageUrl} placeholder="https://..." onChange={(event) => setImageUrl(event.target.value)} />
              </label>
              <label>
                <span>{__translateUiText("Nhận xét")}</span>
                <textarea rows="2" maxLength="1000" value={caption} onChange={(event) => setCaption(event.target.value)} placeholder={__translateUiText("Món ăn của bạn thế nào?")} />
              </label>
            </div>
            {imagePreview && <img className="cooksnap-upload-preview" src={imagePreview} alt={__translateUiText("Xem trước ảnh đã chọn")} />}
            <button className="primary-button" type="submit" disabled={cooksnapStatus === 'submitting'}>
              {__translateUiValue((cooksnapStatus === 'submitting' ? 'Đang upload...' : 'Đăng ảnh đã nấu'))}
            </button>
          </form>
        )}
      </section>

      <section className="comments-section">
        <div className="section-heading">
          <div>
            <h2>{__translateUiText("Bình luận ")}<span className="count-badge">{__translateUiValue((comments.length + replyCount))}</span></h2>
            <p>{__translateUiText("Hỏi đáp, góp ý và chia sẻ kinh nghiệm nấu món.")}</p>
          </div>
        </div>
        {commentError && <p className="form-error">{__translateUiValue((commentError.message))}</p>}

        {accessToken ? (
          <form className="comment-form" onSubmit={submitComment}>
            <Avatar person={user} size={40} />
            <div className="comment-form-main">
              <label>
                <span className="sr-only">{__translateUiText("Viết bình luận")}</span>
                <textarea required maxLength="2000" rows="3" value={commentContent} onChange={(event) => setCommentContent(event.target.value)} placeholder={__translateUiText("Bạn đã nấu món này chưa? Chia sẻ cảm nhận nhé…")} />
              </label>
              <button className="primary-button" type="submit" disabled={commentStatus === 'submitting'}>
                {__translateUiValue((commentStatus === 'submitting' ? 'Đang gửi...' : 'Đăng bình luận'))}
              </button>
            </div>
          </form>
        ) : <p className="section-empty"><Link to="/dang-nhap">{__translateUiText("Đăng nhập")}</Link>{__translateUiText(" để bình luận.")}</p>}

        {comments.length ? (
          <ul className="comment-list">
            {__translateUiValue((comments.map((comment) => renderComment(comment))))}
          </ul>
        ) : <p className="section-empty">{__translateUiText("Chưa có bình luận. Hãy mở đầu cuộc trò chuyện.")}</p>}
      </section>

      <details className="report-section">
        <summary>
          <span><Icon name="alert" size={17} />{__translateUiText("Báo cáo công thức")}</span>
          <Icon name="chevron-down" size={17} />
        </summary>
        <div className="report-form">
          {!accessToken ? <p>{__translateUiText("Hãy ")}<Link to="/dang-nhap">{__translateUiText("đăng nhập")}</Link>{__translateUiText(" để báo cáo nội dung.")}</p> : (
            <>
              <label>{__translateUiText("Lý do")}<select value={reportReason} onChange={(event) => setReportReason(event.target.value)} aria-label={__translateUiText("Lý do báo cáo")}>{REPORT_REASONS.map((reason) => <option key={reason.value} value={reason.value}>{__translateUiValue((reason.label))}</option>)}</select></label>
              <label>{__translateUiText("Mô tả thêm")}<textarea rows="2" maxLength="1000" value={reportDescription} onChange={(event) => setReportDescription(event.target.value)} /></label>
              <p className="report-rules-note">{__translateUiText("Xem")} <Link to="/quy-tac-cong-dong">{__translateUiText("quy tắc cộng đồng")}</Link> {__translateUiText("để biết nội dung nào bị coi là vi phạm.")}</p>
              <button className="secondary-button" type="button" onClick={report}>{__translateUiText("Gửi báo cáo")}</button>
            </>
          )}
        </div>
      </details>
        </>
      ) : (
        <p className="section-empty community-closed">{__translateUiText("Lưu công thức, ảnh đã nấu, bình luận và báo cáo chỉ mở khi công thức được xuất bản công khai.")}</p>
      )}

      <section className="related-section">
        <div className="section-heading">
          <div>
            <h2>{__translateUiText("Công thức liên quan")}</h2>
            <p>{__translateUiText("Cùng danh mục, có thể bạn sẽ thích.")}</p>
          </div>
        </div>
        {related.length ? <div className="recipe-grid">{related.map((item) => <RecipeCard key={item.id} recipe={item} />)}</div> : <p className="section-empty">{__translateUiText("Chưa có công thức liên quan.")}</p>}
      </section>
    </article>
  );
}
