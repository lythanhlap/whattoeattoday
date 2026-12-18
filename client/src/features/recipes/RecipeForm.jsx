import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../lib/locale.js';
import { useState } from 'react';
import { uploadImageToCloudinary } from '../../services/apiClient.js';
import { optimizedImageUrl } from '../../utils/image.js';

const blankIngredient = { displayName: '', quantity: '', unit: '', note: '' };
const blankStep = { instruction: '', durationMinutes: '' };

function initialValues(recipe) {
  return {
    title: recipe?.title || '', description: recipe?.description || '', coverImageId: recipe?.coverImageId || '',
    prepTimeMinutes: recipe?.prepTimeMinutes ?? '', cookTimeMinutes: recipe?.cookTimeMinutes ?? '',
    totalTimeMinutes: recipe?.totalTimeMinutes ?? '', servings: recipe?.servings ?? '',
    difficulty: recipe?.difficulty || 'EASY', visibility: recipe?.visibility || 'PRIVATE', categoryId: recipe?.categoryId || '', tagIds: recipe?.tags?.map((item) => item.tagId) || [],
    imageIds: recipe?.images?.map((image) => image.mediaAssetId) || [],
    tips: recipe?.tips || '', substitutions: recipe?.substitutions || '', storageInstructions: recipe?.storageInstructions || '',
    ingredients: recipe?.ingredients?.length ? recipe.ingredients.map(({ displayName, quantity = '', unit = '', note = '' }) => ({ displayName, quantity, unit, note })) : [{ ...blankIngredient }],
    steps: recipe?.steps?.length ? recipe.steps.map(({ instruction, durationMinutes = '' }) => ({ instruction, durationMinutes })) : [{ ...blankStep }],
  };
}

function numberOrNull(value) { return value === '' || value === null || value === undefined ? null : Number(value); }

function buildPayload(values, visibility = values.visibility) {
  return {
    ...values,
    visibility,
    title: values.title.trim(),
    description: values.description.trim() || null,
    coverImageId: values.coverImageId.trim() || null,
    prepTimeMinutes: numberOrNull(values.prepTimeMinutes),
    cookTimeMinutes: numberOrNull(values.cookTimeMinutes),
    totalTimeMinutes: numberOrNull(values.totalTimeMinutes),
    servings: numberOrNull(values.servings),
    ingredients: values.ingredients.filter((item) => item.displayName.trim()).map((item) => ({ ...item, displayName: item.displayName.trim() })),
    steps: values.steps.filter((item) => item.instruction.trim()).map((item) => ({ ...item, instruction: item.instruction.trim(), durationMinutes: numberOrNull(item.durationMinutes) })),
    imageIds: values.imageIds,
  };
}

