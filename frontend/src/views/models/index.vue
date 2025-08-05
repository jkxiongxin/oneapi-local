<template>
  <div class="model-page skeuo-panel">
    <div class="model-toolbar skeuo-toolbar">
      <el-button type="primary" @click="openCreateDialog">新增模型</el-button>
      <el-button @click="refreshList">刷新</el-button>
    </div>
    <el-table :data="models" stripe class="skeuo-table" v-loading="loading">
      <el-table-column prop="name" label="名称" min-width="120" />
      <el-table-column prop="type" label="类型" min-width="100" />
      <el-table-column prop="providerName" label="提供商" min-width="120" />
      <el-table-column prop="isActive" label="状态" min-width="80">
        <template #default="scope">
          <el-tag :type="scope.row.isActive ? 'success' : 'info'">
            {{ scope.row.isActive ? '已激活' : '未激活' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" min-width="180">
        <template #default="scope">
          <el-button size="small" @click="editModel(scope.row)">编辑</el-button>
          <el-button size="small" type="danger" @click="deleteModel(scope.row)">删除</el-button>
          <el-button size="small" :type="scope.row.isActive ? 'warning' : 'success'" @click="toggleActive(scope.row)">
            {{ scope.row.isActive ? '停用' : '激活' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogMode === 'create' ? '新增模型' : '编辑模型'" width="400px" class="skeuo-dialog">
      <el-form :model="form" label-width="80px">
        <el-form-item label="名称">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="类型">
          <el-input v-model="form.type" />
        </el-form-item>
        <el-form-item label="提供商">
          <el-select v-model="form.providerId" placeholder="请选择提供商">
            <el-option v-for="p in providers" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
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
import { useModelStore } from '@/stores/model'
import { useProviderStore } from '@/stores/provider'
import { ElMessage, ElMessageBox } from 'element-plus'

const modelStore = useModelStore()
const providerStore = useProviderStore()
const models = computed(() => modelStore.models.map(m => ({ ...m, providerName: providerStore.getProviderById(m.providerId)?.name || '' })))
const providers = computed(() => providerStore.providers)
const loading = computed(() => modelStore.loading)

const dialogVisible = ref(false)
const dialogMode = ref<'create' | 'edit'>('create')
const form = ref({ id: '', name: '', type: '', providerId: '' })

function openCreateDialog() {
  dialogMode.value = 'create'
  form.value = { id: '', name: '', type: '', providerId: '' }
  dialogVisible.value = true
}

function editModel(row: any) {
  dialogMode.value = 'edit'
  form.value = { ...row }
  dialogVisible.value = true
}

async function submitForm() {
  try {
    if (dialogMode.value === 'create') {
      await modelStore.createModel({ name: form.value.name, type: form.value.type, providerId: form.value.providerId })
      ElMessage.success('新增成功')
    } else {
      await modelStore.updateModel(form.value.id, { name: form.value.name, type: form.value.type, providerId: form.value.providerId })
      ElMessage.success('更新成功')
    }
    dialogVisible.value = false
    refreshList()
  } catch (e) {}
}

async function deleteModel(row: any) {
  ElMessageBox.confirm(`确定要删除模型「${row.name}」吗？`, '提示', { type: 'warning' })
    .then(async () => {
      await modelStore.deleteModel(row.id)
      ElMessage.success('删除成功')
      refreshList()
    })
    .catch(() => {})
}

async function toggleActive(row: any) {
  if (row.isActive) {
    await modelStore.deactivateModel(row.id)
    ElMessage.success('已停用')
  } else {
    await modelStore.activateModel(row.id)
    ElMessage.success('已激活')
  }
  refreshList()
}

function refreshList() {
  modelStore.fetchModels()
  providerStore.fetchProviders()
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