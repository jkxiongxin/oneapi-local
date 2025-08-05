// API 基础配置和通用函数
import axios from 'axios'
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import type { ApiResponse } from '@/types'
import { ElMessage, ElLoading } from 'element-plus'

// 创建 axios 实例
const service: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求拦截器
service.interceptors.request.use(
  (config) => {
    // 在这里可以添加认证 token
    // const token = localStorage.getItem('token')
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`
    // }
    
    return config
  },
  (error) => {
    console.error('Request error:', error)
    return Promise.reject(error)
  }
)

// 响应拦截器
service.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    const { data } = response
    
    // 如果是下载文件等特殊情况，直接返回response
    if (response.config.responseType === 'blob') {
      return response
    }
    
    // 检查业务状态码
    if (data.success === false) {
      ElMessage.error(data.error || '请求失败')
      return Promise.reject(new Error(data.error || '请求失败'))
    }
    
    return data
  },
  (error) => {
    console.error('Response error:', error)
    
    let message = '网络错误'
    
    if (error.response) {
      const { status, data } = error.response
      
      switch (status) {
        case 400:
          message = data?.error || '请求参数错误'
          break
        case 401:
          message = '未授权，请登录'
          // 可以在这里处理登录跳转
          break
        case 403:
          message = '拒绝访问'
          break
        case 404:
          message = '请求的资源不存在'
          break
        case 500:
          message = '服务器内部错误'
          break
        default:
          message = data?.error || `请求失败 (${status})`
      }
    } else if (error.code === 'ECONNABORTED') {
      message = '请求超时'
    } else if (error.message === 'Network Error') {
      message = '网络连接失败'
    }
    
    ElMessage.error(message)
    return Promise.reject(error)
  }
)

// 通用请求方法
export const request = {
  get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.get(url, config)
  },
  
  post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.post(url, data, config)
  },
  
  put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.put(url, data, config)
  },
  
  delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.delete(url, config)
  },
  
  patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return service.patch(url, data, config)
  }
}

// 带加载状态的请求方法
export const requestWithLoading = {
  async get<T = any>(url: string, config?: AxiosRequestConfig & { loadingText?: string }): Promise<ApiResponse<T>> {
    const loading = ElLoading.service({
      text: config?.loadingText || '加载中...'
    })
    
    try {
      const result = await service.get(url, config)
      return result
    } finally {
      loading.close()
    }
  },
  
  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig & { loadingText?: string }): Promise<ApiResponse<T>> {
    const loading = ElLoading.service({
      text: config?.loadingText || '提交中...'
    })
    
    try {
      const result = await service.post(url, data, config)
      return result
    } finally {
      loading.close()
    }
  },
  
  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig & { loadingText?: string }): Promise<ApiResponse<T>> {
    const loading = ElLoading.service({
      text: config?.loadingText || '更新中...'
    })
    
    try {
      const result = await service.put(url, data, config)
      return result
    } finally {
      loading.close()
    }
  },
  
  async delete<T = any>(url: string, config?: AxiosRequestConfig & { loadingText?: string }): Promise<ApiResponse<T>> {
    const loading = ElLoading.service({
      text: config?.loadingText || '删除中...'
    })
    
    try {
      const result = await service.delete(url, config)
      return result
    } finally {
      loading.close()
    }
  }
}

export default service