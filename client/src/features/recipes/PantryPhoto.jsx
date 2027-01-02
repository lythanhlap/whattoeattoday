import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { localizeText as t } from '../../lib/locale.js';
import { recipeFinderApi } from '../../services/apiClient.js';
import { reviewPantryPhotoItems } from '../../utils/pantry.js';
import { preparePantryPhoto } from '../../utils/pantryPhoto.js';

const PHOTO_ERRORS = {
  PANTRY_PHOTO_SOURCE_SIZE: 'Ảnh gốc vượt quá 15 MiB. Hãy chọn ảnh nhỏ hơn.',
  PANTRY_PHOTO_OUTPUT_SIZE: 'Không thể thu nhỏ ảnh. Hãy chọn ảnh khác.',
  PANTRY_IMAGE_FORMAT: 'Không thể đọc ảnh. Hãy thử ảnh JPG, PNG hoặc WebP.',
  PANTRY_IMAGE_INVALID: 'Không thể đọc ảnh. Hãy thử ảnh JPG, PNG hoặc WebP.',
  PANTRY_IMAGE_TOO_LARGE: 'Không thể thu nhỏ ảnh. Hãy chọn ảnh khác.',
  RATE_LIMITED: 'Bạn đã gửi nhiều ảnh. Hãy thử lại sau vài phút.',
  PANTRY_IMAGE_DAILY_LIMIT: 'Đã hết lượt phân tích ảnh hôm nay. Bạn có thể nhập nguyên liệu bên dưới.',
};

