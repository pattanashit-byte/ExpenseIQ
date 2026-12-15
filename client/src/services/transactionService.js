import api from './api';

export const getTransactions = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await api.get('/transactions', { params: cleanParams });
  return data.data;
};

export const getTransactionById = async (id) => {
  const { data } = await api.get(`/transactions/${id}`);
  return data.data.transaction;
};

export const createTransaction = async (payload) => {
  const { data } = await api.post('/transactions', payload);
  return data.data.transaction;
};

export const updateTransaction = async (id, payload) => {
  const { data } = await api.put(`/transactions/${id}`, payload);
  return data.data.transaction;
};

export const deleteTransaction = async (id) => {
  const { data } = await api.delete(`/transactions/${id}`);
  return data.data;
};
