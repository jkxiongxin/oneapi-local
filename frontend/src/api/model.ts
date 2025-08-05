// 模型相关 API
import { request } from './index'
import type { Model, CreateModelRequest, UpdateModelRequest, ApiResponse } from '@/types'

// 获取模型列表
export const getModels = (): Promise<ApiResponse<Model[]>> => {
  return request.get('/models')
}

// 根据ID获取模型
export const getModel = (id: string): Promise<ApiResponse<Model>> => {
  return request.get(`/models/${id}`)
}

// 创建模型
export const createModel = (data: CreateModelRequest): Promise<ApiResponse<Model>> => {
  return request.post('/models', data)
}

// 更新模型
export const updateModel = (id: string, data: UpdateModelRequest): Promise<ApiResponse<Model>> => {
  return request.put(`/models/${id}`, data)
}

// 删除模型
export const deleteModel = (id: string): Promise<ApiResponse<void>> => {
  return request.delete(`/models/${id}`)
}

// 激活模型
export const activateModel = (id: string): Promise<ApiResponse<Model>> => {
  return request.post(`/models/${id}/activate`)
}

// 停用模型
export const deactivateModel = (id: string): Promise<ApiResponse<Model>> => {
  return request.post(`/models/${id}/deactivate`)
} 