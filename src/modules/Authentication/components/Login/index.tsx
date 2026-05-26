/* eslint-disable react-hooks/exhaustive-deps */
import { zodResolver } from '@hookform/resolvers/zod/dist/zod.js';
import { useEffect, useLayoutEffect, useState, type FC } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import Button from 'components/Button';
import FormItem from 'components/FormItem';
import TextInput from 'components/FormItem/components/TextInput';
import TextInputPassword from 'components/FormItem/components/TextInputPassword';
import { useMessage } from 'components/Message';
import { LENGTH_CONSTANTS, TYPE_CONSTANTS } from 'constant';
import { IconArrowLeft } from 'resources/icons';
import { ROUTE_URL } from 'routes';
import { useGetAuthenticationToken } from 'store/authentication/selector';

import {
  FORGOT_PASSWORD_DEFAULT_VALUE,
  FORM,
  LOGIN_DEFAULT_VALUE,
  MODE,
  RESET_PASSWORD_DEFAULT_VALUE,
  type IForgotPassword,
  type IResetPassword,
} from '../../constants';
import { forgotPasswordSchema, loginSchema, resetPasswordSchema } from '../../constants/schema';
import useAuth from '../../hooks/useAuth';
import OTPForm from '../OTP';

const LoginForm: FC = () => {
  const { t } = useTranslation();
  const authenticationToken = useGetAuthenticationToken();
  const { showMessage } = useMessage();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const emailParam = searchParams.get('email');
  const tokenParam = searchParams.get('token');
  const expireTimeParam = searchParams.get('expireTime');

  const isResetPassword = location?.pathname === ROUTE_URL.RESET_PASSWORD;
  const [mode, setMode] = useState(isResetPassword ? MODE.RESET_PASSWORD : MODE.LOGIN);

  const [email, setEmail] = useState('');

  const { login, forgotPassword, resetPassword, resetTokenValidation } = useAuth();

  const loginFormContext = useForm({
    defaultValues: LOGIN_DEFAULT_VALUE,
    resolver: zodResolver(loginSchema(t)),
    mode: 'onBlur',
    reValidateMode: 'onBlur',
  });
  const { handleSubmit: handleLogin } = loginFormContext;

  const forgotPasswordContext = useForm({
    defaultValues: FORGOT_PASSWORD_DEFAULT_VALUE,
    resolver: zodResolver(forgotPasswordSchema(t)),
    shouldUnregister: true,
  });

  const resetPasswordContext = useForm({
    defaultValues: RESET_PASSWORD_DEFAULT_VALUE,
    resolver: zodResolver(resetPasswordSchema(t)),
    shouldUnregister: true,
  });

  const { handleSubmit: handleForgotPassword } = forgotPasswordContext;

  const { handleSubmit: handleResetPassword } = resetPasswordContext;

  // Reset form states
  useEffect(() => {
    if (!(mode === MODE.FORGOT_PASSWORD || mode === MODE.OTP)) {
      setEmail('');
    }
    if (mode !== MODE.RESET_PASSWORD) {
      resetPasswordContext.reset(RESET_PASSWORD_DEFAULT_VALUE);
    }
  }, [mode]);

  const onForgotPassword = async (formData: IForgotPassword) => {
    const data = await forgotPassword(formData);
    if (data) {
      setEmail(formData?.[FORM.EMAIL]);
      setMode(MODE.OTP);
    }
  };

  const onResetPassword = async (formData: IResetPassword) => {
    try {
      const data = await resetPassword({
        [FORM.PASSWORD]: formData.password,
        [FORM.CONFIRM_PASSWORD]: formData.new_password_confirmation,
        [FORM.TOKEN]: tokenParam!,
        [FORM.EMAIL]: emailParam!,
      });
      if (data) {
        navigate(ROUTE_URL.LOGIN);
        setMode(MODE.LOGIN);
        showMessage(TYPE_CONSTANTS.MESSAGE.SUCCESS, 'message.S1');
      }
    } catch (e) {
      showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, 'message.E7');
    }
  };

  useLayoutEffect(() => {
    if (tokenParam && emailParam && expireTimeParam && Number(expireTimeParam) > Date.now()) {
      resetTokenValidation({
        [FORM.TOKEN]: tokenParam!,
        [FORM.EMAIL]: emailParam!,
      });
    }
  }, []);

  if (expireTimeParam && Number(expireTimeParam) < Date.now()) {
    return <Navigate to={ROUTE_URL.NOT_FOUND} />;
  }

  if (authenticationToken) return <Navigate to={ROUTE_URL.HOME} />;

  return (
    <section className='w-full flex flex-col gap-6'>
      {mode === MODE.LOGIN && (
        <FormProvider {...loginFormContext}>
          <div className='flex flex-col gap-2'>
            <h1 className='heading-5 text-neutral900 mb-0'>{t('login.signin')}</h1>
            <p className='content-13 text-neutral800'>{t('login.welcome_to_admin_web')}</p>
          </div>

          <form onSubmit={handleLogin(login)}>
            {/* Email Field */}
            <div className='mb-4'>
              <label className='block text-neutral900 title-14 mb-2'>
                {t('label.email')}
                <span className='text-red'> *</span>
              </label>
              <FormItem name={FORM.EMAIL} containerClassName='mb-0'>
                <TextInput placeholder={t('label.email_placeholder')} maxLength={LENGTH_CONSTANTS.MAX_LENGTH_INPUT} />
              </FormItem>
            </div>

            {/* Password Field */}
            <div className='mb-8'>
              <label className='block text-neutral900 title-14 mb-4'>
                {t('label.password')}
                <span className='text-red'> *</span>
              </label>
              <FormItem name={FORM.PASSWORD} containerClassName='mb-0'>
                <TextInputPassword
                  placeholder={t('label.password_placeholder')}
                  maxLength={LENGTH_CONSTANTS.MAX_LENGTH_PASSWORD}
                />
              </FormItem>
            </div>

            {/* Forgot Password Link */}
            <div className='text-right mb-8'>
              <div
                className='cursor-pointer subtitle-13 text-primary'
                onClick={() => {
                  setMode(MODE.FORGOT_PASSWORD);
                  loginFormContext.reset(LOGIN_DEFAULT_VALUE);
                }}
              >
                {t('login.forgot_password_link')}
              </div>
            </div>

            {/* Submit Button */}
            <Button htmlType='submit' variant='primary' className='w-full rounded-lg!'>
              {t('login.signin')}
            </Button>
          </form>
        </FormProvider>
      )}

      {mode === MODE.FORGOT_PASSWORD && (
        <FormProvider {...forgotPasswordContext}>
          <div className='flex flex-col gap-2'>
            <h1 className='heading-5 text-neutral900 mb-0'>{t('login.forgot_password')}</h1>
            <p className='content-13 text-neutral800'>{t('login.forgot_password_desc')}</p>
          </div>

          <form onSubmit={handleForgotPassword(onForgotPassword)}>
            <div className='mb-8'>
              <label className='block text-neutral900 title-14 mb-2'>
                {t('label.email')}
                <span className='text-red'> *</span>
              </label>
              <FormItem name={FORM.EMAIL} containerClassName='mb-0'>
                <TextInput placeholder={t('label.email_placeholder')} />
              </FormItem>
            </div>

            <div className='flex flex-col items-center gap-4'>
              <Button variant='primary' htmlType='submit' className='w-full mb-2'>
                {t('common.continue')}
              </Button>

              <Button variant='secondary' className='w-full mb-2' onClick={() => setMode(MODE.LOGIN)}>
                <IconArrowLeft /> {t('login.back_to_login')}
              </Button>
            </div>
          </form>
        </FormProvider>
      )}

      {mode === MODE.OTP && <OTPForm email={email} forgotPassword={forgotPassword} />}

      {mode === MODE.RESET_PASSWORD && (
        <FormProvider {...resetPasswordContext}>
          <div className='mb-8'>
            <h1 className='heading-5 text-neutral900 mb-0'>{t('login.reset_password')}</h1>
          </div>

          <form onSubmit={handleResetPassword(onResetPassword)}>
            <div className='mb-8'>
              <label className='block text-neutral900 title-14 mb-4'>
                {t('label.new_password')}
                <span className='text-red'> *</span>
              </label>
              <FormItem name={FORM.PASSWORD} containerClassName='mb-0'>
                <TextInputPassword
                  placeholder={t('label.new_password_placeholder')}
                  maxLength={LENGTH_CONSTANTS.MAX_LENGTH_PASSWORD}
                />
              </FormItem>
            </div>

            <div className='mb-32'>
              <label className='block text-neutral900 title-14 mb-4'>
                {t('label.re_enter_password')}
                <span className='text-red'> *</span>
              </label>
              <FormItem name={FORM.CONFIRM_PASSWORD} containerClassName='mb-0'>
                <TextInputPassword
                  placeholder={t('label.re_enter_password_placeholder')}
                  maxLength={LENGTH_CONSTANTS.MAX_LENGTH_PASSWORD}
                />
              </FormItem>
            </div>

            <Button variant='primary' htmlType='submit' className=' w-full'>
              {t('login.reset_password_button')}
            </Button>
          </form>
        </FormProvider>
      )}
    </section>
  );
};

export default LoginForm;
