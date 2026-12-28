import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../lib/locale.js';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi, communityApi, recipeApi, uploadImageToCloudinary } from '../services/apiClient.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { EmptyState, ErrorState, LoadingState } from '../features/recipes/RecipeStates.jsx';
import { RecipeCard } from '../features/recipes/RecipeCard.jsx';
import { optimizedImageUrl } from '../utils/image.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { Icon } from '../components/Icon.jsx';

const STATUS_LABELS = {
  DRAFT: 'Bản nháp',
  PENDING_REVIEW: 'Chờ duyệt',
  PUBLISHED: 'Đã xuất bản',
  REJECTED: 'Bị từ chối',
  ARCHIVED: 'Đã lưu trữ',
};

const ROLE_LABELS = {
  USER: 'Thành viên',
  EDITOR: 'Biên tập viên',
  MODERATOR: 'Kiểm duyệt viên',
  ADMIN: 'Quản trị viên',
};

export function AccountPage() {
  const { user, accessToken, signOut, signOutAll, updateUser } = useAuth();
  const [tab, setTab] = useState('profile');
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [bookmarks, setBookmarks] = useState([]);
  const [collections, setCollections] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [listState, setListState] = useState({ status: 'loading', error: null });
  const [collectionForm, setCollectionForm] = useState({ name: '', description: '', visibility: 'PRIVATE' });
  const [collectionEdit, setCollectionEdit] = useState(null);
  const [collectionCoverState, setCollectionCoverState] = useState({ status: 'idle', error: null });
  const [listError, setListError] = useState(null);

  useDocumentMeta({
    title: 'Tài khoản của bạn | Bếp Nhà',
    description: 'Quản lý hồ sơ, mật khẩu, công thức và bộ sưu tập cá nhân.',
    noindex: true,
  });

  const load = useCallback(async () => {
    if (!accessToken) return;
    setListState({ status: 'loading', error: null });
    try {
      const [saved, owned, myRecipes] = await Promise.all([
        communityApi.bookmarks(accessToken),
        communityApi.collections(accessToken),
        recipeApi.list({ mine: true, limit: 50, accessToken }),
      ]);
      setBookmarks(saved);
      setCollections(owned);
      setRecipes(myRecipes.data);
      setListState({ status: 'success', error: null });
    } catch (error) {
      setListState({ status: 'error', error });
    }
  }, [accessToken]);

  useEffect(() => { load(); }, [load]);

  const createCollection = async (event) => {
    event.preventDefault();
    try {
      await communityApi.createCollection(collectionForm, accessToken);
      setCollectionForm({ name: '', description: '', visibility: 'PRIVATE' });
      load();
    } catch (error) { setListError(error); }
  };

  const toggleCollectionVisibility = async (collection) => {
    try {
      await communityApi.updateCollection(collection.id, {
        name: collection.name,
        description: collection.description,
        visibility: collection.visibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC',
      }, accessToken);
      load();
    } catch (error) { setListError(error); }
  };

  const renameCollection = async (collection) => {
    setCollectionEdit({
      id: collection.id,
      name: collection.name,
      description: collection.description || '',
      visibility: collection.visibility,
      coverImageId: collection.coverImageId || '',
      coverPreview: collection.coverImage?.secureUrl || '',
    });
    setCollectionCoverState({ status: 'idle', error: null });
  };

  const uploadCollectionCover = async (file) => {
    if (!file) return;
    if (!accessToken) {
      setCollectionCoverState({ status: 'error', error: new Error('Hãy đăng nhập lại để upload ảnh.') });
      return;
    }
    setCollectionCoverState({ status: 'uploading', error: null });
    try {
      const uploaded = await uploadImageToCloudinary(file, accessToken, 'collection');
      setCollectionEdit((current) => current && ({ ...current, coverImageId: uploaded.mediaAssetId, coverPreview: uploaded.secure_url }));
      setCollectionCoverState({ status: 'success', error: null });
    } catch (error) {
      setCollectionCoverState({ status: 'error', error });
    }
  };

  const saveCollection = async (event) => {
    event.preventDefault();
    if (!collectionEdit) return;
    try {
      await communityApi.updateCollection(collectionEdit.id, {
        name: collectionEdit.name,
        description: collectionEdit.description || null,
        visibility: collectionEdit.visibility,
        coverImageId: collectionEdit.coverImageId || null,
      }, accessToken);
      setCollectionEdit(null);
      setCollectionCoverState({ status: 'idle', error: null });
      load();
    } catch (error) { setListError(error); }
  };

  const removeCollection = async (id) => {
    if (!window.confirm(__translateUiText('Xóa bộ sưu tập này? Các công thức đã lưu vẫn được giữ trong tài khoản.'))) return;
    try { await communityApi.deleteCollection(id, accessToken); load(); } catch (error) { setListError(error); }
  };

  const removeBookmark = async (recipeId) => {
    try { await communityApi.removeBookmark(recipeId, accessToken); load(); } catch (error) { setListError(error); }
  };

  const handleSignOutAll = async () => {
    if (!window.confirm(__translateUiText('Đăng xuất khỏi mọi thiết bị? Bạn sẽ cần đăng nhập lại ở tất cả nơi đã đăng nhập.'))) return;
    setSigningOutAll(true);
    try { await signOutAll(); } finally { setSigningOutAll(false); }
  };

  return (
    <section className="account-page" aria-labelledby="account-title">
      <div className="account-header">
        <div className="account-identity">
          {user?.profile?.avatarUrl ? (
            <img className="account-avatar" src={user.profile.avatarUrl} alt="" width="72" height="72" />
          ) : (
            <span className="account-avatar account-avatar-initial" aria-hidden="true">
              {__translateUiValue(((user?.profile?.displayName || user?.username || 'B').slice(0, 1).toUpperCase()))}
            </span>
          )}
          <div>
            <p className="eyebrow">{__translateUiText("Tài khoản của bạn")}</p>
            <h1 id="account-title">{__translateUiValue((user?.profile?.displayName || user?.username))}</h1>
            <p className="lead">{__translateUiText("Quản lý hồ sơ, mật khẩu, công thức và bộ sưu tập cá nhân.")}</p>
          </div>
        </div>
        <div className="account-header-actions">
          <button className="secondary-button" type="button" onClick={signOut}>
            <Icon name="logout" size={16} />{__translateUiText("Đăng xuất\n          ")}</button>
          <button className="danger-button" type="button" disabled={signingOutAll} onClick={handleSignOutAll}>
            {__translateUiValue((signingOutAll ? 'Đang xử lý...' : 'Đăng xuất mọi thiết bị'))}
          </button>
        </div>
      </div>

      <div className="account-summary">
        <div><span className="summary-label">{__translateUiText("Username")}</span><strong>@{__translateUiValue((user?.username))}</strong></div>
        <div><span className="summary-label">{__translateUiText("Email")}</span><strong>{__translateUiValue((user?.email))}</strong></div>
        <div><span className="summary-label">{__translateUiText("Vai trò")}</span><strong>{__translateUiValue((ROLE_LABELS[user?.role] || 'Thành viên'))}</strong></div>
        <div><span className="summary-label">{__translateUiText("Công thức")}</span><strong>{__translateUiValue((recipes.length))}</strong></div>
        <div><span className="summary-label">{__translateUiText("Đã lưu")}</span><strong>{__translateUiValue((bookmarks.length))}</strong></div>
        <div><span className="summary-label">{__translateUiText("Bộ sưu tập")}</span><strong>{__translateUiValue((collections.length))}</strong></div>
      </div>

      <div className="tab-list" role="tablist" aria-label={__translateUiText("Quản lý tài khoản")}>
        <button className={tab === 'profile' ? 'tab-button active' : 'tab-button'} type="button" role="tab" aria-selected={tab === 'profile'} onClick={() => setTab('profile')}>{__translateUiText("Hồ sơ")}</button>
        <button className={tab === 'password' ? 'tab-button active' : 'tab-button'} type="button" role="tab" aria-selected={tab === 'password'} onClick={() => setTab('password')}>{__translateUiText("Mật khẩu")}</button>
        <button className={tab === 'recipes' ? 'tab-button active' : 'tab-button'} type="button" role="tab" aria-selected={tab === 'recipes'} onClick={() => setTab('recipes')}>{__translateUiText("Công thức của tôi")}</button>
        <button className={tab === 'library' ? 'tab-button active' : 'tab-button'} type="button" role="tab" aria-selected={tab === 'library'} onClick={() => setTab('library')}>{__translateUiText("Kho đã lưu")}</button>
      </div>

      {tab === 'profile' && <ProfilePanel user={user} accessToken={accessToken} updateUser={updateUser} />}
      {tab === 'password' && <PasswordPanel accessToken={accessToken} />}
      {tab === 'recipes' && <MyRecipesPanel state={listState} recipes={recipes} onRetry={load} />}
      {tab === 'library' && (
        <div className="account-next-step">
          <h2>{__translateUiText("Công thức đã lưu")}</h2>
          {listError && <p className="form-error">{__translateUiValue((listError.message))}</p>}
          {listState.status === 'loading' && <LoadingState label="Đang tải kho đã lưu..." />}
          {listState.status === 'error' && <ErrorState error={listState.error} onRetry={load} />}
          {listState.status === 'success' && (
            <>
              {bookmarks.length ? (
                <ul className="saved-list">
                  {bookmarks.map((bookmark) => (
                    <li key={`${bookmark.userId}-${bookmark.recipeId}`}>
                      {bookmark.recipe.available === false ? (
                        <span className="saved-unavailable">
                          <small className="status-pill">{__translateUiText("Không còn khả dụng")}</small>
                        </span>
                      ) : (
                        <Link to={`/cong-thuc/${bookmark.recipe.slug}`}>{__translateUiValue((bookmark.recipe.title))}</Link>
                      )}
                      <span>
                        {__translateUiValue((bookmark.collection?.name || 'Chưa phân loại'))}{__translateUiValue((' '))}
                        <button className="icon-button" type="button" aria-label={bookmark.recipe.available === false ? __translateUiText("Bỏ lưu công thức") : __translateUiValue((`Bỏ lưu ${bookmark.recipe.title}`))} onClick={() => removeBookmark(bookmark.recipeId)}>{__translateUiText("×")}</button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p>{__translateUiText("Chưa có công thức nào được lưu.")}</p>}

              <h2 className="collection-heading">{__translateUiText("Bộ sưu tập")}</h2>
              <form className="collection-form" onSubmit={createCollection}>
                <input required maxLength="120" placeholder={__translateUiText("Tên bộ sưu tập mới")} aria-label={__translateUiText("Tên bộ sưu tập mới")} value={collectionForm.name} onChange={(event) => setCollectionForm({ ...collectionForm, name: event.target.value })} />
                <input maxLength="500" placeholder={__translateUiText("Mô tả (tùy chọn)")} aria-label={__translateUiText("Mô tả bộ sưu tập mới")} value={collectionForm.description} onChange={(event) => setCollectionForm({ ...collectionForm, description: event.target.value })} />
                <select aria-label={__translateUiText("Chế độ hiển thị bộ sưu tập")} value={collectionForm.visibility} onChange={(event) => setCollectionForm({ ...collectionForm, visibility: event.target.value })}>
                  <option value="PRIVATE">{__translateUiText("Riêng tư")}</option>
                  <option value="PUBLIC">{__translateUiText("Công khai")}</option>
                </select>
                <button className="primary-button" type="submit">{__translateUiText("Tạo")}</button>
              </form>
              {collections.length ? (
                <ul className="saved-list">
                  {collections.map((collection) => (
                    <li key={collection.id}>
                      {collectionEdit?.id === collection.id ? (
                        <form className="collection-edit-form" onSubmit={saveCollection}>
                          <input required maxLength="120" aria-label={__translateUiText("Tên bộ sưu tập")} value={collectionEdit.name} onChange={(event) => setCollectionEdit({ ...collectionEdit, name: event.target.value })} />
                          <textarea rows="2" maxLength="500" placeholder={__translateUiText("Mô tả (tùy chọn)")} aria-label={__translateUiText("Mô tả bộ sưu tập")} value={collectionEdit.description} onChange={(event) => setCollectionEdit({ ...collectionEdit, description: event.target.value })} />
                          <select aria-label={__translateUiText("Chế độ hiển thị bộ sưu tập")} value={collectionEdit.visibility} onChange={(event) => setCollectionEdit({ ...collectionEdit, visibility: event.target.value })}>
                            <option value="PRIVATE">{__translateUiText("Riêng tư")}</option>
                            <option value="PUBLIC">{__translateUiText("Công khai")}</option>
                          </select>
                          <div className="collection-cover-editor">
                            {collectionEdit.coverPreview && <img className="collection-cover" src={optimizedImageUrl(collectionEdit.coverPreview, { width: 240, height: 160 })} alt={__translateUiValue((`Ảnh đại diện bộ sưu tập ${collectionEdit.name}`))} width="240" height="160" />}
                            <label>{__translateUiText("\n                              Ảnh đại diện (tùy chọn)\n                              ")}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { uploadCollectionCover(event.target.files?.[0]); event.target.value = ''; }} />
                            </label>
                            {collectionEdit.coverPreview && (
                              <button className="text-button" type="button" onClick={() => setCollectionEdit({ ...collectionEdit, coverImageId: '', coverPreview: '' })}>{__translateUiText("Bỏ ảnh")}</button>
                            )}
                          </div>
                          {collectionCoverState.status === 'uploading' && <p className="field-hint" role="status">{__translateUiText("Đang upload ảnh...")}</p>}
                          {collectionCoverState.error && <p className="field-error">{__translateUiValue((collectionCoverState.error.message))}</p>}
                          <div className="form-actions">
                            <button className="primary-button" type="submit">{__translateUiText("Lưu")}</button>
                            <button className="secondary-button" type="button" onClick={() => { setCollectionEdit(null); setCollectionCoverState({ status: 'idle', error: null }); }}>{__translateUiText("Hủy")}</button>
                          </div>
                        </form>
                      ) : (
                        <>
                          {collection.coverImage?.secureUrl && (
                            <img className="collection-thumb" src={optimizedImageUrl(collection.coverImage.secureUrl, { width: 96, height: 64 })} alt="" width="96" height="64" loading="lazy" />
                          )}
                          <Link to={`/bo-suu-tap/${collection.id}`}>{__translateUiValue((collection.name))}</Link>
                          <span>
                            {__translateUiValue((`${collection._count?.bookmarks || 0} món`))}{' · '}{__translateUiValue((collection.visibility === 'PUBLIC' ? 'Công khai' : 'Riêng tư'))}{' '}
                            <button className="text-button" type="button" onClick={() => renameCollection(collection)}>{__translateUiText("Sửa")}</button>
                            <button className="text-button" type="button" onClick={() => toggleCollectionVisibility(collection)}>
                              {__translateUiValue((collection.visibility === 'PUBLIC' ? 'Chuyển riêng tư' : 'Chuyển công khai'))}
                            </button>
                            <button className="icon-button" type="button" aria-label={__translateUiValue((`Xóa bộ sưu tập ${collection.name}`))} onClick={() => removeCollection(collection.id)}>{__translateUiText("×")}</button>
                          </span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p>{__translateUiText("Chưa có bộ sưu tập nào.")}</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function ProfilePanel({ user, accessToken, updateUser }) {
  const [values, setValues] = useState({
    displayName: user?.profile?.displayName || '',
    bio: user?.profile?.bio || '',
    username: user?.username || '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.profile?.avatarUrl || '');
  const [status, setStatus] = useState({ state: 'idle', error: null, message: null, fieldErrors: null });

  const update = (field, value) => setValues((current) => ({ ...current, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setStatus({ state: 'submitting', error: null, message: null, fieldErrors: null });
    try {
      let avatarMediaId;
      if (avatarFile) {
        const uploaded = await uploadImageToCloudinary(avatarFile, accessToken, 'avatar');
        avatarMediaId = uploaded.mediaAssetId;
        setAvatarPreview(uploaded.secure_url);
      }
      const result = await communityApi.updateProfile({ ...values, ...(avatarMediaId ? { avatarMediaId } : {}) }, accessToken);
      updateUser(result.user);
      setAvatarFile(null);
      setStatus({ state: 'success', error: null, message: 'Đã cập nhật hồ sơ.', fieldErrors: null });
    } catch (error) {
      setStatus({ state: 'error', error, message: null, fieldErrors: error.details || null });
    }
  };

  return (
    <div className="account-panel">
      <h2>{__translateUiText("Hồ sơ công khai")}</h2>
      <p className="field-hint">{__translateUiText("Tên hiển thị và ảnh đại diện xuất hiện trên công thức, bình luận và hồ sơ của bạn.")}</p>
      {status.message && <p className="form-success" role="status">{__translateUiValue((status.message))}</p>}
      {status.error && <p className="form-error" role="alert">{__translateUiValue((status.error.message))}</p>}
      <form className="account-form" onSubmit={submit}>
        {avatarPreview && <img className="avatar-preview" src={optimizedImageUrl(avatarPreview, { width: 96, height: 96 })} alt={__translateUiText("Ảnh đại diện hiện tại")} width="96" height="96" />}
        <label>{__translateUiText("\n          Ảnh đại diện\n          ")}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setAvatarFile(event.target.files?.[0] || null)} />
          <span className="field-hint">{__translateUiText("JPG, PNG hoặc WEBP. Ảnh được tải lên object storage.")}</span>
        </label>
        <label>{__translateUiText("\n          Tên hiển thị\n          ")}<input required minLength="2" maxLength="100" value={values.displayName} onChange={(event) => update('displayName', event.target.value)} />
          {status.fieldErrors?.displayName && <span className="field-error">{__translateUiValue((status.fieldErrors.displayName))}</span>}
        </label>
        <label>
          {__translateUiText("Username")}
          <input required minLength="3" maxLength="30" pattern="[a-zA-Z0-9._]{3,30}" value={values.username} onChange={(event) => update('username', event.target.value)} />
          <span className="field-hint">{__translateUiText("3–30 ký tự, chỉ gồm chữ, số, dấu chấm hoặc gạch dưới.")}</span>
          {status.fieldErrors?.username && <span className="field-error">{__translateUiValue((status.fieldErrors.username))}</span>}
        </label>
        <label>{__translateUiText("\n          Giới thiệu\n          ")}<textarea rows="3" maxLength="500" value={values.bio} onChange={(event) => update('bio', event.target.value)} />
          {status.fieldErrors?.bio && <span className="field-error">{__translateUiValue((status.fieldErrors.bio))}</span>}
        </label>
        <div className="form-actions">
          <button className="primary-button" type="submit" disabled={status.state === 'submitting'}>
            {__translateUiValue((status.state === 'submitting' ? 'Đang lưu...' : 'Lưu hồ sơ'))}
          </button>
        </div>
      </form>
    </div>
  );
}

function PasswordPanel({ accessToken }) {
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [status, setStatus] = useState({ state: 'idle', error: null, message: null });
  const update = (field, value) => setValues((current) => ({ ...current, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (values.newPassword !== values.confirmPassword) {
      setStatus({ state: 'error', error: new Error('Mật khẩu xác nhận không khớp.'), message: null });
      return;
    }
    setStatus({ state: 'submitting', error: null, message: null });
    try {
      await authApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword }, accessToken);
      setValues({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setStatus({ state: 'success', error: null, message: 'Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị đăng xuất.' });
    } catch (error) {
      setStatus({ state: 'error', error, message: null });
    }
  };

  return (
    <div className="account-panel">
      <h2>{__translateUiText("Đổi mật khẩu")}</h2>
      <p className="field-hint">{__translateUiText("Sau khi đổi mật khẩu, mọi phiên đăng nhập khác sẽ bị thu hồi.")}</p>
      {status.message && <p className="form-success" role="status">{__translateUiValue((status.message))}</p>}
      {status.error && <p className="form-error" role="alert">{__translateUiValue((status.error.message))}</p>}
      <form className="account-form" onSubmit={submit}>
        <label>{__translateUiText("Mật khẩu hiện tại")}<input type="password" required autoComplete="current-password" value={values.currentPassword} onChange={(event) => update('currentPassword', event.target.value)} /></label>
        <label>{__translateUiText("Mật khẩu mới")}<input type="password" required minLength="8" maxLength="72" autoComplete="new-password" value={values.newPassword} onChange={(event) => update('newPassword', event.target.value)} /></label>
        <label>{__translateUiText("Nhập lại mật khẩu mới")}<input type="password" required minLength="8" maxLength="72" autoComplete="new-password" value={values.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} /></label>
        <div className="form-actions">
          <button className="primary-button" type="submit" disabled={status.state === 'submitting'}>
            {__translateUiValue((status.state === 'submitting' ? 'Đang cập nhật...' : 'Đổi mật khẩu'))}
          </button>
        </div>
      </form>
    </div>
  );
}

function MyRecipesPanel({ state, recipes, onRetry }) {
  if (state.status === 'loading') return <LoadingState label="Đang tải công thức của bạn..." />;
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={onRetry} />;
  if (recipes.length === 0) {
    return (
      <EmptyState title={__translateUiText("Bạn chưa có công thức nào")}>
        <p>{__translateUiText("Bắt đầu chia sẻ món ngon đầu tiên của bạn.")}</p>
        <Link className="primary-button button-link" to="/cong-thuc-moi">{__translateUiText("Viết công thức")}</Link>
      </EmptyState>
    );
  }
  return (
    <div className="account-panel">
      <div className="account-panel-heading">
        <h2>{__translateUiText("Công thức của tôi ")}<span className="count-badge">{__translateUiValue((recipes.length))}</span></h2>
        <Link className="secondary-button button-link" to="/cong-thuc-moi">{__translateUiText("Viết công thức mới")}</Link>
      </div>
      <div className="recipe-grid">
        {recipes.map((recipe) => (
          <div className="my-recipe" key={recipe.id}>
            <RecipeCard recipe={recipe} />
            <div className="my-recipe-actions">
              <span className={`status-badge status-${recipe.status.toLowerCase()}`}>{__translateUiValue((STATUS_LABELS[recipe.status] || recipe.status))}</span>
              <Link className="text-button" to={`/cong-thuc/${recipe.slug}/chinh-sua`}>{__translateUiText("Chỉnh sửa")}</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
