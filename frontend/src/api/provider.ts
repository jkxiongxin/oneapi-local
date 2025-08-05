/*
 * @Author: 熊鑫
 * @Date: 2025-08-05 17:50:20
 * @LastEditors: 熊鑫
 * @LastEditTime: 2025-08-05 18:18:50
 * @Description: 
 */
// 提供商相关 API
import { request } from './index'
import type { 
  Provider, 
  CreateProviderRequest, 
  UpdateProviderRequest, 
  ProviderTestResult,
  ProviderStats,
  ApiResponse 
} from '@/types'

// 获取提供商列表
export const getProviders = (activeOnly = false): Promise<ApiResponse<Provider[]>> => {
  return request.get('/providers', {
    params: { active: activeOnly }
  })
}

// 根据ID获取提供商
export const getProvider = (id: string): Promise<ApiResponse<Provider>> => {
  return request.get(`/providers/${id}`)
}

// 根据类型获取提供商
export const getProvidersByType = (type: string, activeOnly = false): Promise<ApiResponse<Provider[]>> => {
  return request.get(`/providers/type/${type}`, {
    params: { active: activeOnly }
  })
}

// 创建提供商
export const createProvider = (data: CreateProviderRequest): Promise<ApiResponse<Provider>> => {
  return request.post('/providers', data)
}

// 更新提供商
export const updateProvider = (id: string, data: UpdateProviderRequest): Promise<ApiResponse<Provider>> => {
  return request.put(`/providers/${id}`, data)
}

// 删除提供商
export const deleteProvider = (id: string): Promise<ApiResponse<void>> => {
  return request.delete(`/providers/${id}`)
}

// 测试提供商连接
export const testProvider = (id: string): Promise<ApiResponse<ProviderTestResult>> => {
  return request.post(`/providers/${id}/test`)
}

// 激活提供商
export const activateProvider = (id: string): Promise<ApiResponse<Provider>> => {
  return request.post(`/providers/${id}/activate`)
}

// 停用提供商
export const deactivateProvider = (id: string): Promise<ApiResponse<Provider>> => {
  return request.post(`/providers/${id}/deactivate`)
}

// 获取提供商统计信息
export const getProviderStats = (): Promise<ApiResponse<ProviderStats>> => {
  return request.get('/providers/stats')
}

// 刷新提供商缓存
export const refreshCache = (): Promise<ApiResponse<void>> => {
  return request.post('/providers/cache/refresh')
}