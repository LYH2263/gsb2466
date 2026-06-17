<template>
  <div class="allocation-analysis">
    <el-card class="analysis-card">
      <template #header>
        <div class="card-header">
          <span>配置分析</span>
        </div>
      </template>

      <div v-if="!latestRecord" class="empty-state">
        <el-empty description="暂无资产记录，请先添加数据" />
      </div>

      <div v-else class="analysis-content">
        <div class="config-section">
          <div class="config-title">目标占比设置</div>
          <el-form label-width="90px" label-position="left" size="default">
            <el-form-item label="活钱">
              <el-input-number
                v-model="form.cashTarget"
                :min="0"
                :max="100"
                :step="0.1"
                :precision="1"
                controls-position="right"
              />
              <span class="percent-sign">%</span>
            </el-form-item>
            <el-form-item label="长期投资">
              <el-input-number
                v-model="form.longTermInvestTarget"
                :min="0"
                :max="100"
                :step="0.1"
                :precision="1"
                controls-position="right"
              />
              <span class="percent-sign">%</span>
            </el-form-item>
            <el-form-item label="稳定债券">
              <el-input-number
                v-model="form.stableBondTarget"
                :min="0"
                :max="100"
                :step="0.1"
                :precision="1"
                controls-position="right"
              />
              <span class="percent-sign">%</span>
            </el-form-item>
          </el-form>
          <div class="config-footer">
            <div class="sum-info" :class="{ 'sum-error': !isSumValid }">
              合计：{{ sumValue.toFixed(1) }}%
              <span v-if="!isSumValid">（需等于 100%）</span>
            </div>
            <el-button
              type="primary"
              :disabled="!isSumValid"
              @click="handleSave"
            >
              应用设置
            </el-button>
          </div>
        </div>

        <div v-if="hasTargetValues" class="chart-section">
          <v-chart
            class="ring-chart"
            :option="chartOption"
            autoresize
          />
        </div>

        <div v-if="hasTargetValues" class="deviation-section">
          <div class="deviation-title">偏离分析</div>
          <div
            v-for="item in deviationList"
            :key="item.key"
            class="deviation-item"
            :class="{ 'deviation-warning': item.isOverThreshold }"
          >
            <div class="deviation-label">
              <span class="dot" :style="{ background: item.color }"></span>
              {{ item.label }}
            </div>
            <div class="deviation-values">
              <span class="actual">实际 {{ item.actual.toFixed(1) }}%</span>
              <span class="target">目标 {{ item.target.toFixed(1) }}%</span>
              <span
                class="deviation-value"
                :class="{ 'over-threshold': item.isOverThreshold }"
              >
                {{ item.deviation >= 0 ? '+' : '' }}{{ item.deviation.toFixed(1) }}%
              </span>
            </div>
            <div v-if="item.isOverThreshold" class="rebalance-tip">
              ⚠ 建议再平衡
            </div>
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { PieChart } from 'echarts/charts'
import {
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  GraphicComponent
} from 'echarts/components'
import VChart from 'vue-echarts'
import type { AssetRecord, AllocationConfig } from '../types'

use([
  CanvasRenderer,
  PieChart,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  GraphicComponent
])

interface Props {
  latestRecord: AssetRecord | null
  allocationConfig: AllocationConfig | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'save-config': [config: { cashTarget: number; longTermInvestTarget: number; stableBondTarget: number }]
  'fetch-config': []
}>()

const form = ref({
  cashTarget: 0,
  longTermInvestTarget: 0,
  stableBondTarget: 0
})

watch(
  () => props.allocationConfig,
  (config) => {
    if (config) {
      form.value.cashTarget = config.cashTarget
      form.value.longTermInvestTarget = config.longTermInvestTarget
      form.value.stableBondTarget = config.stableBondTarget
    }
  },
  { immediate: true }
)

const sumValue = computed(() => {
  return form.value.cashTarget + form.value.longTermInvestTarget + form.value.stableBondTarget
})

const isSumValid = computed(() => {
  return Math.abs(sumValue.value - 100) < 0.05
})

const hasTargetValues = computed(() => {
  return form.value.cashTarget > 0 || form.value.longTermInvestTarget > 0 || form.value.stableBondTarget > 0
})

const actualPercent = computed(() => {
  if (!props.latestRecord || props.latestRecord.total <= 0) {
    return { cash: 0, longTermInvest: 0, stableBond: 0 }
  }
  const t = props.latestRecord.total
  return {
    cash: (props.latestRecord.cash / t) * 100,
    longTermInvest: (props.latestRecord.longTermInvest / t) * 100,
    stableBond: (props.latestRecord.stableBond / t) * 100
  }
})

