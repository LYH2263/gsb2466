<template>
  <div class="asset-allocation">
    <el-card class="allocation-card">
      <template #header>
        <div class="card-header">
          <span>配置分析</span>
        </div>
      </template>

      <div v-if="!latestRecord" class="empty-state">
        <el-empty description="暂无资产记录，无法进行配置分析">
          <el-button type="primary" @click="$emit('fill-demo')">填充示例数据</el-button>
        </el-empty>
      </div>

      <template v-else>
        <div class="allocation-content">
          <div class="allocation-chart">
            <v-chart
              class="chart"
              :option="chartOption"
              autoresize
            />
          </div>

          <div class="allocation-panel">
            <div class="target-section">
              <div class="section-title">目标占比设置</div>
              <el-form :model="targetForm" label-position="top">
                <el-form-item
                  label="活钱目标占比（%）"
                  :error="targetErrors.cash"
                >
                  <el-input-number
                    v-model="targetForm.cash"
                    :precision="1"
                    :min="0"
                    :max="100"
                    :step="1"
                    :controls="false"
                    style="width: 100%"
                    placeholder="0.0"
                    @change="handleTargetChange"
                  />
                </el-form-item>
                <el-form-item
                  label="长期投资目标占比（%）"
                  :error="targetErrors.longTermInvest"
                >
                  <el-input-number
                    v-model="targetForm.longTermInvest"
                    :precision="1"
                    :min="0"
                    :max="100"
                    :step="1"
                    :controls="false"
                    style="width: 100%"
                    placeholder="0.0"
                    @change="handleTargetChange"
                  />
                </el-form-item>
                <el-form-item
                  label="稳定债券目标占比（%）"
                  :error="targetErrors.stableBond"
                >
                  <el-input-number
                    v-model="targetForm.stableBond"
                    :precision="1"
                    :min="0"
                    :max="100"
                    :step="1"
                    :controls="false"
                    style="width: 100%"
                    placeholder="0.0"
                    @change="handleTargetChange"
                  />
                </el-form-item>
              </el-form>

              <div class="total-check" :class="{ 'invalid': !isTotalValid }">
                <span>合计：{{ totalPercent.toFixed(1) }}%</span>
                <span v-if="!isTotalValid" class="error-tip">（需等于100%）</span>
              </div>
            </div>

            <div class="deviation-section">
              <div class="section-title">偏离分析</div>
              <div class="deviation-list">
                <div
                  v-for="item in deviationItems"
                  :key="item.key"
                  class="deviation-item"
                  :class="{ 'warning': item.isWarning }"
                >
                  <div class="deviation-header">
                    <span class="deviation-label">
                      <span class="dot" :style="{ background: item.color }"></span>
                      {{ item.label }}
                    </span>
                    <span class="deviation-value" :class="{ 'positive': item.deviation > 0, 'negative': item.deviation < 0 }">
                      {{ item.deviation > 0 ? '+' : '' }}{{ item.deviation.toFixed(1) }}%
                    </span>
                  </div>
                  <div class="deviation-detail">
                    <span>实际：{{ item.actual.toFixed(1) }}%</span>
                    <span>目标：{{ item.target.toFixed(1) }}%</span>
                  </div>
                  <div v-if="item.isWarning" class="rebalance-tip">
                    <el-icon><Warning /></el-icon>
                    <span>建议再平衡</span>
                  </div>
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
import { ref, computed, onMounted } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { PieChart } from 'echarts/charts'
import {
  TooltipComponent,
  LegendComponent,
  TitleComponent
} from 'echarts/components'
import VChart from 'vue-echarts'
import { Warning } from '@element-plus/icons-vue'
import type { AssetRecord } from '../types'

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

const STORAGE_KEY = 'asset_allocation_targets'

const defaultTargets = {
  cash: 20.0,
  longTermInvest: 50.0,
  stableBond: 30.0
}

const loadTargets = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      return {
        cash: Number(parsed.cash) || defaultTargets.cash,
        longTermInvest: Number(parsed.longTermInvest) || defaultTargets.longTermInvest,
        stableBond: Number(parsed.stableBond) || defaultTargets.stableBond
      }
    }
  } catch (e) {
    // ignore
  }
  return { ...defaultTargets }
}

const targetForm = ref(loadTargets())

const targetErrors = ref({
  cash: '',
  longTermInvest: '',
  stableBond: ''
})

const isTotalValid = computed(() => {
  const total = (targetForm.value.cash || 0) + (targetForm.value.longTermInvest || 0) + (targetForm.value.stableBond || 0)
  return Math.abs(total - 100) < 0.05
})

const totalPercent = computed(() => {
  return (targetForm.value.cash || 0) + (targetForm.value.longTermInvest || 0) + (targetForm.value.stableBond || 0)
})

const actualRatios = computed(() => {
  if (!props.latestRecord || props.latestRecord.total <= 0) {
    return { cash: 0, longTermInvest: 0, stableBond: 0 }
  }
  const total = props.latestRecord.total
  return {
    cash: (props.latestRecord.cash / total) * 100,
    longTermInvest: (props.latestRecord.longTermInvest / total) * 100,
    stableBond: (props.latestRecord.stableBond / total) * 100
  }
})

