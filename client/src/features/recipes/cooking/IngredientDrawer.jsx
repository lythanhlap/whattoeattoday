import { useEffect, useRef, useState } from 'react';
import { localizeText as __translateUiText, localizeValue as __translateUiValue } from '../../../lib/locale.js';
import { Icon } from '../../../components/Icon.jsx';
import { scaleQuantity } from '../../../utils/quantity.js';

export function IngredientDrawer({ open, onClose, recipe, servings, servingFactor = 1, initialSection = 'ingredients' }) {
  const dialogRef = useRef(null);
  const headingRef = useRef(null);
  const tipsRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const [checked, setChecked] = useState(() => new Set());
  const ingredients = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];
  const notes = [
    recipe?.tips ? { icon: 'sparkles', title: 'Mẹo nấu ăn', body: recipe.tips } : null,
    recipe?.substitutions ? { icon: 'leaf', title: 'Gợi ý thay thế', body: recipe.substitutions } : null,
    recipe?.storageInstructions ? { icon: 'book', title: 'Bảo quản', body: recipe.storageInstructions } : null,
  ].filter(Boolean);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Land screen readers on the title instead of the close button.
      headingRef.current?.focus({ preventScroll: true });
      if (initialSection === 'tips') {
        scrollTimerRef.current = window.setTimeout(() => {
          tipsRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }, 80);
      }
    } else if (!open && dialog.open) {
      dialog.close();
    }
    return () => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    };
  }, [open, initialSection]);

  useEffect(() => () => {
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
  }, []);

  const toggle = (id) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className="cook-drawer"
      aria-labelledby="cook-drawer-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === dialogRef.current) onClose(); }}
    >
      <div className="cook-drawer-inner">
        <header className="cook-drawer-head">
          <div>
            <p className="cook-start-eyebrow"><Icon name="utensils" size={14} />{__translateUiText("Trong bếp")}</p>
            <h2 id="cook-drawer-title" tabIndex={-1} ref={headingRef}>{__translateUiText("Nguyên liệu & mẹo")}</h2>
            {(servings || recipe?.servings) ? (
              <p>{__translateUiValue(servings || recipe.servings)} {__translateUiText("phần")}</p>
            ) : null}
          </div>
          <button className="cook-icon-button" type="button" onClick={onClose} aria-label={__translateUiText("Đóng")}>
            <Icon name="close" size={20} />
          </button>
        </header>

        <div className="cook-drawer-body">
          <section aria-labelledby="cook-drawer-ingredients">
            <h3 id="cook-drawer-ingredients">{__translateUiText("Nguyên liệu")}</h3>
            {ingredients.length ? (
              <ul className="cook-ingredient-list">
                {ingredients.map((ingredient) => {
                  const amount = [scaleQuantity(ingredient.quantity, servingFactor), ingredient.unit]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <li key={ingredient.id}>
                      <label className={checked.has(ingredient.id) ? 'cook-ingredient is-checked' : 'cook-ingredient'}>
                        <input
                          type="checkbox"
                          checked={checked.has(ingredient.id)}
                          onChange={() => toggle(ingredient.id)}
                        />
                        <span className="cook-ingredient-name">
                          {__translateUiValue(ingredient.displayName)}
                          {ingredient.isOptional ? <small>{__translateUiText("Tùy chọn")}</small> : null}
                        </span>
                        <span className="cook-ingredient-amount">
                          {__translateUiValue(amount || 'Vừa đủ')}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="cook-drawer-empty">{__translateUiText("Công thức chưa có nguyên liệu.")}</p>
            )}
          </section>

          {notes.length ? (
            <section ref={tipsRef} className="cook-drawer-notes" aria-labelledby="cook-drawer-tips">
              <h3 id="cook-drawer-tips">{__translateUiText("Mẹo và ghi chú")}</h3>
              <div className="cook-note-list">
                {notes.map((note) => (
                  <article key={note.title}>
                    <span aria-hidden="true"><Icon name={note.icon} size={17} /></span>
                    <div>
                      <h4>{__translateUiText(note.title)}</h4>
                      <p>{__translateUiValue(note.body)}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
