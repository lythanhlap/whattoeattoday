import { useMemo } from 'react';
import { localizeText as __translateUiText, localizeValue as __translateUiValue, useLocale } from '../lib/locale.js';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.jsx';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { buildWebPageJsonLd } from '../utils/seo.js';

// Mirrors BUSINESS_REQUIREMENTS.md §19 (content rules) and §18 (report reasons and actions).
const RULES = [
  {
    icon: 'chef',
    title: 'Nội dung về nấu ăn',
    items: [
      'Công thức phải liên quan đến nấu ăn hoặc thực phẩm.',
      'Bình luận phải liên quan đến công thức đang xem.',
    ],
  },
  {
    icon: 'image',
    title: 'Ảnh thật, đúng món',
    items: [
      'Ảnh đại diện phải thể hiện món ăn hoặc nội dung liên quan.',
      'Không dùng ảnh gây hiểu lầm nghiêm trọng về thành phẩm.',
      'Ảnh đã nấu (cooksnap) phải là món bạn đã thực sự làm.',
    ],
  },
  {
    icon: 'pen',
    title: 'Tôn trọng bản quyền',
    items: [
      'Bạn phải có quyền sử dụng hình ảnh và nội dung mình đăng.',
      'Không đăng lại nguyên văn công thức của người khác khi chưa được phép; hãy ghi rõ nguồn khi tham khảo.',
    ],
  },
  {
    icon: 'users',
    title: 'Cư xử tử tế',
    items: [
      'Không spam, lừa đảo hoặc quảng cáo trá hình.',
      'Không quấy rối, công kích cá nhân hay xúc phạm người khác.',
      'Không chia sẻ nội dung nguy hiểm hoặc mẹo gây hại cho sức khỏe.',
    ],
  },
];

const REPORT_REASONS = [
  'Spam',
  'Sao chép nội dung',
  'Hình ảnh không liên quan',
  'Nội dung nguy hiểm hoặc gây hiểu lầm',
  'Quấy rối hoặc công kích',
  'Vi phạm bản quyền',
  'Nội dung không liên quan đến nấu ăn',
  'Vi phạm quy tắc cộng đồng khác',
];

const OUTCOMES = [
  'Báo cáo không có cơ sở sẽ được bỏ qua.',
  'Nội dung vi phạm bị ẩn khỏi tìm kiếm, feed và trang chủ; dữ liệu vẫn được giữ để đối chiếu và có thể khôi phục.',
  'Tài khoản vi phạm có thể bị cảnh báo, khóa tạm thời (1–30 ngày) hoặc khóa vĩnh viễn.',
  'Mọi thao tác xử lý đều được ghi lại kèm người xử lý và thời điểm.',
];

export function CommunityRulesPage() {
  const { locale } = useLocale();
  const rulesDescription = 'Những quy tắc giúp Bếp Nhà là nơi chia sẻ công thức an toàn, tử tế và đáng tin cậy.';
  const rulesJsonLd = useMemo(
    () => buildWebPageJsonLd({
      origin: window.location.origin,
      path: '/quy-tac-cong-dong',
      name: 'Quy tắc cộng đồng | Bếp Nhà',
      description: rulesDescription,
      locale,
      breadcrumbs: [
        { name: 'Trang chủ', path: '/' },
        { name: 'Quy tắc cộng đồng', path: '/quy-tac-cong-dong' },
      ],
    }),
    [locale],
  );

  useDocumentMeta({
    title: 'Quy tắc cộng đồng | Bếp Nhà',
    description: rulesDescription,
    keywords: 'quy tắc cộng đồng Bếp Nhà, hướng dẫn đăng công thức, bản quyền ảnh món ăn',
    url: `${window.location.origin}/quy-tac-cong-dong`,
    jsonLd: rulesJsonLd,
  });

  return (
    <section className="rules-page">
      <p className="eyebrow">{__translateUiText("Cộng đồng Bếp Nhà")}</p>
      <h1>{__translateUiText("Quy tắc cộng đồng")}</h1>
      <p className="lead">{__translateUiText("Bếp Nhà là nơi mọi người chia sẻ món nhà làm. Vài quy tắc dưới đây giúp mỗi công thức, ảnh và bình luận đều đáng tin và dễ chịu cho người đọc.")}</p>

      <div className="rules-grid">
        {RULES.map((rule) => (
          <article className="rules-card" key={rule.title}>
            <span className="rules-icon" aria-hidden="true"><Icon name={rule.icon} size={22} /></span>
            <h2>{__translateUiValue((rule.title))}</h2>
            <ul>
              {rule.items.map((item) => <li key={item}>{__translateUiValue((item))}</li>)}
            </ul>
          </article>
        ))}
      </div>

      <div className="rules-columns">
        <section aria-labelledby="rules-report-title">
          <h2 id="rules-report-title">{__translateUiText("Khi thấy nội dung vi phạm")}</h2>
          <p>{__translateUiText("Mở mục “Báo cáo” trên công thức, ảnh đã nấu hoặc bình luận, chọn lý do và mô tả thêm nếu cần. Bạn cần đăng nhập để gửi báo cáo.")}</p>
          <ul className="rules-tags">
            {REPORT_REASONS.map((reason) => <li key={reason}>{__translateUiValue((reason))}</li>)}
          </ul>
        </section>
        <section aria-labelledby="rules-outcome-title">
          <h2 id="rules-outcome-title">{__translateUiText("Cách đội ngũ kiểm duyệt xử lý")}</h2>
          <ul>
            {OUTCOMES.map((outcome) => <li key={outcome}>{__translateUiValue((outcome))}</li>)}
          </ul>
        </section>
      </div>

      <p className="rules-cta">
        <Link className="primary-button" to="/cong-thuc-moi">{__translateUiText("Chia sẻ công thức")}</Link>
        <Link className="secondary-button" to="/cong-thuc">{__translateUiText("Khám phá công thức")}</Link>
      </p>
    </section>
  );
}
