import { useMemo, useState } from 'react';
import { useCategories } from '../../context/CategoryContext';
import { CategoryModal } from './CategoryModal';

const CREATE_SENTINEL = '__CREATE_CUSTOM_CATEGORY__';

export function CategorySelect({
  id,
  name = 'category',
  type = 'expense',
  value,
  onChange,
  includeAll = false,
  allLabel = 'All Categories',
  allowCreate = true,
  required = false,
  disabled = false,
  className = '',
}) {
  const { defaultCategories, customCategories } = useCategories();
  const [modalOpen, setModalOpen] = useState(false);

  const filteredDefaults = useMemo(() => {
    if (type === 'all' || !type) return defaultCategories;
    return defaultCategories.filter((c) => c.type === type);
  }, [defaultCategories, type]);

  const filteredCustom = useMemo(() => {
    if (type === 'all' || !type) return customCategories;
    return customCategories.filter((c) => c.type === type);
  }, [customCategories, type]);

  const handleSelectChange = (e) => {
    const nextVal = e.target.value;
    if (nextVal === CREATE_SENTINEL) {
      setModalOpen(true);
      return;
    }
    onChange?.(nextVal);
  };

  return (
    <>
      <select
        id={id}
        name={name}
        value={value}
        onChange={handleSelectChange}
        required={required}
        disabled={disabled}
        className={`glass-input rounded-2xl px-3.5 py-2.5 text-sm ${className}`}
      >
        {includeAll && <option value="">{allLabel}</option>}

        <optgroup label="Default Categories">
          {filteredDefaults.map((cat) => (
            <option key={cat.id} value={cat.name}>
              {cat.name}
            </option>
          ))}
        </optgroup>

        {filteredCustom.length > 0 && (
          <optgroup label="My Custom Categories">
            {filteredCustom.map((cat) => (
              <option key={cat.id || cat._id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </optgroup>
        )}

        {allowCreate && (
          <optgroup label="Actions">
            <option value={CREATE_SENTINEL}>+ Create Custom Category</option>
          </optgroup>
        )}
      </select>

      {allowCreate && (
        <CategoryModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          initialType={type === 'income' ? 'income' : 'expense'}
          onSaved={(created) => {
            if (created?.name) {
              onChange?.(created.name);
            }
          }}
        />
      )}
    </>
  );
}

export default CategorySelect;
