import SettingsPage from './features/settings/SettingsPage.jsx'
import WeighPage from './features/weigh/WeighPage.jsx'
import LiveWeighPage from './features/weigh/LiveWeighPage.jsx'
import SummaryPage from './features/weigh/SummaryPage.jsx'
import BillView from './features/weigh/BillView.jsx'
import BillsPage from './features/weigh/BillsPage.jsx'
import ReportsPage from './features/reports/ReportsPage.jsx'
import TodayPage from './features/today/TodayPage.jsx'
import ActivityForm from './features/today/ActivityForm.jsx'
import HistoryPage from './features/today/HistoryPage.jsx'
import CalendarPage from './features/today/CalendarPage.jsx'
import StockPage from './features/stock/StockPage.jsx'
import ProductDetail from './features/stock/ProductDetail.jsx'
import PlotsPage from './features/plots/PlotsPage.jsx'
import PostsPage from './features/community/PostsPage.jsx'
import PrivacyPage from './features/legal/PrivacyPolicy.jsx'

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
]
