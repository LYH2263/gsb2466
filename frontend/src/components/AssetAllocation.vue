<template>
  <div class="asset-allocation">
    <el-card class="allocation-card">
      <template #header>
        <div class="card-header">
          <span>配置分析</span>
        </div>
      </template>

      <div v-if="!latestRecord" class="empty-state">
        <el-empty description="暂无资产数据，请先添加资产记录">
          <el-button type="primary" @click="$emit('fill-demo')">填充示例数据</el-button>
        </el-empty>
      </div>

      <template v-else>
        <div class="allocation-content">
          <div class="chart-section">
            <v-chart
              class="donut-chart"
              :option="chartOption"
              autoresize
            />
          </div>

          <div class="config-section">
            <div class="config-title">目标占比设置</div>
            
            <div class="input-group">
              <div class="input-item">
                <div class="input-label">
                  <span class="color-dot cash"></span>
                  活钱
                </div>
                <el-input-number
                  v-model="localConfig.cashTarget"
                  :min="0"
                  :max="100"
                  :precision="1"
                  :step="0.5"
                  size="default"
                  class="target-input"
                />
                <span class="percent-sign">%</span>
              </div>

              <div class="input-item">
                <div class="input-label">
                  <span class="color-dot invest"></span>
                  长期投资
                </div>
                <el-input-number
                  v-model="localConfig.investTarget"
                  :min="0"
                  :max="100"
                  :precision="1"
                  :step="0.5"
                  size="default"
                  class="target-input"
                />
                <span class="percent-sign">%</span>
              </div>

              <div class="input-item">
                <div class="input-label">
                  <span class="color-dot bond"></span>
                  稳定债券
                </div>
                <el-input-number
                  v-model="localConfig.bondTarget"
                  :min="0"
                  :max="100"
                  :precision="1"
                  :step="0.5"
                  size="default"
                  class="target-input"
                />
                <span class="percent-sign">%</span>
              </div>
            </div>

            <div class="sum-row" :class="{ invalid: !isLocalValid }">
              <span>合计：{{ totalSum.toFixed(1) }}%</span>
              <span v-if="!isLocalValid" class="error-text">需等于 100%</span>
            </div>

            <el-button
              type="primary"
              :disabled="!isLocalValid || isSaving"
              :loading="isSaving"
              class="apply-btn"
              @click="handleApply"
            >
              应用设置
            </el-button>
          </div>
        </div>

        <div class="deviation-section">
          <div class="section-title">偏离分析</div>
          <div class="deviation-list">
            <div
              v-for="item in deviationItems"
              :key="item.key"
              class="deviation-item"
              :class="{ warning: item.isWarning }"
            >
              <div class="deviation-label">
                <span class="color-dot" :class="item.key"></span>
                {{ item.label }}
              </div>
              <div class="deviation-values">
                <div class="value-row">
                  <span class="value-label">当前：</span>
                  <span class="value-num">{{ item.current.toFixed(1) }}%</span>
                </div>
                <div class="value-row">
                  <span class="value-label">目标：</span>
                  <span class="value-num">{{ item.target.toFixed(1) }}%</span>
                </div>
                <div class="value-row deviation">
                  <span class="value-label">偏离：</span>
                  <span class="value-num" :class="{ positive: item.deviation > 0, negative: item.deviation < 0 }">
                    {{ item.deviation > 0 ? '+' : '' }}{{ item.deviation.toFixed(1) }}%
                  </span>
                  <el-tag
                    v-if="item.isWarning"
                    type="danger"
                    size="small"
                    effect="light"
                    class="warning-tag"
                  >
                    建议再平衡
                  </el-tag>
                </div>
                <div class="value-row">
                  <span class="value-label">金额：</span>
                  <span class="value-num">{{ formatMoney(item.amount) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { PieChart } from 'echarts/charts'
import {
  TooltipComponent,
  LegendComponent,
  TitleComponent
} from 'echarts/components'
import VChart from 'vue-echarts'
import { ElMessage } from 'element-plus'
import { useAllocationConfig } from '../composables/useAllocationConfig'
import type { AssetRecord, AllocationConfig } from '../types'

use([
  CanvasRenderer,
  PieChart,
  TooltipComponent,
  LegendComponent,
  TitleComponent
])

interface Props {
  latestRecord: AssetRecord | null
}

const props = defineProps<Props>()

defineEmits<{
  'fill-demo': []
}>()

const { config, fetchConfig, updateConfig } = useAllocationConfig()

const isSaving = ref(false)

const localConfig = ref<AllocationConfig>({
  cashTarget: 30,
  investTarget: 50,
  bondTarget: 20
})

const totalSum = computed(() => {
  return localConfig.value.cashTarget + localConfig.value.investTarget + localConfig.value.bondTarget
})

const isLocalValid = computed(() => {
  return Math.abs(totalSum.value - 100) < 0.1
})

const actualRatios = computed(() => {
  if (!props.latestRecord || props.latestRecord.total <= 0) {
    return { cash: 0, invest: 0, bond: 0 }
  }
  const total = props.latestRecord.total
  return {
    cash: (props.latestRecord.cash / total) * 100,
    invest: (props.latestRecord.longTermInvest / total) * 100,
    bond: (props.latestRecord.stableBond / total) * 100
  }
})

const deviationItems = computed(() => {
  if (!props.latestRecord) return []
  
  const items = [
    {
      key: 'cash',
      label: '活钱',
      current: actualRatios.value.cash,
      target: localConfig.value.cashTarget,
      deviation: actualRatios.value.cash - localConfig.value.cashTarget,
      amount: props.latestRecord.cash,
      isWarning: Math.abs(actualRatios.value.cash - localConfig.value.cashTarget) > 5
    },
    {
      key: 'invest',
      label: '长期投资',
      current: actualRatios.value.invest,
      target: localConfig.value.investTarget,
      deviation: actualRatios.value.invest - localConfig.value.investTarget,
      amount: props.latestRecord.longTermInvest,
      isWarning: Math.abs(actualRatios.value.invest - localConfig.value.investTarget) > 5
    },
    {
      key: 'bond',
      label: '稳定债券',
      current: actualRatios.value.bond,
      target: localConfig.value.bondTarget,
      deviation: actualRatios.value.bond - localConfig.value.bondTarget,
      amount: props.latestRecord.stableBond,
      isWarning: Math.abs(actualRatios.value.bond - localConfig.value.bondTarget) > 5
    }
  ]
  
  return items
})

const chartOption = computed(() => {
  if (!props.latestRecord) return {}

  const colors = {
    cash: '#67c23a',
    invest: '#e6a23c',
    bond: '#409eff'
  }

  const actualData = [
    { value: actualRatios.value.cash, name: '活钱(实际)', itemStyle: { color: colors.cash } },
    { value: actualRatios.value.invest, name: '长期投资(实际)', itemStyle: { color: colors.invest } },
    { value: actualRatios.value.bond, name: '稳定债券(实际)', itemStyle: { color: colors.bond } }
  ]

  const targetData = [
    { value: localConfig.value.cashTarget, name: '活钱(目标)', itemStyle: { color: colors.cash, opacity: 0.3 } },
    { value: localConfig.value.investTarget, name: '长期投资(目标)', itemStyle: { color: colors.invest, opacity: 0.3 } },
    { value: localConfig.value.bondTarget, name: '稳定债券(目标)', itemStyle: { color: colors.bond, opacity: 0.3 } }
  ]

  return {
    tooltip: {
      trigger: 'item',
      formatter: (params: any) => {
        return `<div style="font-weight:600;margin-bottom:4px;">${params.name}</div>
                <div>占比：${params.value.toFixed(1)}%</div>`
      }
    },
    legend: {
      orient: 'vertical',
      right: '5%',
      top: 'center',
      itemGap: 12,
      textStyle: {
        fontSize: 12
      },
      formatter: (name: string) => {
        const data = [...actualData, ...targetData]
        const item = data.find(d => d.name === name)
        if (item) {
          return `${name}: ${item.value.toFixed(1)}%`
        }
        return name
      }
    },
    series: [
      {
        name: '目标占比',
        type: 'pie',
        radius: ['0%', '40%'],
        center: ['35%', '50%'],
        label: {
          show: false
        },
        labelLine: {
          show: false
        },
        data: targetData,
        emphasis: {
          scale: false
        }
      },
      {
        name: '实际占比',
        type: 'pie',
        radius: ['55%', '75%'],
        center: ['35%', '50%'],
        label: {
          show: false
        },
        labelLine: {
          show: false
        },
        data: actualData,
        emphasis: {
          scale: true,
          scaleSize: 5
        }
      }
    ],
    graphic: [
      {
        type: 'text',
        left: '35%',
        top: '45%',
        style: {
          text: '实际 vs 目标',
          textAlign: 'center',
          fill: '#606266',
          fontSize: 12
        },
        position: [-40, 0]
      }
    ]
  }
})

const formatMoney = (value: number): string => {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2
  }).format(value)
}

