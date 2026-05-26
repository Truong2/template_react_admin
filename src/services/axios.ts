import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios';
import { ROUTE_URL } from 'routes';

import useAuthenticationStore from 'store/authentication/useAuthenticationStore';

axios.defaults.baseURL = import.meta.env.VITE_API_URL;
export const API_ROOT = import.meta.env.VITE_API_URL;

// Manage refresh token state
let isRefreshing = false;
type QueueItem = { resolve: (value: unknown) => void; reject: (reason?: any) => void };
let failedQueue: QueueItem[] = [];

/**
 * Process queue of failed requests due to 401 error
 */
function processQueue(error: any | null, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });

  failedQueue = [];
}

axios.interceptors.request.use(
  function (axios_config: any) {
    const token = useAuthenticationStore.getState().authenticationToken;

    axios_config.headers.Authorization = `Bearer ${token}`;
    return axios_config;
  },
  function (error) {
    return Promise.reject(error);
  },
);

/**
 * Handle response and automatically refresh token when needed
 */
axios.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return axios(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;
      try {
        const refreshToken = useAuthenticationStore.getState().refreshToken;
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }
        const { data } = await axios.post(`${API_ROOT}/refresh-token`, { refreshToken });
        const newToken = data.accessToken;
        const newRefreshToken = data.refreshToken;
        useAuthenticationStore.setState((state) => ({
          ...state,
          authenticationToken: newToken,
          refreshToken: newRefreshToken,
        }));
        processQueue(null, newToken);
        return axios(originalRequest);
      } catch (err) {
        useAuthenticationStore.setState((state) => ({
          ...state,
          authenticationToken: null,
          refreshToken: null,
        }));
        processQueue(err, null);
        window.location.href = ROUTE_URL.LOGIN;
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default axios;
