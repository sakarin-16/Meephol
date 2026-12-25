import { lazy } from 'react'
import { Navigate } from 'react-router'
import TodayPage from './features/today/TodayPage.jsx'
import StockPage from './features/stock/StockPage.jsx'
import SettingsPage from './features/settings/SettingsPage.jsx'
import PrivacyPage from './features/legal/PrivacyPolicy.jsx'

// แบ่งโหลดหน้าหนัก (แผนที่ Leaflet, รายงาน/บิล PDF, ชั่งสด, ชุมชน) เฉพาะเมื่อเปิดใช้งาน
const ActivityForm = lazy(() => import('./features/today/ActivityForm.jsx'))
const HistoryPage = lazy(() => import('./features/today/HistoryPage.jsx'))
const CalendarPage = lazy(() => import('./features/today/CalendarPage.jsx'))
const PlotsPage = lazy(() => import('./features/plots/PlotsPage.jsx'))
const PostsPage = lazy(() => import('./features/community/PostsPage.jsx'))
const ProductDetail = lazy(() => import('./features/stock/ProductDetail.jsx'))
const ReportsPage = lazy(() => import('./features/reports/ReportsPage.jsx'))
const WeighPage = lazy(() => import('./features/weigh/WeighPage.jsx'))
const LiveWeighPage = lazy(() => import('./features/weigh/LiveWeighPage.jsx'))
const SummaryPage = lazy(() => import('./features/weigh/SummaryPage.jsx'))
const BillView = lazy(() => import('./features/weigh/BillView.jsx'))
const BillsPage = lazy(() => import('./features/weigh/BillsPage.jsx'))

export const pages = [
  ['/', <TodayPage />],
  ['/activity/new/:typeId', <ActivityForm />],
  ['/activity/:id', <ActivityForm />],
  ['/history', <HistoryPage />],
  ['/calendar', <CalendarPage />],
  ['/plots', <PlotsPage />],
  ['/posts', <PostsPage />],
  ['/stock', <StockPage />],
  ['/stock/:id', <ProductDetail />],
  ['/reports', <ReportsPage />],
  ['/weigh', <WeighPage />],
  ['/weigh/live', <LiveWeighPage />],
  ['/weigh/live/:code', <LiveWeighPage />],
  ['/weigh/summary', <SummaryPage />],
  ['/weigh/bill/:id', <BillView />],
  ['/weigh/bills', <BillsPage />],
  ['/settings', <SettingsPage />],
  ['/privacy', <PrivacyPage />],
  ['*', <Navigate to="/" replace />],
]
