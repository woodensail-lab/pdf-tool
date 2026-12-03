import {
  Combine,
  FileImage,
  FileMinus,
  FileOutput,
  Hash,
  ImagePlus,
  Lock,
  Minimize2,
  PenLine,
  RotateCw,
  Scissors,
  Stamp,
  Unlock,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { CompressTool } from '@/tools/compress'
import { DecryptTool } from '@/tools/decrypt'
import { DeletePagesTool } from '@/tools/delete-pages'
import { EncryptTool } from '@/tools/encrypt'
import { ExtractPagesTool } from '@/tools/extract-pages'
import { ImagesToPdfTool } from '@/tools/images-to-pdf'
import { MergeTool } from '@/tools/merge'
import { PageNumbersTool } from '@/tools/page-numbers'
import { PdfToImagesTool } from '@/tools/pdf-to-images'
import { RotatePagesTool } from '@/tools/rotate-pages'
import { SignTool } from '@/tools/sign'
import { SplitTool } from '@/tools/split'
import { WatermarkTool } from '@/tools/watermark'

export type ToolGroupId = 'organize' | 'convert' | 'edit' | 'security'

export type ToolGroup = { id: ToolGroupId; title: string; description: string }

export const toolGroups: ToolGroup[] = [
  { id: 'organize', title: '组织页面', description: '合并、拆分、删页、提取、旋转' },
  { id: 'convert', title: '转换格式', description: '图片与 PDF 互转，压缩体积' },
  { id: 'edit', title: '编辑与签署', description: '水印、页码、手写签名' },
  { id: 'security', title: '加密与解密', description: '加密码、去密码，全程在本机完成' },
]

export type ToolModule = {
  id: string
  name: string
  summary: string
  group: ToolGroupId
  icon: LucideIcon
  Component: ComponentType
}

/**
 * 工具的唯一事实源：首页分组网格与路由都由它生成，新增工具只改这里。
 */
export const tools: ToolModule[] = [
  {
    id: 'merge',
    name: '合并 PDF',
    summary: '把多个 PDF 按顺序合成一个，页面原样复制，不损失质量。',
    group: 'organize',
    icon: Combine,
    Component: MergeTool,
  },
  {
    id: 'split',
    name: '拆分 PDF',
    summary: '按页数或自定义切点把一份 PDF 拆成多个文件，多份自动打包成 ZIP。',
    group: 'organize',
    icon: Scissors,
    Component: SplitTool,
  },
  {
    id: 'delete-pages',
    name: '删除页面',
    summary: '点选不需要的页面直接删除，其余页面原样保留。',
    group: 'organize',
    icon: FileMinus,
    Component: DeletePagesTool,
  },
  {
    id: 'extract-pages',
    name: '提取页面',
    summary: '从一份 PDF 里挑出需要的页面，单独生成一份新文件。',
    group: 'organize',
    icon: FileOutput,
    Component: ExtractPagesTool,
  },
  {
    id: 'rotate-pages',
    name: '旋转页面',
    summary: '把扫歪或横向的页面转正，可整份旋转或只转选中页。',
    group: 'organize',
    icon: RotateCw,
    Component: RotatePagesTool,
  },
  {
    id: 'images-to-pdf',
    name: '图片转 PDF',
    summary: '多张 JPG / PNG / WebP 合成一份 PDF，可选 A4 或贴合图片。',
    group: 'convert',
    icon: ImagePlus,
    Component: ImagesToPdfTool,
  },
  {
    id: 'pdf-to-images',
    name: 'PDF 转图片',
    summary: '每页导出为 JPG 或 PNG，可选清晰度，多页自动打包 ZIP。',
    group: 'convert',
    icon: FileImage,
    Component: PdfToImagesTool,
  },
  {
    id: 'compress',
    name: '压缩 PDF',
    summary: '重新渲染以缩小体积，适合扫描件；会提示质量与体积的变化。',
    group: 'convert',
    icon: Minimize2,
    Component: CompressTool,
  },
  {
    id: 'watermark',
    name: '添加水印',
    summary: '实时预览平铺水印，直接拖动调整位置、角度、间距与透明度，支持中文。',
    group: 'edit',
    icon: Stamp,
    Component: WatermarkTool,
  },
  {
    id: 'page-numbers',
    name: '添加页码',
    summary: '页码直接拖到想放的位置，字号与格式实时预览，可只作用于部分页。',
    group: 'edit',
    icon: Hash,
    Component: PageNumbersTool,
  },
  {
    id: 'sign',
    name: '手写签名',
    summary: '手写签名或上传图片，拖到任意位置、缩放旋转后再下载，所见即所得。',
    group: 'edit',
    icon: PenLine,
    Component: SignTool,
  },
  {
    id: 'encrypt',
    name: '加密 PDF',
    summary: '设置打开密码，AES-256 加密，密码不离开本机。',
    group: 'security',
    icon: Lock,
    Component: EncryptTool,
  },
  {
    id: 'decrypt',
    name: '解密 PDF',
    summary: '输入已知密码后另存为无密码版本，不上传、不经第三方。',
    group: 'security',
    icon: Unlock,
    Component: DecryptTool,
  },
]

export function findTool(id: string | undefined): ToolModule | undefined {
  return tools.find((tool) => tool.id === id)
}

export function toolsOfGroup(group: ToolGroupId): ToolModule[] {
  return tools.filter((tool) => tool.group === group)
}