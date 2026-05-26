import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import Button from 'components/Button';
import FormItem from 'components/FormItem';
import TextInputPassword from 'components/FormItem/components/TextInputPassword';
import { useMessage } from 'components/Message';
import { LENGTH_CONSTANTS, TYPE_CONSTANTS } from 'constant';
import { CHANGE_PASSWORD_DEFAULT_VALUE, FORM, type IChangePassword } from 'modules/Authentication/constants';
import { changePasswordSchema } from 'modules/Authentication/constants/schema';
import useAuth from 'modules/Authentication/hooks/useAuth';

const ChangePasswordForm: React.FC<{ email: string | undefined; onChangeSuccess: Function }> = ({
  email,
  onChangeSuccess,
}) => {
  const { t } = useTranslation();
  const { showMessage } = useMessage();

  const changePasswordContext = useForm({
    defaultValues: CHANGE_PASSWORD_DEFAULT_VALUE,
    resolver: zodResolver(changePasswordSchema(t)),
    mode: 'onBlur',
    reValidateMode: 'onBlur',
  });
  const { handleSubmit: handleChangePassword, setError } = changePasswordContext;

  const { isLoading, changePassword } = useAuth();

  const onChangePassword = async (formData: IChangePassword) => {
    const values = { ...formData, email: email };
    try {
      const data = await changePassword(values);
      if (data) {
        onChangeSuccess();
        showMessage(TYPE_CONSTANTS.MESSAGE.SUCCESS, 'message.S2');
      }
    } catch (e) {
      showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, 'message.E7');
    }
  };

  return (
    <FormProvider {...changePasswordContext}>
      <form className='form-container flex flex-col gap-4' onSubmit={handleChangePassword(onChangePassword)}>
        <FormItem name={FORM.CURRENT_PASSWORD} label={t('label.current_password')} required containerClassName='mb-4'>
          <TextInputPassword
            maxLength={LENGTH_CONSTANTS.MAX_LENGTH_PASSWORD}
            placeholder={t('label.current_password_placeholder')}
          />
        </FormItem>

        <FormItem name={FORM.NEW_PASSWORD} label={t('label.new_password')} required containerClassName='mb-4'>
          <TextInputPassword
            maxLength={LENGTH_CONSTANTS.MAX_LENGTH_PASSWORD}
            placeholder={t('label.new_password_placeholder')}
          />
        </FormItem>

        <FormItem name={FORM.CONFIRM_PASSWORD} label={t('label.re_enter_password')} required>
          <TextInputPassword
            maxLength={LENGTH_CONSTANTS.MAX_LENGTH_PASSWORD}
            placeholder={t('label.re_enter_password_placeholder')}
          />
        </FormItem>

        <Button variant='primary' loading={isLoading} htmlType='submit' className='mt-6'>
          {t('header.change_password_button')}
        </Button>
      </form>
    </FormProvider>
  );
};

export default ChangePasswordForm;
