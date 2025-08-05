<template>
  <div class="apikey-page skeuo-panel">
    <div class="apikey-toolbar skeuo-toolbar">
      <el-button type="primary" @click="openCreateDialog">新增 API 密钥</el-button>
      <el-button @click="refreshList">刷新</el-button>
    </div>
    <el-table :data="apikeys" stripe class="skeuo-table" v-loading="loading">
      <el-table-column prop="name" label="名称" min-width="120" />
      <el-table-column prop="key" label="Key" min-width="180" />
      <el-table-column prop="isActive" label="状态" min-width="80">
        <template #default="scope">
          <el-tag :type="scope.row.isActive ? 'success' : 'info'">
            {{ scope.row.isActive ? '已激活' : '未激活' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="usage" label="用量" min-width="100" />
      <el-table-column label="操作" min-width="180">
        <template #default="scope">
          <el-button size="small" @click="editAPIKey(scope.row)">编辑</el-button>
          <el-button size="small" type="danger" @click="deleteAPIKey(scope.row)">删除</el-button>
          <el-button size="small" :type="scope.row.isActive ? 'warning' : 'success'" @click="toggleActive(scope.row)">
            {{ scope.row.isActive ? '停用' : '激活' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogMode === 'create' ? '新增 API 密钥' : '编辑 API 密钥'" width="400px" class="skeuo-dialog">
      <el-form :model="form" label-width="80px">
        <el-form-item label="名称">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="Key">
          <el-input v-model="form.key" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useAPIKeyStore } from '@/stores/apikey'
import { ElMessage, ElMessageBox } from 'element-plus'

const apikeyStore = useAPIKeyStore()
const apikeys = computed(() => apikeyStore.apikeys)
const loading = computed(() => apikeyStore.loading)

const dialogVisible = ref(false)
const dialogMode = ref<'create' | 'edit'>('create')
const form = ref({ id: '', name: '', key: '' })

function openCreateDialog() {
  dialogMode.value = 'create'
  form.value = { id: '', name: '', key: '' }
  dialogVisible.value = true
}

function editAPIKey(row: any) {
  dialogMode.value = 'edit'
  form.value = { ...row }
  dialogVisible.value = true
}

async function submitForm() {
  try {
    if (dialogMode.value === 'create') {
      await apikeyStore.createAPIKey({ name: form.value.name, key: form.value.key })
      ElMessage.success('新增成功')
    } else {
      await apikeyStore.updateAPIKey(form.value.id, { name: form.value.name, key: form.value.key })
      ElMessage.success('更新成功')
    }
    dialogVisible.value = false
    refreshList()
  } catch (e) {}
}

async function deleteAPIKey(row: any) {
  ElMessageBox.confirm(`确定要删除 API 密钥「${row.name}」吗？`, '提示', { type: 'warning' })
    .then(async () => {
      await apikeyStore.deleteAPIKey(row.id)
      ElMessage.success('删除成功')
      refreshList()
    })
    .catch(() => {})
}

async function toggleActive(row: any) {
  if (row.isActive) {
    await apikeyStore.deactivateAPIKey(row.id)
    ElMessage.success('已停用')
  } else {
    await apikeyStore.activateAPIKey(row.id)
    ElMessage.success('已激活')
  }
  refreshList()
}

function refreshList() {
  apikeyStore.fetchAPIKeys()
}

onMounted(() => {
  refreshList()
})
</script>

<style scoped lang="scss">
@import '@/styles/components.scss';
.skeuo-panel {
  background: #f8fafb;
  border-radius: 18px;
  box-shadow: 0 4px 16px 0 rgba(0,0,0,0.10), 0 1.5px 4px 0 rgba(0,0,0,0.08);
  padding: 24px;
  margin: 24px 0;
}
.skeuo-toolbar {
  margin-bottom: 16px;
  display: flex;
  gap: 12px;
}
.skeuo-table {
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px 0 rgba(0,0,0,0.06);
}
.skeuo-dialog {
  border-radius: 16px;
  box-shadow: 0 4px 24px 0 rgba(0,0,0,0.13);
}
</style> 