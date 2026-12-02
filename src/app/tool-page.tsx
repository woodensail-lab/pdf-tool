import { Link, useParams } from 'react-router'
import { findTool } from '@/tools/registry'

export function ToolPage() {
  const { toolId } = useParams()
  const tool = findTool(toolId)

  if (!tool) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">没有这个工具</h1>
        <Link to="/" className="text-sm text-blue-600 hover:underline">
          返回全部工具
        </Link>
      </div>
    )
  }

  const Tool = tool.Component

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <Link to="/" className="text-sm text-neutral-500 hover:text-neutral-800">
          ← 全部工具
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{tool.name}</h1>
        <p className="text-neutral-600">{tool.summary}</p>
      </header>
      <Tool />
    </div>
  )
}