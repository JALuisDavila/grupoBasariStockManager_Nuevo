import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { WaitingApproval } from './pages/WaitingApproval';
import { AdminPanel } from './pages/AdminPanel';
import { Profile } from './pages/Profile';
import { Products } from './pages/Products';
import { Categories } from './pages/Categories';
import { Suppliers } from './pages/Suppliers';
import { Inventory } from './pages/Inventory';
import { Movements } from './pages/Movements';
import { DashboardLayout } from './layouts/DashboardLayout';
import { DashboardHome } from './pages/DashboardHome';
import { Finanzas } from './pages/Finanzas';
import { Reports } from './pages/Reports';
import { Configuration } from './pages/Configuration';
import { Boxes } from './pages/Boxes';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicRoute } from './components/PublicRoute';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/login" replace />
  },
  {
    path: '*',
    element: <Navigate to="/login" replace />
  },
  {
    path: '/login',
    element: (
      <PublicRoute>
        <Login />
      </PublicRoute>
    )
  },
  {
    path: '/register',
    element: (
      <PublicRoute>
        <Register />
      </PublicRoute>
    )
  },
  {
    path: '/forgot-password',
    element: (
      <PublicRoute>
        <ForgotPassword />
      </PublicRoute>
    )
  },
  {
    path: '/waiting-approval',
    element: (
      <PublicRoute>
        <WaitingApproval />
      </PublicRoute>
    )
  },
  {
    path: '/admin',
    element: <ProtectedRoute />,
    children: [
      {
        index: true,
        element: <AdminPanel />
      }
    ]
  },
  {
    path: '/dashboard',
    element: <ProtectedRoute />,
    children: [
      {
        path: '',
        element: <DashboardLayout />,
        children: [
          {
            index: true,
            element: <DashboardHome />
          },
          {
            path: 'profile',
            element: <Profile />
          },
          {
            path: 'products',
            element: <Products />
          },
          {
            path: 'categories',
            element: <Categories />
          },
          {
            path: 'suppliers',
            element: <Suppliers />
          },
          {
            path: 'inventory',
            element: <Inventory />
          },
          {
            path: 'movements',
            element: <Movements />
          },
          {
            path: 'finanzas',
            element: <Finanzas />
          },
          {
            path: 'reports',
            element: <Reports />
          },
          {
            path: 'configurations',
            element: <Configuration />
          },
          {
            path: 'boxes',
            element: <Boxes />
          }
        ]
      }
    ]
  }
]);

