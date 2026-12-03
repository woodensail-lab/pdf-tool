// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { HomePage } from '@/app/home'
import { ToolPage } from '@/app/tool-page'

// 没有开 vitest globals，RTL 不会自动清理，手工在每例后卸载。
afterEach(cleanup)

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route index element={<HomePage />} />
        <Route path="t/:toolId" element={<ToolPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('首页', () => {
  it('按分组列出全部工具', () => {
    renderAt('/')
    expect(screen.getAllByText('组织页面').length).toBeGreaterThan(0)
    expect(screen.getAllByText('加密与解密').length).toBeGreaterThan(0)
    expect(screen.getByText('合并 PDF')).toBeTruthy()
    expect(screen.getByText('加密 PDF')).toBeTruthy()
    expect(screen.getByText('PDF 转图片')).toBeTruthy()
  })
})

describe('工具页', () => {
  it('未知工具给出提示而不是白屏', () => {
    renderAt('/t/not-exist')
    expect(screen.getByText('没有这个工具')).toBeTruthy()
  })

  it('合并工具渲染出上传区', () => {
    renderAt('/t/merge')
    expect(screen.getByText('拖入多个 PDF，或点下面的按钮选择')).toBeTruthy()
    expect(screen.getByText('文件不会离开你的设备')).toBeTruthy()
  })

  it('拆分工具渲染出上传区', () => {
    renderAt('/t/split')
    expect(screen.getByText('拖入一个 PDF，或点下面的按钮选择')).toBeTruthy()
  })

  it('水印工具渲染出上传区', () => {
    renderAt('/t/watermark')
    expect(screen.getByText('拖入一个 PDF，或点下面的按钮选择')).toBeTruthy()
  })

  it('页码工具渲染出上传区', () => {
    renderAt('/t/page-numbers')
    expect(screen.getByText('拖入一个 PDF，或点下面的按钮选择')).toBeTruthy()
  })

  it('签名工具渲染出上传区', () => {
    renderAt('/t/sign')
    expect(screen.getByText('拖入一个 PDF，或点下面的按钮选择')).toBeTruthy()
  })
})