import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../lib/locale.js';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { communityApi } from '../../services/apiClient.js';

// Names live here so they can be translated; the API sends codes and progress.
const BADGE_META = {
  'first-recipe': { name: 'Bếp mới nhóm lửa', description: 'Đăng công thức công khai đầu tiên.', icon: 'pen', tone: 'green' },
  'recipe-author': { name: 'Cây bút bếp nhà', description: 'Đăng 10 công thức công khai.', icon: 'book', tone: 'green' },
  'first-cooksnap': { name: 'Nấu thử đầu tay', description: 'Đăng ảnh đã nấu đầu tiên.', icon: 'camera', tone: 'terra' },
  'cooksnap-fan': { name: 'Chăm vào bếp', description: 'Đăng 20 ảnh đã nấu.', icon: 'image', tone: 'terra' },
  'weekly-streak': { name: 'Lửa bếp đều tay', description: 'Có ảnh đã nấu 4 tuần liên tiếp.', icon: 'flame', tone: 'terra' },
  challenger: { name: 'Lần đầu thử thách', description: 'Tham gia một thử thách.', icon: 'trophy', tone: 'gold' },
  'challenge-veteran': { name: 'Chiến binh thử thách', description: 'Tham gia 5 thử thách.', icon: 'trophy', tone: 'gold' },
  critic: { name: 'Người nếm thử', description: 'Chấm điểm 10 công thức.', icon: 'star', tone: 'gold' },
  'five-star-chef': { name: 'Đầu bếp 5 sao', description: 'Có công thức đạt từ 4,5 sao với ít nhất 3 lượt đánh giá.', icon: 'star', tone: 'gold' },
  'crowd-favorite': { name: 'Được cả nhà yêu', description: 'Công thức được lưu tổng cộng 50 lượt.', icon: 'heart', tone: 'terra' },
  'community-star': { name: 'Có người hâm mộ', description: 'Có 10 người theo dõi.', icon: 'users', tone: 'green' },
};

function BadgeCard({ badge, index }) {
  const meta = BADGE_META[badge.code];
  if (!meta) return null;
  const { current, target } = badge.progress;
  const percent = Math.round((current / target) * 100);
  return (
    <li className={`badge-card tone-${meta.tone}${badge.earned ? ' is-earned' : ''}`} style={{ '--i': index }}>
      <span className="badge-medal" aria-hidden="true">
        <Icon name={badge.earned ? meta.icon : 'lock'} size={24} />
      </span>
      <span className="badge-text">
        <strong>{__translateUiValue((meta.name))}</strong>
        <span>{__translateUiValue((meta.description))}</span>
        {!badge.earned && (
          <span className="badge-progress">
            <span className="badge-meter" aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>
            <small>{current}/{target}</small>
          </span>
        )}
      </span>
      <span className="sr-only">{__translateUiValue((badge.earned ? 'Đã đạt' : `Chưa đạt, tiến độ ${current} trên ${target}`))}</span>
    </li>
  );
}

export function BadgeShelf({ username }) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [showLocked, setShowLocked] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading', data: null, error: null });
    try {
      setState({ status: 'success', data: await communityApi.badges(username), error: null });
    } catch (error) {
      setState({ status: 'error', data: null, error });
    }
  }, [username]);

  useEffect(() => { load(); }, [load]);

  const badges = state.data?.badges ?? [];
  const earned = badges.filter((badge) => badge.earned);
  // Closest-to-done first, so the shelf hints at what to try next.
  const locked = badges
    .filter((badge) => !badge.earned)
    .sort((a, b) => (b.progress.current / b.progress.target) - (a.progress.current / a.progress.target));

  return (
    <section className="profile-section badge-shelf" aria-labelledby="badge-title">
      <div className="badge-shelf-heading">
        <h2 id="badge-title">
          {__translateUiText("Huy hiệu ")}
          {state.data && <span className="count-badge">{state.data.earnedCount}/{state.data.total}</span>}
        </h2>
        {locked.length > 0 && (
          <button className="text-button" type="button" aria-expanded={showLocked} onClick={() => setShowLocked((value) => !value)}>
            {__translateUiValue((showLocked ? 'Ẩn huy hiệu chưa đạt' : `Xem ${locked.length} huy hiệu chưa đạt`))}
          </button>
        )}
      </div>

      {state.status === 'loading' && <div className="badge-skeleton skeleton-block" aria-hidden="true" />}
      {state.status === 'error' && (
        <p role="alert">{__translateUiText("Không thể tải huy hiệu.")}{' '}
          <button className="text-button" type="button" onClick={load}>{__translateUiText("Thử lại")}</button>
        </p>
      )}
      {state.status === 'success' && earned.length === 0 && !showLocked && (
        <p className="badge-empty">{__translateUiText("Chưa có huy hiệu nào. Đăng công thức hoặc ảnh đã nấu đầu tiên để mở khóa.")}</p>
      )}
      {state.status === 'success' && (earned.length > 0 || showLocked) && (
        <ul className="badge-grid">
          {earned.map((badge, index) => <BadgeCard key={badge.code} badge={badge} index={index} />)}
          {showLocked && locked.map((badge, index) => <BadgeCard key={badge.code} badge={badge} index={earned.length + index} />)}
        </ul>
      )}
    </section>
  );
}