const handleApply = async () => {
  if (!isLocalValid.value) return
  
  isSaving.value = true
  const result = await updateConfig(localConfig.value)
  isSaving.value = false
  
  if (result.success) {
    ElMessage.success('配置已更新')
  } else {
    ElMessage.error(result.error || '更新失败')
  }
}

watch(config, (newConfig) => {
  localConfig.value = { ...newConfig }
}, { immediate: true })

onMounted(() => {
  fetchConfig()
})
</script>

<style scoped>
.asset-allocation {
  margin-bottom: 20px;
}

.allocation-card {
  min-height: 400px;
}

.card-header {
  font-size: 16px;
  font-weight: 600;
}

.empty-state {
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.allocation-content {
  display: flex;
  gap: 24px;
  margin-bottom: 24px;
}

.chart-section {
  flex: 1;
  min-width: 0;
}

.donut-chart {
  height: 280px;
  width: 100%;
}

.config-section {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}

.config-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.input-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.input-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #606266;
  min-width: 70px;
}

.color-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.color-dot.cash {
  background-color: #67c23a;
}

.color-dot.invest {
  background-color: #e6a23c;
}

.color-dot.bond {
  background-color: #409eff;
}

.target-input {
  flex: 1;
}

.percent-sign {
  font-size: 14px;
  color: #606266;
}

