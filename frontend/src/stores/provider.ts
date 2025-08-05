import { defineStore } from 'pinia'
import type { Provider, CreateProviderRequest, UpdateProviderRequest, ProviderTestResult, ProviderStats } from '@/types'
import * as providerApi from '@/api/provider'

interface ProviderState {
  providers: Provider[]
  currentProvider: Provider | null
  loading: boolean
  stats: ProviderStats | null
}

export const useProviderStore = defineStore('provider', {
  state: (): ProviderState => ({
    providers: [],
    currentProvider: null,
    loading: false,
    stats: null
  }),

  getters: {
    activeProviders: (state) => state.providers.filter(p => p.isActive),
    providersByType: (state) => {
      const grouped: Record<string, Provider[]> = {}
      state.providers.forEach(provider => {
        if (!grouped[provider.type]) {
          grouped[provider.type] = []
        }
        grouped[provider.type].push(provider)
      })
      return grouped
    },
    getProviderById: (state) => (id: string) => state.providers.find(p => p.id === id)
  },

  actions: {
    async fetchProviders(activeOnly = false) {
      try {
        this.loading = true
        const response = await providerApi.getProviders(activeOnly)
        this.providers = response.data || []
      } catch (error) {
        console.error('fetchProviders error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async fetchProvider(id: string) {
      try {
        this.loading = true
        const response = await providerApi.getProvider(id)
        this.currentProvider = response.data
        return response.data
      } catch (error) {
        console.error('fetchProvider error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async createProvider(data: CreateProviderRequest) {
      try {
        this.loading = true
        const response = await providerApi.createProvider(data)
        this.providers.unshift(response.data)
        return response.data
      } catch (error) {
        console.error('createProvider error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async updateProvider(id: string, data: UpdateProviderRequest) {
      try {
        this.loading = true
        const response = await providerApi.updateProvider(id, data)
        const index = this.providers.findIndex(p => p.id === id)
        if (index !== -1) {
          this.providers[index] = response.data
        }
        if (this.currentProvider?.id === id) {
          this.currentProvider = response.data
        }
        return response.data
      } catch (error) {
        console.error('updateProvider error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async deleteProvider(id: string) {
      try {
        this.loading = true
        await providerApi.deleteProvider(id)
        this.providers = this.providers.filter(p => p.id !== id)
        if (this.currentProvider?.id === id) {
          this.currentProvider = null
        }
      } catch (error) {
        console.error('deleteProvider error:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async testProvider(id: string): Promise<ProviderTestResult> {
      try {
        const response = await providerApi.testProvider(id)
        return response.data
      } catch (error) {
        console.error('testProvider error:', error)
        throw error
      }
    },

    async activateProvider(id: string) {
      try {
        const response = await providerApi.activateProvider(id)
        const index = this.providers.findIndex(p => p.id === id)
        if (index !== -1) {
          this.providers[index] = response.data
        }
        if (this.currentProvider?.id === id) {
          this.currentProvider = response.data
        }
        return response.data
      } catch (error) {
        console.error('activateProvider error:', error)
        throw error
      }
    },

    async deactivateProvider(id: string) {
      try {
        const response = await providerApi.deactivateProvider(id)
        const index = this.providers.findIndex(p => p.id === id)
        if (index !== -1) {
          this.providers[index] = response.data
        }
        if (this.currentProvider?.id === id) {
          this.currentProvider = response.data
        }
        return response.data
      } catch (error) {
        console.error('deactivateProvider error:', error)
        throw error
      }
    },

    async fetchProvidersByType(type: string, activeOnly = false) {
      try {
        const response = await providerApi.getProvidersByType(type, activeOnly)
        return response.data || []
      } catch (error) {
        console.error('fetchProvidersByType error:', error)
        throw error
      }
    },

    async fetchProviderStats() {
      try {
        const response = await providerApi.getProviderStats()
        this.stats = response.data
        return response.data
      } catch (error) {
        console.error('fetchProviderStats error:', error)
        throw error
      }
    },

    async refreshCache() {
      try {
        await providerApi.refreshCache()
      } catch (error) {
        console.error('refreshCache error:', error)
        throw error
      }
    },

    clearCurrentProvider() {
      this.currentProvider = null
    }
  }
})