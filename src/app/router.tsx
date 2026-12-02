import { BrowserRouter, Route, Routes } from 'react-router'
import { HomePage } from '@/app/home'
import { Shell } from '@/app/shell'
import { ToolPage } from '@/app/tool-page'

export function App() {
  return (
    <BrowserRouter>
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