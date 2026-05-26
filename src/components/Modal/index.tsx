import { type FC, Fragment, type PropsWithChildren } from 'react';

import { Modal, type ModalProps, Typography } from 'antd';
import classNames from 'classnames';

import { CloseIcon } from 'resources/icons';

const { Title } = Typography;

const ModalComponent: FC<
  PropsWithChildren<
    ModalProps & {
      title?: any;
      onClose?: any;
      showCloseIcon?: boolean;
      width?: number | string;
      maskClosable?: boolean;
      wrapClassName?: string;
      /** @deprecated Use destroyOnHidden instead. */
      destroyOnClose?: boolean;
      destroyOnHidden?: boolean;
    }
  >
> = ({
  children,
  title,
  onClose,
  showCloseIcon = true,
  width,
  wrapClassName,
  destroyOnClose = true,
  destroyOnHidden,
  maskClosable = true,
  ...props
}) => {
  const shouldDestroyOnHidden = destroyOnHidden ?? destroyOnClose;

  return (
    <Modal
      footer={null}
      wrapClassName={classNames('modal', wrapClassName)}
      closable={false}
      width={width ?? 565}
      destroyOnHidden={shouldDestroyOnHidden}
      onCancel={onClose}
      maskClosable={maskClosable || !showCloseIcon}
      {...props}
    >
      <Fragment>
        {showCloseIcon && <CloseIcon onClick={onClose} className='modal-close-icon' />}
        <>
          {title && (
            <Title level={2} className='title'>
              {title}
            </Title>
          )}
          {children}
        </>
      </Fragment>
    </Modal>
  );
};

export default ModalComponent;
