import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import type { RouteMetaCustom } from '@/types'

declare module 'vue-router' {
  interface RouteMeta extends RouteMetaCustom {}
}

// 导入布局组件
const Layout = () => import('@/layout/index.vue')

// 路由配置
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/dashboard',
    component: Layout,
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: {
          title: '仪表盘',
          icon: 'Dashboard'
        }
      }
    ]
  },
  {
    path: '/providers',
    component: Layout,
    meta: {
      title: '提供商管理',
      icon: 'Connection'
    },
    children: [
      {
        path: '',
        name: 'ProviderList',
        component: () => import('@/views/providers/index.vue'),
        meta: {
          title: '提供商列表',
          icon: 'List'
        }
      },
      {
        path: 'create',
        name: 'ProviderCreate',
        component: () => import('@/views/providers/create.vue'),
        meta: {
          title: '创建提供商',
          icon: 'Plus',
          hidden: true
        }
      },
      {
        path: ':id/edit',
        name: 'ProviderEdit',
        component: () => import('@/views/providers/edit.vue'),
        meta: {
          title: '编辑提供商',
          icon: 'Edit',
          hidden: true
        }
      }
    ]
  },
  {
    path: '/models',
    component: Layout,
    meta: {
      title: '模型管理',
      icon: 'Cpu'
    },
    children: [
      {
        path: '',
        name: 'ModelList',
        component: () => import('@/views/models/index.vue'),
        meta: {
          title: '模型列表',
          icon: 'List'
        }
      },
      {
        path: 'create',
        name: 'ModelCreate',
        component: () => import('@/views/models/create.vue'),
        meta: {
          title: '创建模型',
          icon: 'Plus',
          hidden: true
        }
      },
      {
        path: ':id/edit',
        name: 'ModelEdit',
        component: () => import('@/views/models/edit.vue'),
        meta: {
          title: '编辑模型',
          icon: 'Edit',
          hidden: true
        }
      }
    ]
  },
  {
    path: '/apikeys',
    component: Layout,
    meta: {
      title: 'API密钥管理',
      icon: 'Key'
    },
    children: [
      {
        path: '',
        name: 'APIKeyList',
        component: () => import('@/views/apikeys/index.vue'),
        meta: {
          title: 'API密钥列表',
          icon: 'List'
        }
      },
      {
        path: 'create',
        name: 'APIKeyCreate',
        component: () => import('@/views/apikeys/create.vue'),
        meta: {
          title: '创建API密钥',
          icon: 'Plus',
          hidden: true
        }
      },
      {
        path: ':id/edit',
        name: 'APIKeyEdit',
        component: () => import('@/views/apikeys/edit.vue'),
        meta: {
          title: '编辑API密钥',
          icon: 'Edit',
          hidden: true
        }
      }
    ]
  },
  {
    path: '/aggregations',
    component: Layout,
    meta: {
      title: '聚合模型管理',
      icon: 'Connection'
    },
    children: [
      {
        path: '',
        name: 'AggregationList',
        component: () => import('@/views/aggregations/index.vue'),
        meta: {
          title: '聚合模型列表',
          icon: 'List'
        }
      },
      {
        path: 'create',
        name: 'AggregationCreate',
        component: () => import('@/views/aggregations/create.vue'),
        meta: {
          title: '创建聚合模型',
          icon: 'Plus',
          hidden: true
        }
      },
      {
        path: ':name/edit',
        name: 'AggregationEdit',
        component: () => import('@/views/aggregations/edit.vue'),
        meta: {
          title: '编辑聚合模型',
          icon: 'Edit',
          hidden: true
        }
      }
    ]
  },
  {
    path: '/usage',
    component: Layout,
    meta: {
      title: '使用统计',
      icon: 'TrendCharts'
    },
    children: [
      {
        path: '',
        name: 'UsageOverview',
        component: () => import('@/views/usage/index.vue'),
        meta: {
          title: '使用概览',
          icon: 'DataAnalysis'
        }
      },
      {
        path: 'details',
        name: 'UsageDetails',
        component: () => import('@/views/usage/details.vue'),
        meta: {
          title: '详细统计',
          icon: 'DataBoard'
        }
      }
    ]
  },
  {
    path: '/system',
    component: Layout,
    meta: {
      title: '系统管理',
      icon: 'Setting'
    },
    children: [
      {
        path: 'health',
        name: 'SystemHealth',
        component: () => import('@/views/system/health.vue'),
        meta: {
          title: '系统健康',
          icon: 'CircleCheck'
        }
      },
      {
        path: 'config',
        name: 'SystemConfig',
        component: () => import('@/views/system/config.vue'),
        meta: {
          title: '系统配置',
          icon: 'Tools'
        }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: {
      title: '页面不存在',
      hidden: true
    }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    } else {
      return { top: 0 }
    }
  }
})

// 全局前置守卫
router.beforeEach((to, from, next) => {
  // 设置页面标题
  if (to.meta?.title) {
    document.title = `${to.meta.title} - OneAPI 管理后台`
  } else {
    document.title = 'OneAPI 管理后台'
  }
  
  next()
})

export default router