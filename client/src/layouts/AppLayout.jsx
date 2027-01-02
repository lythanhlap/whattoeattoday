import { localizeText as __translateUiText, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { notificationApi } from '../services/apiClient.js';
import { Icon } from '../components/Icon.jsx';

const PRIMARY_LINKS = [
  { to: '/cong-thuc', label: 'Khám phá' },
  { to: '/tu-lanh', label: 'Tủ lạnh' },
  { to: '/thu-thach', label: 'Thử thách' },
];

function initials(user) {
  const name = user?.profile?.displayName || user?.username || 'B';
  return name.trim().slice(0, 1).toUpperCase();
}

function navClass({ isActive }) {
  return isActive ? 'nav-link is-active' : 'nav-link';
}

export function AppLayout() {
  const { locale, setLocale } = useLocale();
  const { user, isAuthenticated, isLoading, accessToken, signOut } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const headerRef = useRef(null);

  const role = user?.role;
  const isEditor = ['EDITOR', 'ADMIN'].includes(role);
  const isModerator = ['MODERATOR', 'ADMIN'].includes(role);

  useEffect(() => {
    setMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen && !userMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, userMenuOpen]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setUnread(0);
      return undefined;
    }
    let active = true;
    notificationApi
      .list(accessToken)
      .then((result) => { if (active) setUnread(result.meta?.unread || 0); })
      .catch(() => {});
    return () => { active = false; };
  }, [accessToken, isAuthenticated, location.pathname]);

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    await signOut();
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">{__translateUiText("Bỏ qua điều hướng")}</a>

      <header className="site-header" ref={headerRef}>
        <div className="site-header-inner">
          <Link className="brand" to="/trang-chu" aria-label={__translateUiText("Bếp Nhà - trang chủ")}>
            <span className="brand-mark" aria-hidden="true"><Icon name="chef" size={22} /></span>
            <span className="brand-text">
              <span className="brand-name">{__translateUiText("Bếp Nhà")}</span>
              <span className="brand-tagline">{__translateUiText("công thức nhà làm")}</span>
            </span>
          </Link>

          <nav className="site-nav" aria-label={__translateUiText("Điều hướng chính")}>
            {PRIMARY_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={navClass}>{__translateUiValue((link.label))}</NavLink>
            ))}
            {!isLoading && isAuthenticated && (
              <NavLink to="/feed" className={navClass}>{__translateUiText("Feed")}</NavLink>
            )}
          </nav>

          <div className="header-actions">
            <label className="locale-select-label">
              <span className="sr-only">{__translateUiText("Language / Ngôn ngữ")}</span>
              <select
                className="locale-select"
                aria-label={__translateUiText("Language / Ngôn ngữ")}
                value={locale}
                onChange={(event) => setLocale(event.target.value)}
              >
                <option value="vi">{__translateUiText("Tiếng Việt")}</option>
                <option value="en">English</option>
              </select>
            </label>
            {!isLoading && !isAuthenticated && (
              <>
                <Link className="text-link header-signin" to="/dang-nhap">{__translateUiText("Đăng nhập")}</Link>
                <Link className="primary-button header-cta" to="/dang-ky">{__translateUiText("Tham gia")}</Link>
              </>
            )}

            {!isLoading && isAuthenticated && (
              <>
                <Link className="primary-button header-cta" to="/cong-thuc-moi">
                  <Icon name="plus" size={17} />{__translateUiText("\n                  Viết công thức\n                ")}</Link>

                <Link className="icon-button notification-button" to="/thong-bao" aria-label={__translateUiValue((unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'))}>
                  <Icon name="bell" size={21} />
                  {unread > 0 && <span className="notification-badge">{__translateUiValue((unread > 9 ? '9+' : unread))}</span>}
                </Link>

                <div className="user-menu">
                  <button
                    className="user-chip"
                    type="button"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setUserMenuOpen((open) => !open)}
                  >
                    {user?.profile?.avatarUrl ? (
                      <img className="user-chip-avatar" src={user.profile.avatarUrl} alt="" width="34" height="34" />
                    ) : (
                      <span className="user-chip-avatar user-chip-initial" aria-hidden="true">{__translateUiValue((initials(user)))}</span>
                    )}
                    <span className="user-chip-name">{__translateUiValue((user?.profile?.displayName || user?.username))}</span>
                    <Icon name="chevron-down" size={16} className="user-chip-caret" />
                  </button>

                  {userMenuOpen && (
                    <>
                      <button className="menu-backdrop" type="button" aria-label={__translateUiText("Đóng menu")} tabIndex={-1} onClick={() => setUserMenuOpen(false)} />
                      <div className="user-menu-panel" role="menu">
                        <div className="user-menu-head">
                          <strong>{__translateUiValue((user?.profile?.displayName || user?.username))}</strong>
                          <span>@{__translateUiValue((user?.username))}</span>
                        </div>
                        <Link role="menuitem" to="/tai-khoan" onClick={() => setUserMenuOpen(false)}><Icon name="user" size={17} />{__translateUiText("Tài khoản")}</Link>
                        <Link role="menuitem" to="/cong-thuc?mine=true" onClick={() => setUserMenuOpen(false)}><Icon name="book" size={17} />{__translateUiText("Công thức của tôi")}</Link>
                        <Link role="menuitem" to="/thong-bao" onClick={() => setUserMenuOpen(false)}><Icon name="bell" size={17} />{__translateUiText("Thông báo")}</Link>
                        {isEditor && <Link role="menuitem" to="/bien-tap" onClick={() => setUserMenuOpen(false)}><Icon name="sparkles" size={17} />{__translateUiText("Biên tập")}</Link>}
                        {isModerator && <Link role="menuitem" to="/moderation" onClick={() => setUserMenuOpen(false)}><Icon name="shield" size={17} />{__translateUiText("Kiểm duyệt")}</Link>}
                        {role === 'ADMIN' && <Link role="menuitem" to="/admin" onClick={() => setUserMenuOpen(false)}><Icon name="shield" size={17} />{__translateUiText("Quản trị")}</Link>}
                        <button role="menuitem" type="button" onClick={handleSignOut}><Icon name="logout" size={17} />{__translateUiText("Đăng xuất")}</button>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}

            <button
              className="icon-button menu-toggle"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={__translateUiValue((menuOpen ? 'Đóng menu' : 'Mở menu'))}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="mobile-nav" id="mobile-nav" aria-label={__translateUiText("Điều hướng di động")}>
            {PRIMARY_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={navClass}>{__translateUiValue((link.label))}</NavLink>
            ))}
            {isAuthenticated && <NavLink to="/feed" className={navClass}>{__translateUiText("Feed")}</NavLink>}
            {isAuthenticated && <NavLink to="/thong-bao" className={navClass}>{__translateUiText("Thông báo")}</NavLink>}
            {isAuthenticated && <NavLink to="/cong-thuc-moi" className={navClass}>{__translateUiText("Viết công thức")}</NavLink>}
            {isAuthenticated && <NavLink to="/tai-khoan" className={navClass}>{__translateUiText("Tài khoản")}</NavLink>}
            {isEditor && <NavLink to="/bien-tap" className={navClass}>{__translateUiText("Biên tập")}</NavLink>}
            {isModerator && <NavLink to="/moderation" className={navClass}>{__translateUiText("Kiểm duyệt")}</NavLink>}
            {role === 'ADMIN' && <NavLink to="/admin" className={navClass}>{__translateUiText("Quản trị")}</NavLink>}
            {!isLoading && !isAuthenticated && (
              <div className="mobile-nav-auth">
                <Link className="secondary-button button-link" to="/dang-nhap">{__translateUiText("Đăng nhập")}</Link>
                <Link className="primary-button button-link" to="/dang-ky">{__translateUiText("Tham gia")}</Link>
              </div>
            )}
            {isAuthenticated && (
              <button className="text-button mobile-signout" type="button" onClick={handleSignOut}>
                <Icon name="logout" size={17} />{__translateUiText("Đăng xuất\n              ")}</button>
            )}
          </nav>
        )}
      </header>

      <main className="site-main" id="main-content">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <Link className="brand" to="/trang-chu">
              <span className="brand-mark" aria-hidden="true"><Icon name="chef" size={22} /></span>
              <span className="brand-text">
                <span className="brand-name">{__translateUiText("Bếp Nhà")}</span>
                <span className="brand-tagline">{__translateUiText("công thức nhà làm")}</span>
              </span>
            </Link>
            <p>{__translateUiText("Cộng đồng chia sẻ công thức nấu ăn Việt Nam: món nhà làm, món chay, eat clean và những bữa cơm ấm cúng.")}</p>
          </div>
          <div className="footer-column">
            <h2>{__translateUiText("Khám phá")}</h2>
            <Link to="/cong-thuc">{__translateUiText("Tất cả công thức")}</Link>
            <Link to="/cong-thuc?sort=popular">{__translateUiText("Được lưu nhiều")}</Link>
            <Link to="/cong-thuc?hasCooksnap=true">{__translateUiText("Ảnh đã nấu")}</Link>
            <Link to="/thu-thach">{__translateUiText("Thử thách nấu ăn")}</Link>
          </div>
          <div className="footer-column">
            <h2>{__translateUiText("Cộng đồng")}</h2>
            <Link to="/feed">{__translateUiText("Feed của bạn")}</Link>
            <Link to="/thong-bao">{__translateUiText("Thông báo")}</Link>
            <Link to="/cong-thuc-moi">{__translateUiText("Chia sẻ công thức")}</Link>
            <Link to="/tai-khoan">{__translateUiText("Tài khoản")}</Link>
          </div>
          <div className="footer-column">
            <h2>{__translateUiText("Về Bếp Nhà")}</h2>
            <Link to="/gioi-thieu/cong-dong">{__translateUiText("Giới thiệu")}</Link>
            <Link to="/quy-tac-cong-dong">{__translateUiText("Quy tắc cộng đồng")}</Link>
            <p className="footer-note">{__translateUiText("Nội dung do cộng đồng đóng góp. Hãy tôn trọng bản quyền và ghi rõ nguồn ảnh.")}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>{__translateUiText("© ")}{__translateUiValue((new Date().getFullYear()))}{__translateUiText(" Bếp Nhà")}</span>
          <span>{__translateUiText("Nấu ăn bằng cả tấm lòng.")}</span>
        </div>
      </footer>
    </div>
  );
}
