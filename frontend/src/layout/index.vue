<template>
  <div class="layout-container">
    <!-- 顶部导航栏 -->
    <header class="layout-header">
      <div class="header-left">
        <div class="logo">
          <el-icon class="logo-icon">
            <Connection />
          </el-icon>
          <span>OneAPI</span>
        </div>
        <el-icon 
          class="sidebar-toggle" 
          @click="toggleSidebar"
        >
          <component :is="sidebarCollapsed ? 'Expand' : 'Fold'" />
        </el-icon>
      </div>
      
      <div class="header-right">
        <el-tooltip content="切换主题" placement="bottom">
          <el-icon 
            class="theme-toggle" 
            @click="toggleTheme"
          >
            <component :is="currentTheme === 'dark' ? 'Sunny' : 'Moon'" />
          </el-icon>
        </el-tooltip>
        
        <el-tooltip content="全屏" placement="bottom">
          <el-icon 
            class="fullscreen-toggle" 
            @click="toggleFullscreen"
          >
            <FullScreen />
          </el-icon>
        </el-tooltip>
      </div>
    </header>

    <!-- 主体内容 -->
    <div class="layout-main">
      <!-- 侧边栏 -->
      <aside 
        class="layout-sidebar" 
        :class="{ collapsed: sidebarCollapsed }"
      >
        <el-menu
          :default-active="activeMenu"
          class="sidebar-menu"
          :collapse="sidebarCollapsed"
          :unique-opened="true"
          router
        >
          <template v-for="route in menuRoutes" :key="route.path">
            <el-sub-menu 
              v-if="route.children && route.children.length > 1" 
              :index="route.path"
            >
              <template #title>
                <el-icon class="menu-icon">
                  <component :is="route.meta?.icon || 'Menu'" />
                </el-icon>
                <span class="menu-title">{{ route.meta?.title }}</span>
              </template>
              
              <el-menu-item
                v-for="child in route.children"
                :key="child.path"
                :index="child.path"
                v-show="!child.meta?.hidden"
              >
                <el-icon class="menu-icon">
                  <component :is="child.meta?.icon || 'Document'" />
                </el-icon>
                <span class="menu-title">{{ child.meta?.title }}</span>
              </el-menu-item>
            </el-sub-menu>
            
            <el-menu-item 
              v-else-if="route.children && route.children.length === 1"
              :index="route.children[0].path"
            >
              <el-icon class="menu-icon">
                <component :is="route.meta?.icon || 'Menu'" />
              </el-icon>
              <span class="menu-title">{{ route.meta?.title }}</span>
            </el-menu-item>
            
            <el-menu-item 
              v-else
              :index="route.path"
            >
              <el-icon class="menu-icon">
                <component :is="route.meta?.icon || 'Menu'" />
              </el-icon>
              <span class="menu-title">{{ route.meta?.title }}</span>
            </el-menu-item>
          </template>
        </el-menu>
      </aside>

      <!-- 内容区域 -->
      <div class="layout-content">
        <!-- 面包屑导航 -->
        <div class="layout-breadcrumb" v-if="showBreadcrumb">
          <el-breadcrumb separator="/">
            <el-breadcrumb-item
              v-for="(item, index) in breadcrumbList"
              :key="item.path"
              :to="index < breadcrumbList.length - 1 ? { path: item.path } : undefined"
            >
              {{ item.title }}
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <!-- 页面内容 -->
        <main class="layout-page">
          <router-view v-slot="{ Component, route }">
            <transition name="fade" mode="out-in">
              <keep-alive>
                <component :is="Component" :key="route.path" />
              </keep-alive>
            </transition>
          </router-view>
        </main>
      </div>
    </div>

    <!-- 移动端遮罩 -->
    <div 
      v-if="isMobile && !sidebarCollapsed" 
      class="layout-overlay"
      @click="closeSidebar"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()

// 计算属性
const sidebarCollapsed = computed(() => appStore.sidebarCollapsed)
const currentTheme = computed(() => appStore.currentTheme)
const isMobile = ref(false)

// 当前激活的菜单项
const activeMenu = computed(() => {
  const { path } = route
  return path
})

// 菜单路由（过滤掉隐藏的路由）
const menuRoutes = computed(() => {
  return router.getRoutes().filter(route => {
    return !route.meta?.hidden && 
           route.path !== '/' && 
           route.path !== '/:pathMatch(.*)*'
  })
})

// 面包屑导航列表
const breadcrumbList = computed(() => {
  const matched = route.matched.filter(item => item.meta?.title)
  const breadcrumbs = matched.map(item => ({
    path: item.path,
    title: item.meta?.title || ''
  }))
  
  return breadcrumbs
})

// 是否显示面包屑
const showBreadcrumb = computed(() => {
  return breadcrumbList.value.length > 1
})

// 方法
const toggleSidebar = () => {
  appStore.toggleSidebar()
}

const closeSidebar = () => {
  if (isMobile.value) {
    appStore.setSidebarCollapsed(true)
  }
}

const toggleTheme = () => {
  const newTheme = currentTheme.value === 'light' ? 'dark' : 'light'
  appStore.setTheme(newTheme)
}

const toggleFullscreen = () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
  } else {
    document.exitFullscreen()
  }
}

// 检测是否为移动端
const checkMobile = () => {
  isMobile.value = window.innerWidth < 768
  if (isMobile.value && !sidebarCollapsed.value) {
    appStore.setSidebarCollapsed(true)
  }
}

// 监听窗口大小变化
const handleResize = () => {
  checkMobile()
}

onMounted(() => {
  checkMobile()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<style lang="scss" scoped>
@import '@/styles/layout.scss';

.layout-overlay {
  position: fixed;
  top: var(--header-height);
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.3);
  z-index: 1100;
}

@media (max-width: 768px) {
  .layout-sidebar {
    position: fixed;
    top: var(--header-height);
    left: 0;
    bottom: 0;
    z-index: 1200;
    transform: translateX(-100%);
    transition: transform var(--transition-base);

    &:not(.collapsed) {
      transform: translateX(0);
    }
  }
}
</style>