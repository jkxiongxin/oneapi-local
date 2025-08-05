import { defineStore } from 'pinia'
import type { APIKey, CreateAPIKeyRequest, UpdateAPIKeyRequest } from '@/types'
import * as apikeyApi from '@/api/apikey'

interface APIKeyState {
  apikeys: APIKey[]
  currentAPIKey: APIKey | null
  loading: boolean
}

export const useAPIKeyStore = defineStore('apikey', {
  state: (): APIKeyState => ({
    apikeys: [],
    currentAPIKey: null,
    loading: false
  }),

  getters: {
    activeAPIKeys: (state) => state.apikeys.filter(a => a.isActive),
    getAPIKeyById: (state) => (id: string) => state.apikeys.find(a => a.id === id)
  },

  actions: {
    async fetchAPIKeys() {
      try {
        this.loading = true
        const response = await apikeyApi.getAPIKeys()
        this.apikeys = response.data || []
      } catch (error) {
        console.error('fetchAPIKeys error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async fetchAPIKey(id: string) {
      try {
        this.loading = true
        const response = await apikeyApi.getAPIKey(id)
        this.currentAPIKey = response.data
        return response.data
      } catch (error) {
        console.error('fetchAPIKey error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async createAPIKey(data: CreateAPIKeyRequest) {
      try {
        this.loading = true
        const response = await apikeyApi.createAPIKey(data)
        this.apikeys.unshift(response.data)
        return response.data
      } catch (error) {
        console.error('createAPIKey error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async updateAPIKey(id: string, data: UpdateAPIKeyRequest) {
      try {
        this.loading = true
        const response = await apikeyApi.updateAPIKey(id, data)
        const index = this.apikeys.findIndex(a => a.id === id)
        if (index !== -1) {
          this.apikeys[index] = response.data
        }
        if (this.currentAPIKey?.id === id) {
          this.currentAPIKey = response.data
        }
        return response.data
      } catch (error) {
        console.error('updateAPIKey error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async deleteAPIKey(id: string) {
      try {
        this.loading = true
        await apikeyApi.deleteAPIKey(id)
        this.apikeys = this.apikeys.filter(a => a.id !== id)
        if (this.currentAPIKey?.id === id) {
          this.currentAPIKey = null
        }
      } catch (error) {
        console.error('deleteAPIKey error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async activateAPIKey(id: string) {
      try {
        const response = await apikeyApi.activateAPIKey(id)
        const index = this.apikeys.findIndex(a => a.id === id)
        if (index !== -1) {
          this.apikeys[index] = response.data
        }
        if (this.currentAPIKey?.id === id) {
          this.currentAPIKey = response.data
        }
        return response.data
      } catch (error) {
        console.error('activateAPIKey error:', error)
        throw error
      }
    },

    async deactivateAPIKey(id: string) {
      try {
        const response = await apikeyApi.deactivateAPIKey(id)
        const index = this.apikeys.findIndex(a => a.id === id)
        if (index !== -1) {
          this.apikeys[index] = response.data
        }
        if (this.currentAPIKey?.id === id) {
          this.currentAPIKey = response.data
        }
        return response.data
      } catch (error) {
        console.error('deactivateAPIKey error:', error)
        throw error
      }
    },

    clearCurrentAPIKey() {
      this.currentAPIKey = null
    }
  }
}) 