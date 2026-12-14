import { Link, Outlet } from 'react-router'
import { labHomeUrl } from '@/app/lab-home'

export function Shell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
          <Link to="/" className="text-base font-semibold tracking-tight text-neutral-900">
            PDF 工作台
          </Link>
          <nav className="flex items-center gap-4">
            {labHomeUrl ? (
              <a href={labHomeUrl} className="text-sm text-neutral-500 hover:text-neutral-800">
                woodensail-lab
              </a>
            ) : null}
            <Link to="/" className="text-sm text-neutral-500 hover:text-neutral-800">
              全部工具
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-neutral-200 py-6 text-center text-xs text-neutral-500">
        所有处理都在浏览器内完成，文件不会上传到服务器。
      </footer>
    </div>
  )
}