export function RecipeForm({ recipe, categories = [], tags = [], isSubmitting, serverError, onSubmit, accessToken }) {
  const [values, setValues] = useState(() => initialValues(recipe));
  const [errors, setErrors] = useState({});
  const [coverPreview, setCoverPreview] = useState(recipe?.coverImage?.secureUrl || '');
  const [coverState, setCoverState] = useState({ status: 'idle', error: null });
  const [gallery, setGallery] = useState(() => (recipe?.images || []).map((image) => ({ id: image.mediaAssetId, url: image.mediaAsset?.secureUrl || '' })));
  const [galleryState, setGalleryState] = useState({ status: 'idle', error: null });
  const update = (field, value) => setValues((current) => ({ ...current, [field]: value }));
  const updateList = (field, index, key, value) => setValues((current) => ({ ...current, [field]: current[field].map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item) }));
  const toggleTag = (tagId) => setValues((current) => ({
    ...current,
    tagIds: current.tagIds.includes(tagId) ? current.tagIds.filter((id) => id !== tagId) : [...current.tagIds, tagId],
  }));

  const uploadCover = async (file) => {
    if (!file) return;
    if (!accessToken) { setCoverState({ status: 'error', error: new Error('Hãy đăng nhập lại để upload ảnh.') }); return; }
    setCoverState({ status: 'uploading', error: null });
    const localPreview = URL.createObjectURL(file);
    setCoverPreview(localPreview);
    try {
      const uploaded = await uploadImageToCloudinary(file, accessToken, 'recipe');
      setValues((current) => ({ ...current, coverImageId: uploaded.mediaAssetId }));
      setCoverPreview(uploaded.secure_url);
      setCoverState({ status: 'success', error: null });
    } catch (error) {
      setCoverState({ status: 'error', error });
    } finally {
      URL.revokeObjectURL(localPreview);
    }
  };

  const addGalleryFiles = async (files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    if (!accessToken) { setGalleryState({ status: 'error', error: new Error('Hãy đăng nhập lại để upload ảnh.') }); return; }
    const remaining = 6 - values.imageIds.length;
    if (remaining <= 0) { setGalleryState({ status: 'error', error: new Error('Chỉ được thêm tối đa 6 ảnh bổ sung.') }); return; }
    setGalleryState({ status: 'uploading', error: null });
    try {
      for (const file of selected.slice(0, remaining)) {
        const uploaded = await uploadImageToCloudinary(file, accessToken, 'recipe');
        setValues((current) => ({ ...current, imageIds: [...current.imageIds, uploaded.mediaAssetId] }));
        setGallery((current) => [...current, { id: uploaded.mediaAssetId, url: uploaded.secure_url }]);
      }
      setGalleryState({ status: 'success', error: null });
    } catch (error) {
      setGalleryState({ status: 'error', error });
    }
  };

  const removeGalleryImage = (mediaAssetId) => {
    setGallery((current) => current.filter((image) => image.id !== mediaAssetId));
    setValues((current) => ({ ...current, imageIds: current.imageIds.filter((id) => id !== mediaAssetId) }));
  };

  const validate = () => {    const nextErrors = {};
    if (values.title.trim().length < 3) nextErrors.title = 'Tiêu đề cần ít nhất 3 ký tự.';
    if (!values.ingredients.some((item) => item.displayName.trim())) nextErrors.ingredients = 'Cần ít nhất một nguyên liệu.';
    if (!values.steps.some((item) => item.instruction.trim())) nextErrors.steps = 'Cần ít nhất một bước thực hiện.';
    if (values.servings !== '' && Number(values.servings) <= 0) nextErrors.servings = 'Khẩu phần phải lớn hơn 0.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submit = (event) => {
    event.preventDefault();
    if (!validate()) return;
    onSubmit(buildPayload(values), false);
  };

  return (
    <form className="recipe-form" onSubmit={submit}>
      {serverError && <p className="form-error">{__translateUiValue((serverError.message))}</p>}
      <label>{__translateUiText("Tiêu đề *")}<input value={values.title} onChange={(event) => update('title', event.target.value)} />{errors.title && <span className="field-error">{__translateUiValue((errors.title))}</span>}</label>
      <label>{__translateUiText("Mô tả")}<textarea rows="3" value={values.description} onChange={(event) => update('description', event.target.value)} /></label>

      <fieldset className="cover-fieldset">
        <legend>{__translateUiText("Ảnh đại diện món ăn")}</legend>
        {coverPreview && <img className="cover-preview" src={coverPreview} alt={__translateUiText("Xem trước ảnh đại diện công thức")} />}
        <label>{__translateUiText("\n          Upload ảnh JPG, PNG hoặc WEBP\n          ")}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadCover(event.target.files?.[0])} />
        </label>
        {coverState.status === 'uploading' && <p className="field-hint" role="status">{__translateUiText("Đang upload ảnh...")}</p>}
        {coverState.error && <p className="field-error">{__translateUiValue((coverState.error.message))}</p>}
        <label>{__translateUiText("\n          Hoặc ID ảnh đã upload\n          ")}<input value={values.coverImageId} onChange={(event) => update('coverImageId', event.target.value)} placeholder={__translateUiText("UUID từ media storage")} />
        </label>
        <span className="field-hint">{__translateUiText("Cần ảnh đại diện trước khi gửi xuất bản. Ảnh phải thuộc tài khoản của bạn.")}</span>
      </fieldset>

      <fieldset className="gallery-fieldset">
        <legend>{__translateUiText("Ảnh bổ sung (tối đa 6)")}</legend>
        {gallery.length > 0 && (
          <ul className="gallery-editor-list">
            {gallery.map((image) => (
              <li key={image.id}>
                {image.url && <img src={optimizedImageUrl(image.url, { width: 240, height: 180 })} alt={__translateUiText("Ảnh bổ sung đã chọn")} width="240" height="180" />}
                <button className="icon-button" type="button" aria-label={__translateUiText("Xóa ảnh bổ sung")} onClick={() => removeGalleryImage(image.id)}>{__translateUiText("×")}</button>
              </li>
            ))}
          </ul>
        )}
        <label>{__translateUiText("\n          Thêm ảnh JPG, PNG hoặc WEBP\n          ")}<input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={values.imageIds.length >= 6}
            onChange={(event) => { addGalleryFiles(event.target.files); event.target.value = ''; }}
          />
        </label>
        {galleryState.status === 'uploading' && <p className="field-hint" role="status">{__translateUiText("Đang upload ảnh...")}</p>}
        {galleryState.error && <p className="field-error">{__translateUiValue((galleryState.error.message))}</p>}
        <span className="field-hint">{__translateUiText("Ảnh bổ sung là tùy chọn, hiển thị trong thư viện ảnh của công thức.")}</span>
      </fieldset>

      <div className="form-grid">
        <label>{__translateUiText("Chuẩn bị (phút)")}<input type="number" min="0" value={values.prepTimeMinutes} onChange={(event) => update('prepTimeMinutes', event.target.value)} /></label>
        <label>{__translateUiText("Nấu (phút)")}<input type="number" min="0" value={values.cookTimeMinutes} onChange={(event) => update('cookTimeMinutes', event.target.value)} /></label>
        <label>{__translateUiText("Tổng thời gian")}<input type="number" min="0" value={values.totalTimeMinutes} onChange={(event) => update('totalTimeMinutes', event.target.value)} /></label>
        <label>{__translateUiText("Khẩu phần")}<input type="number" min="1" value={values.servings} onChange={(event) => update('servings', event.target.value)} />{errors.servings && <span className="field-error">{__translateUiValue((errors.servings))}</span>}</label>
      </div>
      <div className="form-grid">
        <label>{__translateUiText("Độ khó")}<select value={values.difficulty} onChange={(event) => update('difficulty', event.target.value)}><option value="EASY">{__translateUiText("Dễ")}</option><option value="MEDIUM">{__translateUiText("Trung bình")}</option><option value="HARD">{__translateUiText("Khó")}</option></select></label>
        <label>{__translateUiText("Hiển thị")}<select value={values.visibility} onChange={(event) => update('visibility', event.target.value)}><option value="PRIVATE">{__translateUiText("Riêng tư")}</option><option value="PUBLIC">{__translateUiText("Công khai")}</option><option value="UNLISTED">{__translateUiText("Không liệt kê")}</option></select></label>
        <label>{__translateUiText("Danh mục")}<select value={values.categoryId || ''} onChange={(event) => update('categoryId', event.target.value || null)}><option value="">{__translateUiText("Chọn danh mục")}</option>{categories.map((category) => <option key={category.id} value={category.id}>{__translateUiValue((category.name))}</option>)}</select></label>
      </div>

      <fieldset>
        <legend>{__translateUiText("Thẻ")}</legend>
        <div className="tag-choices">
          {tags.length === 0 && <p className="field-hint">{__translateUiText("Chưa có tag nào.")}</p>}
          {tags.map((tag) => (
            <label className="filter-check" key={tag.id}>
              <input type="checkbox" checked={values.tagIds.includes(tag.id)} onChange={() => toggleTag(tag.id)} /> {__translateUiValue((tag.name))}
            </label>
          ))}
        </div>
      </fieldset>

      <label>{__translateUiText("Mẹo nấu ăn")}<textarea rows="2" maxLength="3000" value={values.tips} onChange={(event) => update('tips', event.target.value)} /></label>
      <label>{__translateUiText("Gợi ý thay thế nguyên liệu")}<textarea rows="2" maxLength="3000" value={values.substitutions} onChange={(event) => update('substitutions', event.target.value)} /></label>
      <label>{__translateUiText("Hướng dẫn bảo quản")}<textarea rows="2" maxLength="2000" value={values.storageInstructions} onChange={(event) => update('storageInstructions', event.target.value)} /></label>

      <fieldset>
        <legend>{__translateUiText("Nguyên liệu")}</legend>
        {errors.ingredients && <p className="field-error">{__translateUiValue((errors.ingredients))}</p>}
        {values.ingredients.map((item, index) => (
          <div className="dynamic-row" key={`ingredient-${index}`}>
            <input aria-label={__translateUiValue((`Tên nguyên liệu ${index + 1}`))} placeholder={__translateUiText("Tên nguyên liệu")} value={item.displayName} onChange={(event) => updateList('ingredients', index, 'displayName', event.target.value)} />
            <input aria-label={__translateUiText("Định lượng")} placeholder={__translateUiText("Số lượng")} value={item.quantity} onChange={(event) => updateList('ingredients', index, 'quantity', event.target.value)} />
            <input aria-label={__translateUiText("Đơn vị")} placeholder={__translateUiText("Đơn vị")} value={item.unit} onChange={(event) => updateList('ingredients', index, 'unit', event.target.value)} />
            <button className="icon-button" type="button" aria-label={__translateUiText("Xóa nguyên liệu")} onClick={() => update('ingredients', values.ingredients.filter((_, itemIndex) => itemIndex !== index))}>{__translateUiText("×")}</button>
          </div>
        ))}
        <button className="text-button" type="button" onClick={() => update('ingredients', [...values.ingredients, { ...blankIngredient }])}>{__translateUiText("+ Thêm nguyên liệu")}</button>
      </fieldset>

      <fieldset>
        <legend>{__translateUiText("Các bước")}</legend>
        {errors.steps && <p className="field-error">{__translateUiValue((errors.steps))}</p>}
        {values.steps.map((item, index) => (
          <div className="step-row" key={`step-${index}`}>
            <span>{__translateUiValue((index + 1))}</span>
            <textarea aria-label={__translateUiValue((`Bước ${index + 1}`))} placeholder={__translateUiText("Mô tả cách thực hiện")} rows="2" value={item.instruction} onChange={(event) => updateList('steps', index, 'instruction', event.target.value)} />
            <button className="icon-button" type="button" aria-label={__translateUiText("Xóa bước")} onClick={() => update('steps', values.steps.filter((_, itemIndex) => itemIndex !== index))}>{__translateUiText("×")}</button>
          </div>
        ))}
        <button className="text-button" type="button" onClick={() => update('steps', [...values.steps, { ...blankStep }])}>{__translateUiText("+ Thêm bước")}</button>
      </fieldset>

      <div className="form-actions">
        <button className="secondary-button" type="submit" disabled={isSubmitting}>{__translateUiText("Lưu bản nháp")}</button>
        <button className="primary-button" type="button" disabled={isSubmitting || coverState.status === 'uploading'} onClick={() => { if (validate()) onSubmit(buildPayload(values, 'PUBLIC'), true); }}>
          {__translateUiValue((isSubmitting ? 'Đang gửi...' : 'Lưu và gửi duyệt'))}
        </button>
      </div>
    </form>
  );
}
