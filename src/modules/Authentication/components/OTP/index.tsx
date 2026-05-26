import cx from 'classnames';
import { type FC, useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { LENGTH_CONSTANTS } from 'constant';
import { IconClock } from 'resources/icons';

import { type IForgotPassword } from '../../constants';

const OTP_COUNTDOWN_TIME = 60;

const OTPForm: FC<{
  email: string;
  forgotPassword: (formData: IForgotPassword) => Promise<any>;
}> = ({ email: forgotPasswordEmail, forgotPassword }) => {
  const { t } = useTranslation();

  const interval = useRef<ReturnType<typeof setInterval> | null>(null);

  const [countdownTime, setCountdownTime] = useState(OTP_COUNTDOWN_TIME);

  const isDisable = !!countdownTime;

  const startCountdown = () => {
    if (interval.current) {
      return;
    }
    interval.current = setInterval(() => {
      setCountdownTime((prev) => {
        const seconds = prev - 1;

        if (interval.current && seconds === 0) {
          clearInterval(interval.current);
          interval.current = null;
          return 0;
        }

        return seconds;
      });
    }, 1000);
  };

  const onResendOTP = async () => {
    if (interval.current) return;
    try {
      setCountdownTime(OTP_COUNTDOWN_TIME);
      const data = await forgotPassword({ email: forgotPasswordEmail });
      if (data) {
        startCountdown();
      }
    } catch (e) {
      console.log(e);
    }
  };

  useEffect(() => {
    startCountdown();

    return () => {
      if (interval.current) {
        clearInterval(interval.current);
        interval.current = null;
      }
    };
  }, []);

  return (
    <div className='flex flex-col gap-4 w-[380px]'>
      <h5 className='heading-5 text-neutral900 mb-0'>{t('login.forgot_password')}</h5>
      <p className='mb-8 content-13 text-neutral800'>
        <Trans
          i18nKey={'login.reset_password_desc'}
          components={[<span className='subtitle-13 text-neutral900' key='0' title={forgotPasswordEmail} />]}
          values={{
            email: forgotPasswordEmail
              ? forgotPasswordEmail?.slice(0, 50) +
                (forgotPasswordEmail.length > LENGTH_CONSTANTS.MAX_LENGTH_EMAIL_DISPLAY ? '...' : '')
              : '',
          }}
          shouldUnescape
        />
      </p>
      <div className='flex flex-col gap-2'>
        <strong className='block subtitle-14 text-neutral900'>{t('login.otp_desc')}</strong>
        <ul className='content-13 text-neutral800'>
          <li>{t('login.otp_step_1')}</li>
          <li>{t('login.otp_step_2')}</li>
          <li>{t('login.otp_step_3')}</li>
          <li>{t('login.otp_step_4')}</li>
        </ul>
      </div>

      <div
        className={cx(
          'h-10 px-4 py-3 rounded-lg outline outline-1 outline-[#f7f7f7] flex justify-center items-center gap-2',
          {
            'cursor-pointer text-neutral900 hover:outline-neutral200': !isDisable,
            'cursor-not-allowed text-neutral800': isDisable,
          },
        )}
        onClick={onResendOTP}
      >
        <div className='w-5 h-5 relative opacity-50'>
          <IconClock />
        </div>
        {t('login.resend')} {countdownTime > 0 && <>({countdownTime}s)</>}
      </div>
    </div>
  );
};

export default OTPForm;
