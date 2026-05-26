import React from 'react';

const NotFoundPage: React.FC = () => (
  <div className='flex flex-col items-center justify-center min-h-[100vh] bg-white rounded-lg shadow-md p-8 mx-auto mt-16'>
    <h1 className='text-7xl font-bold text-primary mb-4'>404</h1>
    <p className='text-lg text-gray-500 mb-6'>Page Not Found</p>
    <a
      href='/'
      className='inline-block px-6 py-2 bg-primary text-white rounded hover:bg-primary/90 transition-colors shadow'
    >
      Go to Home
    </a>
  </div>
);

export default NotFoundPage;
