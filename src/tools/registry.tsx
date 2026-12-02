import { Combine, Scissors, type LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import { MergeTool } from '@/tools/merge'
import { SplitTool } from '@/tools/split'

export type ToolGroup = '组织' | '转换' | '编辑' | '安全'

export type ToolModule = {
  id: string
  name: string
  summary: string
  group: ToolGroup
  icon: LucideIcon
  Component: ComponentType
}

/**
 * 工具的唯一事实源：首页网格与路由都由它生成，新增工具只改这里。
 */
export const tools: ToolModule[] = [
  {
    id: 'merge',
    name: '合并 PDF',
    summary: '把多个 PDF 按顺序合成一个，页面原样复制，不损失质量。',
    group: '组织',
    icon: Combine,
    Component: MergeTool,
  },
  {
    id: 'split',
    name: '拆分 PDF',
    summary: '按页码范围把一份 PDF 拆成多个文件，多段时自动打包成 ZIP。',
    group: '组织',
    icon: Scissors,
    Component: SplitTool,
  },
]

export function findTool(id: string | undefined): ToolModule | undefined {
  return tools.find((tool) => tool.id === id)
}