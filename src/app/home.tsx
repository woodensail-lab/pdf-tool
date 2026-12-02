import { Link } from 'react-router'
import { tools } from '@/tools/registry'

export function HomePage() {
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-900">浏览器里的 PDF 工具</h1>
        <p className="max-w-2xl text-neutral-600">
          选择文件即可处理，不上传、不注册。所有解析与写入都在你的设备上完成。
        </p>
      </section>

      <ul className="grid gap-4 sm:grid-cols-2">
        {tools.map((tool) => (
          <li key={tool.id}>
            <Link
              to={`/t/${tool.id}`}
              className="rounded-card flex h-full flex-col gap-3 border border-neutral-200 bg-white p-5 transition-colors hover:border-blue-300 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
                <tool.icon className="size-5" aria-hidden />
              </span>
              <span className="text-base font-medium text-neutral-900">{tool.name}</span>
              <span className="text-sm leading-relaxed text-neutral-600">{tool.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}