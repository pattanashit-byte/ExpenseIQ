import api from './api';

export const getMonthlyReport = async ({ month, year }) => {
  const { data } = await api.get('/reports/monthly', {
    params: { month, year },
  });
  return data.data;
};

export const getYearlyReport = async (year) => {
  const { data } = await api.get('/reports/yearly', {
    params: { year },
  });
  return data.data;
};

export const downloadReportCsv = async ({ type, month, year }) => {
  const response = await api.get('/reports/export', {
    params: { type, month, year },
    responseType: 'blob',
  });

  const suffix =
    type === 'yearly' ? `${year}` : `${year}-${String(month).padStart(2, '0')}`;
  const filename = `expenseiq-report-${suffix}.csv`;

  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);

  return filename;
};
