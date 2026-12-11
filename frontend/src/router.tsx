import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { LandingPage } from './pages/LandingPage';
import { LandlordDashboard } from './pages/LandlordDashboard';
import { PropertySetup } from './pages/PropertySetup';
import { RentHistoryProfile } from './pages/RentHistoryProfile';
import { TenantDashboard } from './pages/TenantDashboard';
import { TenantRentHistoryProfile } from './pages/TenantRentHistoryProfile';

const withLayout = (element: JSX.Element) => <AppLayout>{element}</AppLayout>;

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/landlord', element: withLayout(<LandlordDashboard />) },
  { path: '/property/setup', element: withLayout(<PropertySetup />) },
  { path: '/tenant', element: withLayout(<TenantDashboard />) },
  { path: '/profile/tenant/:tenantCode', element: withLayout(<TenantRentHistoryProfile />) },
  { path: '/profile/:propertyCode', element: withLayout(<RentHistoryProfile />) },
]);
