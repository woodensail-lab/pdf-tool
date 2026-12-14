import { BrowserRouter, Route, Routes } from 'react-router'
import { HomePage } from '@/app/home'
import { Shell } from '@/app/shell'
import { ToolPage } from '@/app/tool-page'

/** 部署在 /pdf-tool/ 时与 Vite 的 base 同源；dev 下为 '/'。 */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

export function App() {
  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<HomePage />} />
          <Route path="t/:toolId" element={<ToolPage />} />
          <Route path="*" element={<ToolPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}