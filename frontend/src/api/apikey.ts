// APIKey 相关 API
import { request } from './index'
import type { APIKey, CreateAPIKeyRequest, UpdateAPIKeyRequest, ApiResponse } from '@/types'

// 获取 APIKey 列表
export const getAPIKeys = (): Promise<ApiResponse<APIKey[]>> => {
  return request.get('/apikeys')
}

// 根据ID获取 APIKey
export const getAPIKey = (id: string): Promise<ApiResponse<APIKey>> => {
  return request.get(`/apikeys/${id}`)
}

// 创建 APIKey
export const createAPIKey = (data: CreateAPIKeyRequest): Promise<ApiResponse<APIKey>> => {
  return request.post('/apikeys', data)
}

// 更新 APIKey
export const updateAPIKey = (id: string, data: UpdateAPIKeyRequest): Promise<ApiResponse<APIKey>> => {
  return request.put(`/apikeys/${id}`, data)
}

// 删除 APIKey
export const deleteAPIKey = (id: string): Promise<ApiResponse<void>> => {
  return request.delete(`/apikeys/${id}`)
}

// 激活 APIKey
export const activateAPIKey = (id: string): Promise<ApiResponse<APIKey>> => {
  return request.post(`/apikeys/${id}/activate`)
}

// 停用 APIKey
export const deactivateAPIKey = (id: string): Promise<ApiResponse<APIKey>> => {
  return request.post(`/apikeys/${id}/deactivate`)
} 