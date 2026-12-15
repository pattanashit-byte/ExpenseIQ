import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  createCustomCategory,
  deleteCustomCategory,
  fetchCategories,
  updateCustomCategory,
} from '../services/categoryService';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../utils/formatters';

const CategoryContext = createContext(null);

function buildFallbackDefaults() {
  const expenses = (EXPENSE_CATEGORIES || []).map((name) => ({
    id: `default:expense:${name.toLowerCase()}`,
    name,
    type: 'expense',
    icon: 'Tag',
    color: '#6366f1',
    isCustom: false,
    usageCount: 0,
  }));
  const income = (INCOME_CATEGORIES || []).map((name) => ({
    id: `default:income:${name.toLowerCase()}`,
    name,
    type: 'income',
    icon: 'Coins',
    color: '#10b981',
    isCustom: false,
    usageCount: 0,
  }));
  return [...expenses, ...income];
}

export function CategoryProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [defaultCategories, setDefaultCategories] = useState(() => buildFallbackDefaults());
  const [customCategories, setCustomCategories] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshCategories = useCallback(async () => {
    if (!user && !isAuthenticated) {
      setCustomCategories([]);
      return;
    }
    setLoading(true);
    try {
      const result = await fetchCategories();
      if (Array.isArray(result?.defaults)) {
        setDefaultCategories(result.defaults);
      }
      if (Array.isArray(result?.custom)) {
        setCustomCategories(result.custom);
      }
    } catch {
      // Keep fallback defaults if offline or unauthenticated
    } finally {
      setLoading(false);
    }
  }, [user, isAuthenticated]);

  useEffect(() => {
    refreshCategories();
  }, [refreshCategories]);

  const categories = useMemo(
    () => [...defaultCategories, ...customCategories],
    [defaultCategories, customCategories]
  );

  const expenseCategoryItems = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const incomeCategoryItems = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories]
  );

  const expenseCategoryNames = useMemo(
    () => expenseCategoryItems.map((c) => c.name),
    [expenseCategoryItems]
  );

  const incomeCategoryNames = useMemo(
    () => incomeCategoryItems.map((c) => c.name),
    [incomeCategoryItems]
  );

  const getCategoryMeta = useCallback(
    (name, type) => {
      const target = String(name || '').trim().toLowerCase();
      const found = categories.find(
        (c) =>
          c.name.toLowerCase() === target && (!type || c.type === type)
      );
      if (found) return found;
      return {
        name: name || 'Other',
        type: type || 'expense',
        icon: 'Tag',
        color: type === 'income' ? '#10b981' : '#6366f1',
        isCustom: false,
      };
    },
    [categories]
  );

  const createCategory = useCallback(async (payload) => {
    const created = await createCustomCategory(payload);
    setCustomCategories((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    );
    return created;
  }, []);

  const updateCategory = useCallback(async (id, payload) => {
    const updated = await updateCustomCategory(id, payload);
    setCustomCategories((prev) =>
      prev
        .map((item) => (item.id === id || item._id === id ? updated : item))
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    return updated;
  }, []);

  const removeCategory = useCallback(async (id, reassignTo) => {
    const res = await deleteCustomCategory(id, reassignTo);
    setCustomCategories((prev) =>
      prev.filter((item) => item.id !== id && item._id !== id)
    );
    return res;
  }, []);

  const value = useMemo(
    () => ({
      categories,
      defaultCategories,
      customCategories,
      expenseCategoryItems,
      incomeCategoryItems,
      expenseCategoryNames,
      incomeCategoryNames,
      loading,
      refreshCategories,
      getCategoryMeta,
      createCategory,
      updateCategory,
      removeCategory,
    }),
    [
      categories,
      defaultCategories,
      customCategories,
      expenseCategoryItems,
      incomeCategoryItems,
      expenseCategoryNames,
      incomeCategoryNames,
      loading,
      refreshCategories,
      getCategoryMeta,
      createCategory,
      updateCategory,
      removeCategory,
    ]
  );

  return (
    <CategoryContext.Provider value={value}>
      {children}
    </CategoryContext.Provider>
  );
}

export function useCategories() {
  const ctx = useContext(CategoryContext);
  if (!ctx) {
    throw new Error('useCategories must be used within a CategoryProvider');
  }
  return ctx;
}

export default CategoryContext;
