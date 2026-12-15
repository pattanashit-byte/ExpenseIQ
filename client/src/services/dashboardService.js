import api from './api';

export const getDashboardSummary = async (params = {}) => {
  const { data } = await api.get('/dashboard/summary', { params });
  return data.data;
};

export const getRecentTransactions = async (limit = 5) => {
  const { data } = await api.get('/dashboard/recent-transactions', {
    params: { limit },
  });
  return data.data.transactions;
};
