// Web Frontend API Client - calls backend at VITE_API_URL
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

let token = localStorage.getItem('authToken');

export const setToken = (newToken) => {
  token = newToken;
  if (newToken) {
    localStorage.setItem('authToken', newToken);
  } else {
    localStorage.removeItem('authToken');
  }
};

const apiCall = async (endpoint, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.message || error.error?.code || error.error || `HTTP ${response.status}`);
  }

  const result = await response.json();
  return result && result.success && 'data' in result ? result.data : result;
};

// Auth
export const authLogin = (phone, password) =>
  apiCall('/auth/login', { method: 'POST', body: JSON.stringify({ phone, password }) });

export const authRegister = (firstName, lastName, phone, password, role = 'admin') =>
  apiCall('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ firstName, lastName, phone, password, role })
  });

// Admin Reports
export const getReports = () => apiCall('/admin/reports');

export const getReportDetail = (reportId) => apiCall(`/admin/reports/${reportId}`);

export const approveReport = (reportId) =>
  apiCall('/admin/reports/approve', { method: 'POST', body: JSON.stringify({ reportId }) });

export const rejectReport = (reportId, reason) =>
  apiCall('/admin/reports/reject', { method: 'POST', body: JSON.stringify({ reportId, reason }) });

// Dispatch
export const dispatchReport = (reportId, agencies) =>
  apiCall('/admin/dispatch', {
    method: 'POST',
    body: JSON.stringify({ reportId, agencies })
  });

// Profile
export const getUserProfile = () => apiCall('/users/me');

export const updateUserProfile = (data) =>
  apiCall('/users/me', { method: 'PUT', body: JSON.stringify(data) });
