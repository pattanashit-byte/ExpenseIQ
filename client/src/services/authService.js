import api from './api';

export const registerUser = async (payload) => {
  const { data } = await api.post('/auth/register', payload);
  return data.data;
};

export const loginUser = async (payload) => {
  const { data } = await api.post('/auth/login', payload);
  return data.data;
};

export const sendLoginOtp = async (mobileNumber) => {
  const { data } = await api.post('/auth/send-otp', { mobileNumber });
  return data;
};

export const verifyLoginOtp = async ({ mobileNumber, otp }) => {
  const { data } = await api.post('/auth/verify-otp', { mobileNumber, otp });
  return data.data;
};

export const fetchCurrentUser = async () => {
  const { data } = await api.get('/auth/me');
  return data.data.user;
};
