import api from './api';

export const getUserProfile = async () => {
  const { data } = await api.get('/users/profile');
  return data.data;
};

export const updateUserProfile = async (payload) => {
  const { data } = await api.put('/users/profile', payload);
  return data.data.user;
};

export const requestEmailChange = async (newEmail) => {
  const { data } = await api.post('/users/change-email', { newEmail });
  return data.data;
};

export const verifyEmailChange = async (otp) => {
  const { data } = await api.post('/users/verify-email', { otp });
  return data.data.user;
};

export const changeUserPassword = async (payload) => {
  const { data } = await api.put('/users/change-password', payload);
  return data.data;
};

export const requestMobileChange = async (mobileNumber) => {
  const { data } = await api.post('/users/change-mobile', { mobileNumber });
  return data.data;
};

export const verifyMobileChange = async (otp) => {
  const { data } = await api.post('/users/verify-mobile', { otp });
  return data.data.user;
};
