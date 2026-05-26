import type { FC } from 'react';
import { Layout } from 'antd';

const { Footer: AntFooter } = Layout;

const Footer: FC = () => {
  return (
    <AntFooter className='bg-white border-t border-gray-200 text-center'>
      <div className='flex items-center justify-center text-sm text-gray-600'>
        <div>© 2025 Sano Health. All rights reserved.</div>
      </div>
    </AntFooter>
  );
};

export default Footer;