const deviationItems = computed(() => {
  const items = [
    {
      key: 'cash',
      label: '活钱',
      color: '#67c23a',
      actual: actualRatios.value.cash,
      target: targetForm.value.cash || 0,
      deviation: actualRatios.value.cash - (targetForm.value.cash || 0),
      isWarning: Math.abs(actualRatios.value.cash - (targetForm.value.cash || 0)) > 5
    },
    {
      key: 'longTermInvest',
      label: '长期投资',
      color: '#e6a23c',
      actual: actualRatios.value.longTermInvest,
      target: targetForm.value.longTermInvest || 0,
      deviation: actualRatios.value.longTermInvest - (targetForm.value.longTermInvest || 0),
      isWarning: Math.abs(actualRatios.value.longTermInvest - (targetForm.value.longTermInvest || 0)) > 5
    },
    {
      key: 'stableBond',
      label: '稳定债券',
      color: '#409eff',
      actual: actualRatios.value.stableBond,
      target: targetForm.value.stableBond || 0,
      deviation: actualRatios.value.stableBond - (targetForm.value.stableBond || 0),
      isWarning: Math.abs(actualRatios.value.stableBond - (targetForm.value.stableBond || 0)) > 5
    }
  ]
  return items
})

const chartOption = computed(() => {
  const actualData = [
    { value: Number(actualRatios.value.cash.toFixed(1)), name: '活钱(实际)', itemStyle: { color: '#67c23a' } },
    { value: Number(actualRatios.value.longTermInvest.toFixed(1)), name: '长期投资(实际)', itemStyle: { color: '#e6a23c' } },
    { value: Number(actualRatios.value.stableBond.toFixed(1)), name: '稳定债券(实际)', itemStyle: { color: '#409eff' } }
  ]

  const targetData = [
    { value: targetForm.value.cash || 0, name: '活钱(目标)', itemStyle: { color: 'rgba(103, 194, 58, 0.3)' } },
    { value: targetForm.value.longTermInvest || 0, name: '长期投资(目标)', itemStyle: { color: 'rgba(230, 162, 60, 0.3)' } },
    { value: targetForm.value.stableBond || 0, name: '稳定债券(目标)', itemStyle: { color: 'rgba(64, 158, 255, 0.3)' } }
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
      left: 'left',
      top: 'center',
      textStyle: {
        fontSize: 12
      }
    },
    series: [
      {
        name: '实际占比',
        type: 'pie',
        radius: ['50%', '70%'],
        center: ['60%', '50%'],
        avoidLabelOverlap: false,
        label: {
          show: true,
          position: 'outside',
          formatter: '{b}: {d}%',
          fontSize: 11
        },
        labelLine: {
          show: true,
          length: 10,
          length2: 10
        },
        data: actualData
      },
      {
        name: '目标占比',
        type: 'pie',
        radius: ['20%', '40%'],
        center: ['60%', '50%'],
        avoidLabelOverlap: false,
        label: {
          show: false
        },
        labelLine: {
          show: false
        },
        data: targetData,
        tooltip: {
          formatter: (params: any) => {
            return `<div style="font-weight:600;margin-bottom:4px;">${params.name}</div>
                    <div>占比：${params.value.toFixed(1)}%</div>`
          }
        }
      }
    ],
    graphic: [
      {
        type: 'text',
        left: '60%',
        top: '48%',
        style: {
          text: '实际',
          textAlign: 'center',
          fill: '#303133',
          fontSize: 14,
          fontWeight: 600
        }
      }
    ]
  }
})

const handleTargetChange = () => {
  validateTargets()
  if (isTotalValid.value) {
    saveTargets()
  }
}

const validateTargets = () => {
  targetErrors.value = {
    cash: '',
    longTermInvest: '',
    stableBond: ''
  }
}

const saveTargets = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(targetForm.value))
  } catch (e) {
    // ignore
  }
}

onMounted(() => {
  if (isTotalValid.value) {
    saveTargets()
  }
})
</script>

<style scoped>
.asset-allocation {
  margin-bottom: 20px;
}

.card-header {
  font-size: 16px;
  font-weight: 600;
}

.empty-state {
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.allocation-content {
  display: flex;
  gap: 24px;
}

.allocation-chart {
  flex: 1;
  min-width: 0;
}

.chart {
  height: 380px;
}

.allocation-panel {
  width: 320px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #ebeef5;
}

.target-section {
  background: #fafafa;
  padding: 16px;
  border-radius: 8px;
}

.total-check {
  margin-top: 8px;
  font-size: 14px;
  color: #606266;
  text-align: right;
}

.total-check.invalid {
  color: #f56c6c;
}

.error-tip {
  font-size: 12px;
  margin-left: 4px;
}

.deviation-section {
  background: #fafafa;
  padding: 16px;
  border-radius: 8px;
}

.deviation-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.deviation-item {
  padding: 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #ebeef5;
  transition: all 0.3s;
}

.deviation-item.warning {
  border-color: #f56c6c;
  background: #fef0f0;
}

.deviation-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.deviation-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #303133;
  font-weight: 500;
}

.dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.deviation-value {
  font-size: 16px;
  font-weight: 600;
  color: #909399;
}

.deviation-value.positive {
  color: #67c23a;
}

.deviation-value.negative {
  color: #f56c6c;
}

.deviation-item.warning .deviation-value {
  color: #f56c6c;
}

.deviation-detail {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #909399;
  margin-bottom: 6px;
}

.rebalance-tip {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #f56c6c;
  font-weight: 500;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px dashed #fbc4c4;
}

@media (max-width: 992px) {
  .allocation-content {
    flex-direction: column;
  }

  .allocation-panel {
    width: 100%;
  }

  .chart {
    height: 320px;
  }
}
</style>
