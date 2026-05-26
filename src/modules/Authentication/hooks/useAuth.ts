import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { useMessage } from 'components/Message';
import { TYPE_CONSTANTS } from 'constant';
import { ROUTE_URL } from 'routes';
import { authService } from 'services/authService';
import { useGetAuthenticationActions } from 'store/authentication/selector';
import { stripEmptyValue } from 'utils';
import to from 'utils/promise';

import {
  type IChangePassword,
  type IForgotPassword,
  type ILogin,
  type IResetPassword,
  type IResetToken,
  type ISubmitOTP,
} from '../constants';
import { UserDTO, type IUser } from '../constants/dto';

const useAuth = () => {
  const { t } = useTranslation();
  const { showMessage } = useMessage();
  const navigate = useNavigate();
  const authenticationActions = useGetAuthenticationActions();

  const [isLoading, setIsLoading] = useState(false);

  const login = async (formData: ILogin) => {
    // Temporary fake login flow: bypass API and set mock auth data.
    const email = formData?.email || 'admin@example.com';
    const fakeUser = new UserDTO({
      id: '1',
      email,
      role: 'admin',
      name: 'Admin User',
      status: 'active',
    });

    authenticationActions.setUser(fakeUser);
    authenticationActions.setAuthenticationToken('mock-access-token');
    authenticationActions.setRefreshToken('mock-refresh-token');

    showMessage(TYPE_CONSTANTS.MESSAGE.SUCCESS, t('message.S1'));
    return {
      data: {
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        user: fakeUser,
      } as IUser,
    };
  };

  const forgotPassword = async (formData: IForgotPassword) => {
    setIsLoading(true);

    const [err, response] = await to(
      authService.forgotPassword<IForgotPassword>(stripEmptyValue<IForgotPassword>(formData)),
      null,
      () => {
        setIsLoading(false);
      },
    );
    if (err) {
      showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, t(`message.${err.errorCode}`, { field: t('label.email') }));
      return;
    }

    return response;
  };

  const resendOTP = async (formData: IForgotPassword) => {
    setIsLoading(true);
    const [err, response] = await to(
      authService.resendOTP<IForgotPassword>(stripEmptyValue<IForgotPassword>(formData)),
      null,
      () => {
        setIsLoading(false);
      },
    );
    if (err) {
      console.log('err', err);
    }

    return response;
  };

  const submitOTP = async (formData: ISubmitOTP) => {
    setIsLoading(true);
    const [err, response] = await to(
      authService.submitOTP<ISubmitOTP>(stripEmptyValue<ISubmitOTP>(formData)),
      null,
      () => {
        setIsLoading(false);
      },
    );
    if (err) {
      showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, t('message.E7'));
      return;
    }

    return response;
  };

  const resetPassword = async (formData: IResetPassword) => {
    setIsLoading(true);

    const [err, response] = await to(
      authService.resetPassword<IResetPassword>(stripEmptyValue<IResetPassword>(formData)),
      null,
      () => {
        setIsLoading(false);
      },
    );
    if (err) {
      // TODO: check lai ma loi khi api sua
      showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, 'message.E7');
      return;
    }

    return response;
  };

  const changePassword = async (formData: IChangePassword) => {
    setIsLoading(true);

    const [err, response] = await to(
      authService.changePassword<IChangePassword>(stripEmptyValue<IChangePassword>(formData)),
      null,
      () => {
        setIsLoading(false);
      },
    );

    if (err) {
      showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, t(`message.${err.errorCode}`, { field: t('label.current_password') }));
      return;
    }

    return response;
  };

  const resetTokenValidation = async (formData: IResetToken) => {
    setIsLoading(true);

    const [err, response] = await to(
      authService.resetTokenValidation<IResetToken>(stripEmptyValue<IResetToken>(formData)),
      null,
      () => {
        setIsLoading(false);
      },
    );

    if (err) {
      navigate(ROUTE_URL.NOT_FOUND);
      return;
    }

    return response;
  };

  return {
    isLoading,
    login,
    forgotPassword,
    resendOTP,
    submitOTP,
    resetPassword,
    changePassword,
    resetTokenValidation,
  };
};

export default useAuth;
