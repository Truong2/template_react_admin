import type { FC, ReactElement } from 'react';
import { useTranslation } from 'react-i18next';

import cx from 'classnames';

import Button from 'components/Button';

import IconExclamation from 'resources/icons/IconExclamation';
import ModalComponent from '..';

const ModalConfirm: FC<{
  className?: string;
  description?: string | ReactElement;
  warning?: string | ReactElement;
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
  open?: boolean;
  title?: string;
  width?: number | string;
  onClose: () => void;
  onConfirm: () => void;
}> = ({
  className,
  description,
  warning,
  confirmText = 'common.yes',
  cancelText = 'common.no',
  isLoading,
  open,
  title,
  width,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();

  return (
    <ModalComponent title={title} open={open} onClose={onClose} width={width} footer={null} centered>
      <div className={cx(className)}>
        {description && (
          <p className='content-13 text-neutral800'>{typeof description === 'string' ? t(description) : description}</p>
        )}
        {warning && (
          <div className='flex gap-[10px] mt-[20px] color-primary_3 p-[8px] rounded-[8px] bg-primary_2'>
            <IconExclamation className='flex-[1_0_auto]' />
            <div>{typeof warning === 'string' ? t(warning) : warning}</div>
          </div>
        )}
        <div className='flex items-center gap-[20px] mt-[20px]'>
          <Button variant='ghost' size='large' onClick={onClose} loading={isLoading}>
            {t(cancelText)}
          </Button>
          <Button variant='primary' size='large' onClick={onConfirm} loading={isLoading}>
            {t(confirmText)}
          </Button>
        </div>
      </div>
    </ModalComponent>
  );
};

export default ModalConfirm;
