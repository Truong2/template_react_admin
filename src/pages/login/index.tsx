import type { FC } from 'react';

import { Col, Row } from 'antd';
import LoginForm from 'modules/Authentication/components/Login';

const Login: FC = () => {
  return (
    <main className='login-wrapper overflow-hidden'>
      <Row gutter={[80, 80]} justify='space-around' align='middle' className='content'>
        <Col span={12} className='text-center'></Col>
        <Col span={12}>
          <div className='shadow-2xl rounded-2xl px-[12px] py-[16px] bg-white max-w-[80%] mx-auto border border-green-100'>
            <LoginForm />
          </div>
        </Col>
      </Row>
    </main>
  );
};

export default Login;
