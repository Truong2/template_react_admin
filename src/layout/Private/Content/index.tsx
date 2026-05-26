import type { ReactNode } from 'react';

import { Layout } from 'antd';

const { Content } = Layout;

const LayoutContent = ({ children }: { children: ReactNode }) => {
  return <Content className='bg-gray-50 flex-1 overflow-y-auto'>{children}</Content>;
};

export default LayoutContent;
