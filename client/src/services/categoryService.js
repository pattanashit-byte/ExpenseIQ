import api from './api';

export async function fetchCategories(type) {
  const params = type ? { type } : {};
  const { data } = await api.get('/categories', { params });
  return data.data;
}

export async function createCustomCategory(payload) {
  const { data } = await api.post('/categories', payload);
  return data.data.category;
}

export async function updateCustomCategory(id, payload) {
  const { data } = await api.put(`/categories/${id}`, payload);
  return data.data.category;
}

export async function deleteCustomCategory(id, reassignTo) {
  const params = reassignTo ? { reassignTo } : {};
  const { data } = await api.delete(`/categories/${id}`, { params });
  return data;
}

export default {
  fetchCategories,
  createCustomCategory,
  updateCustomCategory,
  deleteCustomCategory,
};
