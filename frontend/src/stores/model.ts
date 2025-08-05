import { defineStore } from 'pinia'
import type { Model, CreateModelRequest, UpdateModelRequest } from '@/types'
import * as modelApi from '@/api/model'

interface ModelState {
  models: Model[]
  currentModel: Model | null
  loading: boolean
}

export const useModelStore = defineStore('model', {
  state: (): ModelState => ({
    models: [],
    currentModel: null,
    loading: false
  }),

  getters: {
    activeModels: (state) => state.models.filter(m => m.isActive),
    getModelById: (state) => (id: string) => state.models.find(m => m.id === id)
  },

  actions: {
    async fetchModels() {
      try {
        this.loading = true
        const response = await modelApi.getModels()
        this.models = response.data || []
      } catch (error) {
        console.error('fetchModels error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async fetchModel(id: string) {
      try {
        this.loading = true
        const response = await modelApi.getModel(id)
        this.currentModel = response.data
        return response.data
      } catch (error) {
        console.error('fetchModel error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async createModel(data: CreateModelRequest) {
      try {
        this.loading = true
        const response = await modelApi.createModel(data)
        this.models.unshift(response.data)
        return response.data
      } catch (error) {
        console.error('createModel error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async updateModel(id: string, data: UpdateModelRequest) {
      try {
        this.loading = true
        const response = await modelApi.updateModel(id, data)
        const index = this.models.findIndex(m => m.id === id)
        if (index !== -1) {
          this.models[index] = response.data
        }
        if (this.currentModel?.id === id) {
          this.currentModel = response.data
        }
        return response.data
      } catch (error) {
        console.error('updateModel error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async deleteModel(id: string) {
      try {
        this.loading = true
        await modelApi.deleteModel(id)
        this.models = this.models.filter(m => m.id !== id)
        if (this.currentModel?.id === id) {
          this.currentModel = null
        }
      } catch (error) {
        console.error('deleteModel error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async activateModel(id: string) {
      try {
        const response = await modelApi.activateModel(id)
        const index = this.models.findIndex(m => m.id === id)
        if (index !== -1) {
          this.models[index] = response.data
        }
        if (this.currentModel?.id === id) {
          this.currentModel = response.data
        }
        return response.data
      } catch (error) {
        console.error('activateModel error:', error)
        throw error
      }
    },

    async deactivateModel(id: string) {
      try {
        const response = await modelApi.deactivateModel(id)
        const index = this.models.findIndex(m => m.id === id)
        if (index !== -1) {
          this.models[index] = response.data
        }
        if (this.currentModel?.id === id) {
          this.currentModel = response.data
        }
        return response.data
      } catch (error) {
        console.error('deactivateModel error:', error)
        throw error
      }
    },

    clearCurrentModel() {
      this.currentModel = null
    }
  }
}) 