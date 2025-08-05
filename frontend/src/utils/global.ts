// 全局工具函数和属性设置
import type { App } from 'vue'
import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'

// 设置全局属性
export function setupGlobalProperties(app: App) {
  // 全局消息提示方法
  app.config.globalProperties.$message = ElMessage
  app.config.globalProperties.$msgbox = ElMessageBox
  app.config.globalProperties.$alert = ElMessageBox.alert
  app.config.globalProperties.$confirm = ElMessageBox.confirm
  app.config.globalProperties.$prompt = ElMessageBox.prompt
  app.config.globalProperties.$notify = ElNotification
}

// 格式化工具函数
export const formatUtils = {
  // 格式化日期时间
  formatDateTime(date: string | Date, format = 'YYYY-MM-DD HH:mm:ss'): string {
    if (!date) return '-'
    const dayjs = (window as any).dayjs || require('dayjs')
    return dayjs(date).format(format)
  },

  // 格式化文件大小
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  },

  // 格式化数字
  formatNumber(num: number, precision = 2): string {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(precision) + 'M'
    } else if (num >= 1000) {
      return (num / 1000).toFixed(precision) + 'K'
    }
    return num.toString()
  },

  // 格式化百分比
  formatPercent(value: number, precision = 1): string {
    return (value * 100).toFixed(precision) + '%'
  },

  // 格式化时长（秒）
  formatDuration(seconds: number): string {
    if (seconds < 60) {
      return `${seconds.toFixed(1)}s`
    } else if (seconds < 3600) {
      const minutes = Math.floor(seconds / 60)
      const remainingSeconds = seconds % 60
      return `${minutes}m ${remainingSeconds.toFixed(0)}s`
    } else {
      const hours = Math.floor(seconds / 3600)
      const minutes = Math.floor((seconds % 3600) / 60)
      return `${hours}h ${minutes}m`
    }
  }
}

// 验证工具函数
export const validateUtils = {
  // 验证邮箱
  isEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  },

  // 验证URL
  isURL(url: string): boolean {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  },

  // 验证IP地址
  isIP(ip: string): boolean {
    const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/
    return ipRegex.test(ip)
  },

  // 验证端口号
  isPort(port: number): boolean {
    return port >= 1 && port <= 65535
  }
}

// 状态相关工具函数
export const statusUtils = {
  // 获取状态对应的颜色
  getStatusColor(status: string): string {
    const statusColorMap: Record<string, string> = {
      'healthy': 'success',
      'active': 'success',
      'degraded': 'warning',
      'unhealthy': 'danger',
      'inactive': 'info',
      'error': 'danger',
      'critical': 'danger',
      'warning': 'warning'
    }
    return statusColorMap[status] || 'info'
  },

  // 获取状态对应的图标
  getStatusIcon(status: string): string {
    const statusIconMap: Record<string, string> = {
      'healthy': 'CircleCheck',
      'active': 'CircleCheck',
      'degraded': 'Warning',
      'unhealthy': 'CircleClose',
      'inactive': 'Remove',
      'error': 'CircleClose',
      'critical': 'CircleClose',
      'warning': 'Warning'
    }
    return statusIconMap[status] || 'QuestionFilled'
  },

  // 获取提供商类型对应的颜色
  getProviderTypeColor(type: string): string {
    const typeColorMap: Record<string, string> = {
      'openai': '#10a37f',
      'anthropic': '#d97706',
      'gemini': '#4285f4'
    }
    return typeColorMap[type] || '#6b7280'
  }
}

// 复制到剪贴板
export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
    } else {
      // 兼容旧浏览器
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.position = 'fixed'
      textArea.style.opacity = '0'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
    }
    ElMessage.success('已复制到剪贴板')
    return true
  } catch (error) {
    console.error('Failed to copy to clipboard:', error)
    ElMessage.error('复制失败')
    return false
  }
}

// 下载文件
export const downloadFile = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}

// 防抖函数
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number,
  immediate = false
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout | null = null
  
  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null
      if (!immediate) func(...args)
    }
    
    const callNow = immediate && !timeout
    
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(later, wait)
    
    if (callNow) func(...args)
  }
}

// 节流函数
export const throttle = <T extends (...args: any[]) => any>(
  func: T,
  limit: number
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean
  
  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      func.apply(this, args)
      inThrottle = true
      setTimeout(() => inThrottle = false, limit)
    }
  }
}

// 深拷贝
export const deepClone = <T>(obj: T): T => {
  if (obj === null || typeof obj !== 'object') return obj
  if (obj instanceof Date) return new Date(obj.getTime()) as unknown as T
  if (obj instanceof Array) return obj.map(item => deepClone(item)) as unknown as T
  if (typeof obj === 'object') {
    const clonedObj = {} as T
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        clonedObj[key] = deepClone(obj[key])
      }
    }
    return clonedObj
  }
  return obj
}