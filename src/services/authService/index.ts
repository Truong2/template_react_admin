import ApiService from 'services/apiService';

class AuthService extends ApiService {
  constructor() {
    super();
  }

  login<T, U = {}>(data: T) {
    return this.post<U>('/auth/admin/login', data);
  }

  forgotPassword<T, U = {}>(data: T) {
    return this.post<U>('/auth/admin/forgot-password', data);
  }

  resendOTP<T, U = {}>(data: T) {
    return this.post<U>('/auth/admin/resend-code', data);
  }

  submitOTP<T, U = {}>(data: T) {
    return this.post<U>('/auth/admin/verify/reset-password', data);
  }

  resetPassword<T, U = {}>(data: T) {
    return this.post<U>('/auth/admin/reset-password', data);
  }

  changePassword<T, U = {}>(data: T) {
    return this.post<U>('/auth/admin/change-password', data);
  }

  resetTokenValidation<T, U = {}>(data: T) {
    return this.post<U>('/auth/admin/reset-token-validation', data);
  }

  logout<T, U = {}>(data: T) {
    return this.post<U>('/auth/logout', data);
  }
}

export const authService = new AuthService();
