import api from './api';

export const getAnalyticsOverview = async (params = {}) => {
  const { data } = await api.get('/analytics/overview', { params });
  return data.data;
};

export const getMonthlyAnalytics = async (year) => {
  const { data } = await api.get('/analytics/monthly', { params: { year } });
  return data.data;
};

export const getCategoryAnalytics = async (params = {}) => {
  const { data } = await api.get('/analytics/categories', { params });
  return data.data;
};
