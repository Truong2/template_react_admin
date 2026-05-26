import type { MenuProps } from 'antd';
import { Menu } from 'antd';
import classNames from 'classnames';
import { MENU_KEYS, MENU_LABELS } from 'constant';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { UserIcon } from 'resources/icons';
import { ROUTE_URL } from 'routes';
import useAuthenticationStore from 'store/authentication/useAuthenticationStore';

interface SidebarProps {
  collapsed?: boolean;
}

const Sidebar: FC<SidebarProps> = ({ collapsed = false }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { actions } = useAuthenticationStore();

  // Get active menu key based on current path
  const getActiveMenuKey = () => {
    const path = location.pathname;
    if (path.startsWith(ROUTE_URL.DASHBOARD)) return MENU_KEYS.DASHBOARD;

    return '';
  };

  const menuItems: MenuProps['items'] = [
    {
      key: MENU_KEYS.DASHBOARD,
      icon: <UserIcon className='icon-gray-24' />,
      label: MENU_LABELS.DASHBOARD,
    },
    { type: 'divider' },
  ];

  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    switch (key) {
      case MENU_KEYS.DASHBOARD:
        navigate(ROUTE_URL.DASHBOARD);
        break;
      default:
        break;
    }
  };

  return (
    <div className={classNames('h-full flex flex-col bg-[#0A1A47] text-white', { 'is-collapsed': collapsed })}>
      {/* Logo Section */}
      <div className='h-16 px-4 border-b border-white/10 flex items-center'>
        <div className='w-8 h-8 rounded-md bg-[#1E4FD8] inline-flex items-center justify-center mr-2 text-xs font-bold'>
          ⚙
        </div>
        {!collapsed && <div className='font-semibold tracking-wide text-[15px]'>ADMIN PANEL</div>}
      </div>

      {/* Navigation Menu */}
      <div className='flex-1 overflow-y-auto'>
        <Menu
          mode='inline'
          theme='dark'
          inlineCollapsed={collapsed}
          selectedKeys={[getActiveMenuKey()]}
          items={menuItems}
          onClick={handleMenuClick}
          className={classNames('border-0 !bg-transparent text-[13px]', { 'px-2': !collapsed })}
          style={{
            backgroundColor: 'transparent',
            border: 'none',
          }}
        />
      </div>
    </div>
  );
};

export default Sidebar;
