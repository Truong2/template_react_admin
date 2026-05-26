import { createBrowserRouter, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';

import PrivateLayout from 'layout/Private';
import PublicLayout from 'layout/Public';

// Lazy load pages for better code splitting
const Icons = lazy(() => import('pages/icons'));
const ErrorPage = lazy(() => import('pages/error'));
const NotFoundPage = lazy(() => import('pages/404'));
const Dashboard = lazy(() => import('pages/dashboard'));
const Login = lazy(() => import('pages/login'));

// Loading component for Suspense fallback
const PageLoading = () => (
  <div className='flex items-center justify-center min-h-screen'>
    <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600'></div>
  </div>
);

export const ROUTE_URL = {
  HOME: '/',
  LOGIN: '/login',
  RESET_PASSWORD: '/reset-password',
  ICONS: '/icons',
  PROFILE: '/profile',
  NOT_FOUND: '/404',
  DASHBOARD: '/dashboard',
};

const routes = [
  {
    path: ROUTE_URL.HOME,
    element: <PublicLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        path: '',
        element: <PrivateLayout />,
        children: [
          {
            path: '',
            element: <Navigate to={ROUTE_URL.DASHBOARD} replace />,
          },
          {
            path: ROUTE_URL.DASHBOARD,
            element: (
              <Suspense fallback={<PageLoading />}>
                <Dashboard />
              </Suspense>
            ),
            children: [],
          },
        ],
      },
      {
        path: ROUTE_URL.LOGIN,
        element: (
          <Suspense fallback={<PageLoading />}>
            <Login />
          </Suspense>
        ),
      },
      {
        path: ROUTE_URL.ICONS,
        element: (
          <Suspense fallback={<PageLoading />}>
            <Icons />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: ROUTE_URL.NOT_FOUND,
    element: (
      <Suspense fallback={<PageLoading />}>
        <NotFoundPage />
      </Suspense>
    ),
  },
  {
    path: '*',
    element: <Navigate to={ROUTE_URL.NOT_FOUND} replace />,
  },
];

export const router = createBrowserRouter(routes);
