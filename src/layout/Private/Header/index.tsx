import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { Button as AntButton, Avatar, Dropdown, Layout, Space, type MenuProps } from 'antd';
import type { FC } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import ModalComponent from 'components/Modal';
import ChangePasswordForm from 'modules/Authentication/components/ChangePassword';
import { DisconnectIcon, IconAvatar, IconKey } from 'resources/icons';
import useAuthenticationStore from 'store/authentication/useAuthenticationStore';

const { Header: AntHeader } = Layout;

const Header: FC = () => {
  const { t } = useTranslation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isChangePassword, setIsChangePassword] = useState(false);
  const { user, actions } = useAuthenticationStore();

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'change-password',
      icon: <IconKey />,
      label: <div className='content-13 text-neutral900'>{t('header.change_password')}</div>,
    },

    {
      key: 'logout',
      icon: <DisconnectIcon />,
      label: <div className='content-13 text-neutral900'>{t('header.sign_out')}</div>,
    },
  ];

  const handleLogout = () => {
    actions.logout();
  };

  const handleToggleSidebar = () => {
    const collapsed = !sidebarCollapsed;
    setSidebarCollapsed(collapsed);
    window.dispatchEvent(new CustomEvent('toggleSidebar', { detail: { collapsed } }));
  };

  const handleUserMenuClick: MenuProps['onClick'] = ({ key }) => {
    switch (key) {
      case 'logout':
        handleLogout();
        break;
      case 'change-password':
        setIsChangePassword(true);
        break;
    }
  };

  return (
    <AntHeader className='bg-white! h-16! leading-[64px]! border-b border-slate-200 px-4! md:px-6! flex items-center justify-between sticky top-0 z-30 shrink-0'>
      <AntButton
        type='text'
        onClick={handleToggleSidebar}
        className='w-9! h-9! rounded-md! text-slate-600! hover:bg-slate-100! inline-flex items-center justify-center'
        icon={sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
      />

      <Space size={8} className='flex items-center'>
        {/* User Menu */}
        <Dropdown
          menu={{
            items: userMenuItems,
            onClick: handleUserMenuClick,
          }}
          placement='bottomRight'
          trigger={['click']}
        >
          <div className='flex items-center gap-3 cursor-pointer hover:bg-gray-50 px-3 py-2.55 rounded-lg border border-solid border-gray-200'>
            <Avatar
              size={24}
              icon={<IconAvatar />}
              style={{ backgroundColor: 'transparent', minWidth: '24px', minHeight: '24px' }}
            />
            <span
              className='content-13 text-neutral900 truncate max-w-[300px]'
              title={user?.email || 'admin@gmail.com'}
            >
              {user?.email || 'admin@gmail.com'}
            </span>
            <div className='px-8 py-4 bg-red10 rounded-lg flex justify-center items-center gap-3'>
              <div className='justify-start text-red subtitle-10 font-semibold  uppercase'>{user?.role}</div>
            </div>
          </div>
        </Dropdown>
      </Space>

      <ModalComponent
        title={t('header.change_password')}
        width={488}
        open={isChangePassword}
        onClose={() => setIsChangePassword(false)}
      >
        <ChangePasswordForm email={user?.email} onChangeSuccess={() => setIsChangePassword(false)} />
      </ModalComponent>
    </AntHeader>
  );
};

export default Header;