const deviationList = computed(() => {
  if (!hasTargetValues.value) return []

  const items = [
    {
      key: 'cash',
      label: '活钱',
      color: '#67c23a',
      actual: actualPercent.value.cash,
      target: form.value.cashTarget,
      deviation: actualPercent.value.cash - form.value.cashTarget
    },
    {
      key: 'longTermInvest',
      label: '长期投资',
      color: '#e6a23c',
      actual: actualPercent.value.longTermInvest,
      target: form.value.longTermInvestTarget,
      deviation: actualPercent.value.longTermInvest - form.value.longTermInvestTarget
    },
    {
      key: 'stableBond',
      label: '稳定债券',
      color: '#409eff',
      actual: actualPercent.value.stableBond,
      target: form.value.stableBondTarget,
      deviation: actualPercent.value.stableBond - form.value.stableBondTarget
    }
  ]

  return items.map(item => ({
    ...item,
    isOverThreshold: Math.abs(item.deviation) > 5
  }))
})

const chartOption = computed(() => {
  if (!hasTargetValues.value || !props.latestRecord) return {}

  const categories = [
    { name: '活钱', color: '#67c23a', actual: actualPercent.value.cash, target: form.value.cashTarget },
    { name: '长期投资', color: '#e6a23c', actual: actualPercent.value.longTermInvest, target: form.value.longTermInvestTarget },
    { name: '稳定债券', color: '#409eff', actual: actualPercent.value.stableBond, target: form.value.stableBondTarget }
  ]

  const actualData = categories.map(c => ({
    value: Number(c.actual.toFixed(1)),
    name: c.name + '(实际)',
    itemStyle: { color: c.color }
  }))

  const targetData = categories.map(c => ({
    value: Number(c.target.toFixed(1)),
    name: c.name + '(目标)',
    itemStyle: {
      color: 'transparent',
      borderColor: c.color,
      borderWidth: 2,
      borderType: 'dashed'
    }
  }))

  return {
    tooltip: {
      trigger: 'item',
      formatter: (params: any) => {
        return `${params.name}: ${params.value}%`
      }
    },
    legend: {
      data: categories.map(c => c.name + '(实际)').concat(categories.map(c => c.name + '(目标)')),
      bottom: 0,
      textStyle: { fontSize: 11 }
    },
    series: [
      {
        name: '当前实际占比',
        type: 'pie',
        radius: ['35%', '55%'],
        center: ['50%', '45%'],
        label: {
          formatter: '{b}\n{c}%',
          fontSize: 11
        },
        data: actualData
      },
      {
        name: '目标占比',
        type: 'pie',
        radius: ['60%', '70%'],
        center: ['50%', '45%'],
        label: {
          formatter: '{b}\n{c}%',
          fontSize: 10,
          color: '#999'
        },
        data: targetData
      }
    ],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: '38%',
        style: {
          text: '配置分析',
          fontSize: 14,
          fontWeight: 'bold',
          fill: '#303133'
        }
      }
    ]
  }
})

const handleSave = async () => {
  if (!isSumValid.value) {
    ElMessage.warning('目标占比之和必须为 100%')
    return
  }
  emit('save-config', { ...form.value })
}

onMounted(() => {
  emit('fetch-config')
})
</script>

<style scoped>
.allocation-analysis {
  margin-bottom: 20px;
}

.card-header {
  font-size: 16px;
  font-weight: 600;
}

.empty-state {
  padding: 40px 0;
}

.analysis-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.config-section {
  grid-column: 1 / 2;
}

.config-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
}

.config-section :deep(.el-form-item) {
  margin-bottom: 12px;
}

.config-section :deep(.el-input-number) {
  width: 140px;
}

.percent-sign {
  margin-left: 8px;
  color: #606266;
  font-size: 14px;
}

.config-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #ebeef5;
}

.sum-info {
  font-size: 14px;
  color: #67c23a;
  font-weight: 500;
}

.sum-info.sum-error {
  color: #f56c6c;
}

.chart-section {
  grid-column: 2 / 3;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ring-chart {
  height: 360px;
  width: 100%;
}

.deviation-section {
  grid-column: 1 / -1;
  border-top: 1px solid #ebeef5;
  padding-top: 16px;
}

.deviation-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 12px;
}

.deviation-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 16px;
  border-radius: 8px;
  margin-bottom: 8px;
  background: #f5f7fa;
  transition: all 0.3s;
}

.deviation-item.deviation-warning {
  background: #fef0f0;
  border: 1px solid #fbc4c4;
}

.deviation-label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 90px;
  font-weight: 500;
  color: #303133;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}

.deviation-values {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: #606266;
}

.deviation-value {
  font-weight: 600;
  color: #67c23a;
}

.deviation-value.over-threshold {
  color: #f56c6c;
  font-weight: 700;
}

.rebalance-tip {
  margin-left: auto;
  color: #f56c6c;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

@media (max-width: 768px) {
  .analysis-content {
    grid-template-columns: 1fr;
  }

  .config-section {
    grid-column: 1;
  }

  .chart-section {
    grid-column: 1;
  }

  .deviation-section {
    grid-column: 1;
  }

  .deviation-item {
    flex-wrap: wrap;
  }

  .deviation-values {
    flex-wrap: wrap;
    gap: 8px;
  }

  .rebalance-tip {
    margin-left: 0;
    width: 100%;
    margin-top: 4px;
  }
}
</style>
