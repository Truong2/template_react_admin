import { MoreOutlined } from '@ant-design/icons';
import { Dropdown, Tooltip, type DropDownProps, type MenuProps } from 'antd';
import { cx } from 'class-variance-authority';
import type { FC, ReactNode, ComponentProps } from 'react';

import Button from 'components/Button';
import { colors } from 'constant/color';

export type ActionMenuItem = {
  key: string;
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  disabledTooltip?: string;
  tooltip?: string;
};

export interface ActionMenuProps {
  items: ActionMenuItem[];
  dropdownProps?: Omit<DropDownProps, 'menu'>;
  className?: string;
  triggerIcon?: ReactNode;
  buttonProps?: Omit<ComponentProps<typeof Button>, 'children' | 'icon' | 'variant'>;
}

const ActionMenu: FC<ActionMenuProps> = ({ items, dropdownProps, className, triggerIcon, buttonProps }) => {
  const visibleItems = items?.filter((item) => !item.hidden) || [];

  const menuItems = visibleItems.map((item) => ({
    key: item.key,
    disabled: item.disabled,
    tooltip: item.tooltip,
    danger: item.danger,
    label: (
      <Tooltip title={item.tooltip || item.disabledTooltip} placement='top'>
        <div className='flex items-center gap-2 text-inherit'>
          {item.icon && <span className='flex items-center text-inherit'>{item.icon}</span>}
          <span className={cx('content-13 text-neutral900', item.danger && 'text-inherit')}>{item.label}</span>
        </div>
      </Tooltip>
    ),
  }));

  const handleMenuClick: MenuProps['onClick'] = (info) => {
    info.domEvent.stopPropagation();
    const target = visibleItems.find((i) => i.key === info.key);
    target?.onClick?.();
  };

  return (
    <Dropdown
      menu={{ items: menuItems, onClick: handleMenuClick }}
      trigger={['click']}
      placement='bottomLeft'
      overlayStyle={{ zIndex: 1050 }}
      {...dropdownProps}
    >
      <Button
        variant='icon'
        className={cx('flex items-center justify-center border border-primary rounded-md text-primary', className)}
        icon={triggerIcon ?? <MoreOutlined style={{ color: colors.primary, fontSize: 14 }} />}
        {...buttonProps}
      />
    </Dropdown>
  );
};

export default ActionMenu;
