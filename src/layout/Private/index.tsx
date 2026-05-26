import type { FC } from 'react';
import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';

import { Layout } from 'antd';

import { useGetAuthenticationToken } from 'store/authentication/selector';

import LayoutContent from './Content';
import Header from './Header';
import Sidebar from './Sidebar';
import { ROUTE_URL } from 'routes';

const { Sider } = Layout;

const PrivateLayout: FC = () => {
  const authenticationToken = useGetAuthenticationToken();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const handleToggleSidebar = (event: CustomEvent) => {
      setSidebarCollapsed(event.detail.collapsed);
    };

    window.addEventListener('toggleSidebar', handleToggleSidebar as EventListener);

    return () => {
      window.removeEventListener('toggleSidebar', handleToggleSidebar as EventListener);
    };
  }, []);

  if (!authenticationToken) return <Navigate to={ROUTE_URL.LOGIN} />;

  return (
    <Layout className='h-screen overflow-hidden'>
      {/* Sidebar */}
      <Sider
        width={250}
        collapsed={sidebarCollapsed}
        collapsedWidth={80}
        className='bg-gray-900 text-white shadow-lg h-screen sticky top-0 overflow-hidden z-40'
        theme='dark'
        trigger={null}
        breakpoint='lg'
        onBreakpoint={(broken) => {
          if (broken) {
            setSidebarCollapsed(true);
          }
        }}
      >
        <Sidebar collapsed={sidebarCollapsed} />
      </Sider>

      <Layout className='h-screen overflow-hidden'>
        <Header />
        <LayoutContent>
          <main className='bg-main py-4 px-8 min-h-full'>
            <Outlet />
          </main>
        </LayoutContent>
      </Layout>
    </Layout>
  );
};

export default PrivateLayout;
