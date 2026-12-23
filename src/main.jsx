import { applyTheme } from './theme.js'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router'
import '@fontsource/noto-sans-thai/400.css'
import '@fontsource/noto-sans-thai/500.css'
import '@fontsource/noto-sans-thai/600.css'
import '@fontsource/noto-sans-thai/700.css'
import '@fontsource/noto-sans-thai/800.css'
import './styles.css'
import './lib/install.js'
import { initAnalytics } from './lib/analytics.js'
import { initPwaAutoUpdate } from './lib/pwaUpdate.js'
import App from './App.jsx'
import { seedIfEmpty, setActiveGardenId } from './db/db.js'
import { getSetting } from './db/repo.js'
import { GardenContext } from './GardenContext.js'
import { UiProvider } from './components/ui.jsx'
import { AuthProvider } from './features/auth/AuthContext.jsx'
import { pages } from './routes.jsx'

function Root() {
  const [gardenId, setGardenId] = useState(null)
  useEffect(() => {
    navigator.storage?.persist?.()
    initAnalytics()
    initPwaAutoUpdate()
    seedIfEmpty().then(setGardenId)
    getSetting('theme', 'light').then(applyTheme)
  }, [])
  const handleGardenSwitch = (id) => {
    if (!id) return
    setActiveGardenId(id)
    setGardenId(id)
  }
  if (!gardenId) return <div className="boot">มีผล</div>
  return (
    <GardenContext.Provider value={gardenId}>
      <AuthProvider onGardenSwitch={handleGardenSwitch}>
        <UiProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<App />}>
                {pages.map(([path, el]) => <Route key={path} path={path} element={el} />)}
              </Route>
            </Routes>
          </BrowserRouter>
        </UiProvider>
      </AuthProvider>
    </GardenContext.Provider>
  )
}

createRoot(document.getElementById('root')).render(<StrictMode><Root /></StrictMode>)
