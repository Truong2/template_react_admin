import type { TFunction } from 'i18next';
import { z } from 'zod';

import { emailRegex, passwordRegex } from 'constant';

import { FORM } from './index';

export const loginSchema = (t: any) =>
  z.object({
    email: z
      .string()
      .min(1, { message: t('message.E1', { field: t('label.email') }) })
      .regex(emailRegex, { message: t('message.E2', { field: t('label.email') }) }),
    password: z.string().min(1, { message: t('message.E1', { field: t('label.password') }) }),
  });

export const forgotPasswordSchema = (t: any) =>
  z.object({
    email: z
      .string()
      .min(1, { message: t('message.E1', { field: t('label.email') }) })
      .regex(emailRegex, { message: t('message.E2', { field: t('label.email') }) }),
  });

export const resetPasswordSchema = (t: any) =>
  z
    .object({
      [FORM.PASSWORD]: z
        .string()
        .min(1, { message: t('message.E1', { field: t('label.new_password') }) })
        .regex(passwordRegex, { message: t('message.E4') }),
      [FORM.CONFIRM_PASSWORD]: z.string().min(1, { message: t('message.E1', { field: t('label.re_enter_password') }) }),
    })
    .refine((data) => data[FORM.PASSWORD] === data[FORM.CONFIRM_PASSWORD], {
      message: t('message.E6'),
      path: [FORM.CONFIRM_PASSWORD],
    });

export const registerSchema = (t: TFunction) =>
  z
    .object({
      [FORM.FIRST_NAME]: z
        .string()
        .min(1, { message: t('message.E7', { field: t('label.first_name') }) })
        .max(50, { message: t('message.E8', { field: t('label.first_name'), max: 50 }) }),

      [FORM.LAST_NAME]: z
        .string()
        .min(1, { message: t('message.E7', { field: t('label.last_name') }) })
        .max(50, { message: t('message.E8', { field: t('label.last_name'), max: 50 }) }),

      [FORM.EMAIL]: z
        .string()
        .min(1, { message: t('message.E7', { field: t('label.email') }) })
        .email({ message: t('message.E25') }),

      [FORM.PASSWORD]: z
        .string()
        .min(1, { message: t('message.E7', { field: t('label.password') }) })
        .min(8, { message: t('message.E6', { field: t('label.password'), min: 8 }) }),

      [FORM.CONFIRM_PASSWORD]: z.string().min(1, { message: t('message.E7', { field: t('label.confirm_password') }) }),

      [FORM.TERMS_ACCEPTED]: z.boolean().refine((val) => val === true, {
        message: t('message.terms_required', 'Bạn phải đồng ý với điều khoản sử dụng'),
      }),
    })
    .refine((data) => data[FORM.PASSWORD] === data[FORM.CONFIRM_PASSWORD], {
      message: t('message.E9'),
      path: [FORM.CONFIRM_PASSWORD],
    });

export const changePasswordSchema = (t: TFunction) =>
  z
    .object({
      [FORM.CURRENT_PASSWORD]: z.string().min(1, { message: t('message.E1', { field: t('label.current_password') }) }),
      [FORM.NEW_PASSWORD]: z
        .string()
        .min(1, { message: t('message.E1', { field: t('label.new_password') }) })
        .regex(passwordRegex, { message: t('message.E4') }),
      [FORM.CONFIRM_PASSWORD]: z.string().min(1, { message: t('message.E1', { field: t('label.re_enter_password') }) }),
    })
    .refine((data) => data[FORM.NEW_PASSWORD] === data[FORM.CONFIRM_PASSWORD], {
      message: t('message.E6'),
      path: [FORM.CONFIRM_PASSWORD],
    });
