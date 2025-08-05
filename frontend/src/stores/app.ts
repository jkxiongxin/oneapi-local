import { defineStore } from 'pinia'
import type { AppState } from '@/types'

export const useAppStore = defineStore('app', {
  state: (): AppState => ({
    initialized: false,
    loading: false,
    sidebarCollapsed: false,
    theme: 'light',
    locale: 'zh-CN'
  }),

  getters: {
    isInitialized: (state) => state.initialized,
    isLoading: (state) => state.loading,
    isSidebarCollapsed: (state) => state.sidebarCollapsed,
    currentTheme: (state) => state.theme,
    currentLocale: (state) => state.locale
  },

  actions: {
    async initialize() {
      try {
        this.loading = true
        
        // 从localStorage恢复状态
        const savedState = localStorage.getItem('oneapi-app-state')
        if (savedState) {
          const parsed = JSON.parse(savedState)
          this.sidebarCollapsed = parsed.sidebarCollapsed ?? false
          this.theme = parsed.theme ?? 'light'
          this.locale = parsed.locale ?? 'zh-CN'
        }

        // 应用主题
        this.applyTheme()
        
        this.initialized = true
      } catch (error) {
        console.error('Failed to initialize app:', error)
      } finally {
        this.loading = false
      }
    },

    toggleSidebar() {
      this.sidebarCollapsed = !this.sidebarCollapsed
      this.saveState()
    },

    setSidebarCollapsed(collapsed: boolean) {
      this.sidebarCollapsed = collapsed
      this.saveState()
    },

    setTheme(theme: 'light' | 'dark' | 'auto') {
      this.theme = theme
      this.applyTheme()
      this.saveState()
    },

    setLocale(locale: 'zh-CN' | 'en-US') {
      this.locale = locale
      this.saveState()
    },

    setLoading(loading: boolean) {
      this.loading = loading
    },

    applyTheme() {
      const html = document.documentElement
      
      if (this.theme === 'dark') {
        html.classList.add('dark')
      } else if (this.theme === 'light') {
        html.classList.remove('dark')
      } else {
        // auto mode - follow system preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        if (prefersDark) {
          html.classList.add('dark')
        } else {
          html.classList.remove('dark')
        }
      }
    },

    saveState() {
      const state = {
        sidebarCollapsed: this.sidebarCollapsed,
        theme: this.theme,
        locale: this.locale
      }
      localStorage.setItem('oneapi-app-state', JSON.stringify(state))
    }
  }
})