.sum-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding: 8px 12px;
  background-color: #f5f7fa;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 600;
  color: #606266;
}

.sum-row.invalid {
  background-color: #fef0f0;
  color: #f56c6c;
}

.error-text {
  font-size: 12px;
  color: #f56c6c;
  font-weight: normal;
}

.apply-btn {
  margin-top: 16px;
  width: 100%;
}

.deviation-section {
  border-top: 1px solid #ebeef5;
  padding-top: 20px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
}

.deviation-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.deviation-item {
  padding: 16px;
  background-color: #fafafa;
  border-radius: 8px;
  border: 1px solid #ebeef5;
  transition: all 0.3s;
}

.deviation-item.warning {
  background-color: #fef0f0;
  border-color: #fbc4c4;
}

.deviation-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 12px;
}

.deviation-values {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.value-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.value-row.deviation {
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px dashed #dcdfe6;
}

.value-label {
  color: #909399;
}

.value-num {
  color: #303133;
  font-weight: 500;
}

.value-num.positive {
  color: #f56c6c;
}

.value-num.negative {
  color: #67c23a;
}

.warning-tag {
  margin-left: 8px;
}

@media (max-width: 900px) {
  .allocation-content {
    flex-direction: column;
  }

  .config-section {
    width: 100%;
  }

  .deviation-list {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .chart-section {
    height: 260px;
  }

  .donut-chart {
    height: 260px;
  }
}
</style>
