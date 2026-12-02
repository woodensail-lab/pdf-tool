import { Link } from 'react-router'
import { toolGroups, toolsOfGroup } from '@/tools/registry'

export function HomePage() {
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-900">
          浏览器里的 PDF 工作台
        </h1>
        <p className="max-w-2xl text-neutral-600">
          13 个常用工具，全部在你的设备上完成：不上传、不注册、不留副本。
        </p>
      </section>

      <nav aria-label="工具分类" className="flex flex-wrap gap-2">
        {toolGroups.map((group) => (
          <a
            key={group.id}
            href={`#${group.id}`}
            className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-600 transition-colors hover:border-blue-300 hover:text-blue-700"
          >
            {group.title}
          </a>
        ))}
      </nav>

      {toolGroups.map((group) => (
        <section key={group.id} id={group.id} className="scroll-mt-24 space-y-4">
          <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-semibold tracking-tight text-neutral-900">{group.title}</h2>
            <p className="text-sm text-neutral-500">{group.description}</p>
          </header>

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {toolsOfGroup(group.id).map((tool) => (
              <li key={tool.id}>
                <Link
                  to={`/t/${tool.id}`}
                  className="rounded-card flex h-full items-start gap-3 border border-neutral-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                    <tool.icon className="size-4.5" aria-hidden />
                  </span>
                  <span className="min-w-0 space-y-1">
                    <span className="block text-sm font-medium text-neutral-900">{tool.name}</span>
                    <span className="line-clamp-2 block text-sm leading-relaxed text-neutral-600">
                      {tool.summary}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}