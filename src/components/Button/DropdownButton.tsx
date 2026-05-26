import { Dropdown, Tooltip, type ButtonProps, type DropDownProps } from 'antd';
import type { SizeType } from 'antd/es/config-provider/SizeContext';
import { cva, cx } from 'class-variance-authority';
import type { FC, ReactNode } from 'react';

import { IconDropdown, IconPlus } from 'resources/icons';

import Button from '.';

export interface DropdownButtonProps extends Omit<ButtonProps, 'variant' | 'size'> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: SizeType;
  text: string;
  items: Array<{
    key: string;
    label: string;
    icon?: ReactNode;
    onClick?: () => void;
    danger?: boolean;
    hidden?: boolean;
    disabled?: boolean;
    disabledTooltip?: string;
  }>;
  suffixIcon?: ReactNode;
  prefixIcon?: ReactNode;
  className?: string;
  dropdownProps?: Omit<DropDownProps, 'menu'>;
}

const DropdownButton: FC<DropdownButtonProps> = ({
  variant = 'primary',
  size,
  text,
  items,
  suffixIcon = <IconDropdown color='white' />,
  prefixIcon = <IconPlus />,
  className,
  dropdownProps,
  ...buttonProps
}) => {
  const visibleItems = items?.filter((item) => !item.hidden) || [];
  const menuItems = visibleItems.map((item) => ({
    key: item.key,
    disabled: item.disabled,
    label: (
      <Tooltip title={item.disabledTooltip} placement='top'>
        <div className='flex items-center gap-2'>
          {item.icon && <span className='flex items-center'>{item.icon}</span>}
          <span className={cx('content-13 text-neutral900', item.danger && 'text-inherit')}>{item.label}</span>
        </div>
      </Tooltip>
    ),
    onClick: item.onClick,
    danger: item.danger,
  }));

  const buttonContent = (
    <div className='flex items-center gap-2'>
      {prefixIcon}
      <span>{text}</span>
      {suffixIcon}
    </div>
  );

  return (
    <Dropdown menu={{ items: menuItems }} trigger={['click']} placement='bottomRight' {...dropdownProps}>
      <Button variant={variant} size={size} className={cx(className)} {...buttonProps}>
        {buttonContent}
      </Button>
    </Dropdown>
  );
};

export default DropdownButton;