export function PantryPhoto({ items, onApply }) {
  const [enabled, setEnabled] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const camera = useRef(null);
  const picker = useRef(null);
  const operation = useRef(null);
  const previewUrl = useRef(null);
  const reviewHeading = useRef(null);
  const baseId = useId();
  const busy = status === 'preparing' || status === 'analyzing';
  const review = reviewPantryPhotoItems(items, suggestions.map(({ name }) => name));

  useEffect(() => {
    const request = new AbortController();
    recipeFinderApi.pantryAnalysisCapabilities(request.signal)
      .then(({ enabled: available }) => { if (!request.signal.aborted) setEnabled(available === true); })
      .catch(() => {});
    return () => {
      request.abort();
      operation.current?.abort();
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    };
  }, []);

  useEffect(() => {
    if (status === 'review') reviewHeading.current?.focus();
  }, [status]);

  function clearPhoto() {
    operation.current?.abort();
    operation.current = null;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPhoto(null);
    setSuggestions([]);
    setMessage('');
    setStatus('idle');
  }

  async function selectPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    clearPhoto();
    const request = new AbortController();
    operation.current = request;
    setStatus('preparing');
    try {
      const image = await preparePantryPhoto(file);
      if (request.signal.aborted) return;
      previewUrl.current = URL.createObjectURL(image);
      setPhoto({ image, url: previewUrl.current });
      setStatus('ready');
    } catch (error) {
      if (request.signal.aborted) return;
      setMessage(PHOTO_ERRORS[error.message] || PHOTO_ERRORS.PANTRY_IMAGE_FORMAT);
      setStatus('error');
    } finally {
      if (operation.current === request) operation.current = null;
    }
  }

  async function analyzePhoto() {
    if (!photo || operation.current) return;
    const request = new AbortController();
    operation.current = request;
    setStatus('analyzing');
    setMessage('');
    try {
      const result = await recipeFinderApi.analyzePantryImage(photo.image, request.signal);
      if (request.signal.aborted) return;
      setSuggestions(result.items.map((name, id) => ({ name, id })));
      setStatus(result.items.length ? 'review' : 'empty');
    } catch (error) {
      if (request.signal.aborted) return;
      setMessage(PHOTO_ERRORS[error.code] || 'Chưa thể phân tích ảnh. Hãy thử lại hoặc nhập nguyên liệu bên dưới.');
      setStatus('error');
    } finally {
      if (operation.current === request) operation.current = null;
    }
  }

  const invalidName = 'Tên nguyên liệu cần từ 2 đến 50 ký tự và không chứa dấu phẩy.';
  const inputs = { type: 'file', accept: 'image/*', hidden: true, onChange: selectPhoto };

  if (!enabled) return null;

  return (
    <section className="pantry-photo" aria-labelledby={`${baseId}-title`}>
      <h2 id={`${baseId}-title`}>{t('Nhận diện nguyên liệu từ ảnh')}</h2>
      <input {...inputs} ref={camera} capture="environment" aria-label={t('Chụp ảnh')} />
      <input {...inputs} ref={picker} aria-label={t('Chọn ảnh')} />
      <div className="pantry-photo-actions">
        <button className="secondary-button" type="button" onClick={() => camera.current?.click()}>
          <Icon name="camera" size={17} /> {t('Chụp ảnh')}
        </button>
        <button className="secondary-button" type="button" onClick={() => picker.current?.click()}>
          <Icon name="image" size={17} /> {t('Chọn ảnh')}
        </button>
        {(photo || busy) && (
          <button className="secondary-button" type="button" onClick={clearPhoto}>{t('Bỏ ảnh')}</button>
        )}
      </div>
      {photo && <img className="pantry-photo-preview" src={photo.url} alt={t('Ảnh nguyên liệu đã chọn')} />}
      <div role="status" aria-live="polite">
        {status === 'preparing' && <p>{t('Đang chuẩn bị ảnh…')}</p>}
        {status === 'analyzing' && <p>{t('Đang nhận diện nguyên liệu…')}</p>}
        {status === 'empty' && <p>{t('Chưa nhận diện được nguyên liệu. Hãy thử ảnh rõ hơn hoặc nhập bên dưới.')}</p>}
      </div>
      {message && <p className="pantry-notice" role="alert">{t(message)}</p>}

      {photo && status !== 'review' && (
        <>
          <p id={`${baseId}-consent`}>{t('Khi bạn bấm phân tích, ảnh sẽ được gửi đến OpenAI để nhận diện nguyên liệu.')}</p>
          <button className="primary-button" type="button" disabled={busy} aria-describedby={`${baseId}-consent`} onClick={analyzePhoto}>
            {t(status === 'error' ? 'Thử lại' : 'Phân tích ảnh')}
          </button>
        </>
      )}
      {status === 'review' && (
        <div className="pantry-photo-review">
          <h3 ref={reviewHeading} tabIndex={-1}>{t('Kiểm tra nguyên liệu nhận diện được')}</h3>
          <p>{t('Sửa tên hoặc bỏ mục sai trước khi tìm món.')}</p>
          <ul>
            {suggestions.map(({ name, id }, index) => (
              <li key={id}>
                <input
                  aria-label={`${t('Nguyên liệu nhận diện được')} ${index + 1}`}
                  aria-invalid={review.invalid[index] || undefined}
                  aria-describedby={review.invalid[index] ? `${baseId}-invalid` : undefined}
                  maxLength={50}
                  value={name}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSuggestions((current) => current.map((item) => item.id === id ? { ...item, name: value } : item));
                  }}
                />
                <button
                  className="secondary-button"
                  type="button"
                  aria-label={`${t('Bỏ nguyên liệu')} ${name || index + 1}`}
                  onClick={() => setSuggestions((current) => current.filter((item) => item.id !== id))}
                >
                  <Icon name="close" size={15} />
                </button>
              </li>
            ))}
          </ul>
          {review.invalid.some(Boolean) && <p id={`${baseId}-invalid`} role="status">{t(invalidName)}</p>}
          {review.overflow && <p role="status">{t('Số chỗ còn lại trong danh sách nguyên liệu')}{' · '}{review.available}</p>}
          {!review.overflow && !review.added && (
            <p role="status">{t(suggestions.length ? 'Các nguyên liệu hợp lệ đã có trong danh sách.' : 'Bạn đã bỏ tất cả nguyên liệu từ ảnh.')}</p>
          )}
          <button
            className="primary-button"
            type="button"
            disabled={!review.added || review.overflow || review.invalid.some(Boolean)}
            onClick={() => { onApply(review.items); clearPhoto(); }}
          >
            {t('Thêm và tìm món')}
          </button>
        </div>
      )}
    </section>
  );
}
