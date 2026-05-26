import { z } from 'zod';

export const FORM = {
  EMAIL: 'email',
  PASSWORD: 'password',
  CODE: 'code',
  CONFIRM_PASSWORD: 'new_password_confirmation',
  FIRST_NAME: 'firstName',
  LAST_NAME: 'lastName',
  TERMS_ACCEPTED: 'termsAccepted',
  TOKEN: 'token',
  CURRENT_PASSWORD: 'currentPassword',
  NEW_PASSWORD: 'newPassword',
} as const;

//Login
const LoginSchema = z.object({
  [FORM.EMAIL]: z.string(),
  [FORM.PASSWORD]: z.string(),
});

export type ILogin = z.infer<typeof LoginSchema>;

export const LOGIN_DEFAULT_VALUE: ILogin = {
  [FORM.EMAIL]: '',
  [FORM.PASSWORD]: '',
};

//Forgot password
const ForgotPasswordSchema = z.object({
  [FORM.EMAIL]: z.string(),
});

export type IForgotPassword = z.infer<typeof ForgotPasswordSchema>;

export const FORGOT_PASSWORD_DEFAULT_VALUE: IForgotPassword = {
  [FORM.EMAIL]: '',
};

//Submit OTP
const SubmitOTP = z.object({
  [FORM.EMAIL]: z.string(),
  [FORM.CODE]: z.string(),
});

export type ISubmitOTP = z.infer<typeof SubmitOTP>;

//Reset password
const ResetPassword = z.object({
  [FORM.PASSWORD]: z.string(),
  [FORM.CONFIRM_PASSWORD]: z.string(),
  [FORM.EMAIL]: z.string(),
  [FORM.TOKEN]: z.string(),
});

export type IResetPassword = z.infer<typeof ResetPassword>;

export type IResetPasswordAPI = Omit<IResetPassword, typeof FORM.CONFIRM_PASSWORD>;

export const RESET_PASSWORD_DEFAULT_VALUE: IResetPassword = {
  [FORM.PASSWORD]: '',
  [FORM.CONFIRM_PASSWORD]: '',
  [FORM.EMAIL]: '',
  [FORM.TOKEN]: '',
};

const ChangePasswordSchema = z.object({
  [FORM.CURRENT_PASSWORD]: z.string(),
  [FORM.NEW_PASSWORD]: z.string(),
  [FORM.CONFIRM_PASSWORD]: z.string(),
});

const ResetTokenValidationSchema = z.object({
  [FORM.EMAIL]: z.string(),
  [FORM.TOKEN]: z.string(),
});

export type IChangePassword = z.infer<typeof ChangePasswordSchema>;
export type IResetToken = z.infer<typeof ResetTokenValidationSchema>;

export const CHANGE_PASSWORD_DEFAULT_VALUE: IChangePassword = {
  [FORM.CURRENT_PASSWORD]: '',
  [FORM.NEW_PASSWORD]: '',
  [FORM.CONFIRM_PASSWORD]: '',
};

export const MODE = {
  LOGIN: 'LOGIN',
  FORGOT_PASSWORD: 'FORGOT_PASSWORD',
  OTP: 'OTP',
  RESET_PASSWORD: 'RESET_PASSWORD',
};
