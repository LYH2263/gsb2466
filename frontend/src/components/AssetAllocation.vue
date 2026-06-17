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
            <div class="chart-legend">
              <div class="legend-item">
                <span class="legend-dot actual"></span>
                <span class="legend-label">实际占比</span>
              </div>
              <div class="legend-item">
                <span class="legend-dot target"></span>
                <span class="legend-label">目标占比</span>
              </div>
            </div>
          </div>

          <div class="settings-section">
            <h3 class="section-title">目标占比设置</h3>
            
            <div class="target-inputs">
              <div class="input-row">
                <span class="input-label cash-color">
                  <span class="label-dot"></span>活钱
                </span>
                <el-input-number
                  v-model="targets.cash"
                  :min="0"
                  :max="100"
                  :step="0.1"
                  :precision="1"
                  size="default"
                  class="target-input"
                />
                <span class="unit">%</span>
              </div>

              <div class="input-row">
                <span class="input-label invest-color">
                  <span class="label-dot"></span>长期投资
                </span>
                <el-input-number
                  v-model="targets.longTermInvest"
                  :min="0"
                  :max="100"
                  :step="0.1"
                  :precision="1"
                  size="default"
                  class="target-input"
                />
                <span class="unit">%</span>
              </div>

              <div class="input-row">
                <span class="input-label bond-color">
                  <span class="label-dot"></span>稳定债券
                </span>
                <el-input-number
                  v-model="targets.stableBond"
                  :min="0"
                  :max="100"
                  :step="0.1"
                  :precision="1"
                  size="default"
                  class="target-input"
                />
                <span class="unit">%</span>
              </div>
            </div>

            <div class="total-row" :class="{ 'error': !isTotalValid }">
              <span class="total-label">合计</span>
              <span class="total-value">{{ totalPercentage.toFixed(1) }}%</span>
            </div>

            <el-alert
              v-if="!isTotalValid"
              type="error"
              :closable="false"
              show-icon
              size="small"
              class="validation-alert"
            >
              <template #title>
                三个目标占比之和必须为 100%（当前：{{ totalPercentage.toFixed(1) }}%）
              </template>
            </el-alert>

            <el-alert
              v-else-if="hasWarning"
              type="warning"
              :closable="false"
              show-icon
              size="small"
              class="warning-alert"
            >
              <template #title>
                部分资产偏离目标超过 5%，建议再平衡
              </template>
            </el-alert>
          </div>
        </div>

        <div class="deviation-section">
          <h3 class="section-title">偏离分析</h3>
          <div class="deviation-list">
            <div
              v-for="item in deviationItems"
              :key="item.key"
              class="deviation-item"
              :class="{ 'warning': item.isWarning }"
            >
              <div class="deviation-info">
                <span class="deviation-label">
                  <span class="label-dot" :style="{ backgroundColor: item.color }"></span>
                  {{ item.name }}
                </span>
                <span class="deviation-values">
                  实际 {{ item.actual }}% / 目标 {{ item.target }}%
                </span>
              </div>
              <div class="deviation-result">
                <span class="deviation-number" :class="deviationClass(item.deviation)">
                  {{ item.deviation > 0 ? '+' : '' }}{{ item.deviation.toFixed(1) }}%
                </span>
                <el-tag
                  v-if="item.isWarning"
                  type="danger"
                  size="small"
                  effect="dark"
                  class="rebalance-tag"
                >
                  建议再平衡
                </el-tag>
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
  cash: 20,
  longTermInvest: 50,
  stableBond: 30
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

const targets = ref(loadTargets())

const saveTargets = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(targets.value))
}

const totalPercentage = computed(() => {
  return targets.value.cash + targets.value.longTermInvest + targets.value.stableBond
})

const isTotalValid = computed(() => {
  return Math.abs(totalPercentage.value - 100) < 0.05
})

const actualPercentages = computed(() => {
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
  const actual = actualPercentages.value
  const target = targets.value
  
  const items = [
    {
      key: 'cash',
      name: '活钱',
      color: '#67c23a',
      actual: actual.cash.toFixed(1),
      target: target.cash.toFixed(1),
      deviation: actual.cash - target.cash,
      isWarning: Math.abs(actual.cash - target.cash) > 5
    },
    {
      key: 'longTermInvest',
      name: '长期投资',
      color: '#e6a23c',
      actual: actual.longTermInvest.toFixed(1),
      target: target.longTermInvest.toFixed(1),
      deviation: actual.longTermInvest - target.longTermInvest,
      isWarning: Math.abs(actual.longTermInvest - target.longTermInvest) > 5
    },
    {
      key: 'stableBond',
      name: '稳定债券',
      color: '#409eff',
      actual: actual.stableBond.toFixed(1),
      target: target.stableBond.toFixed(1),
      deviation: actual.stableBond - target.stableBond,
      isWarning: Math.abs(actual.stableBond - target.stableBond) > 5
    }
  ]
  
  return items
})

const hasWarning = computed(() => {
  return deviationItems.value.some(item => item.isWarning)
})

const chartOption = computed(() => {
  const actual = actualPercentages.value
  const target = targets.value

  const actualData = [
    { value: Number(actual.cash.toFixed(1)), name: '活钱(实际)', itemStyle: { color: '#67c23a' } },
    { value: Number(actual.longTermInvest.toFixed(1)), name: '长期投资(实际)', itemStyle: { color: '#e6a23c' } },
    { value: Number(actual.stableBond.toFixed(1)), name: '稳定债券(实际)', itemStyle: { color: '#409eff' } }
  ]

  const targetData = [
    { value: Number(target.cash.toFixed(1)), name: '活钱(目标)', itemStyle: { color: '#b3e19d' } },
    { value: Number(target.longTermInvest.toFixed(1)), name: '长期投资(目标)', itemStyle: { color: '#f3d19e' } },
    { value: Number(target.stableBond.toFixed(1)), name: '稳定债券(目标)', itemStyle: { color: '#a0cfff' } }
  ]

  return {
    tooltip: {
      trigger: 'item',
      formatter: (params: any) => {
        return `<div style="font-weight:600;margin-bottom:4px;">${params.name}</div>
                <div>占比: ${params.value.toFixed(1)}%</div>`
      }
    },
    legend: {
      show: false
    },
    series: [
      {
        name: '实际占比',
        type: 'pie',
        radius: ['0%', '45%'],
        center: ['50%', '50%'],
        label: {
          show: true,
          position: 'inner',
          fontSize: 11,
          formatter: '{d}%',
          color: '#fff',
          fontWeight: 'bold'
        },
        labelLine: {
          show: false
        },
        data: actualData
      },
      {
        name: '目标占比',
        type: 'pie',
        radius: ['55%', '70%'],
        center: ['50%', '50%'],
        label: {
          show: true,
          position: 'outer',
          fontSize: 12,
          formatter: '{b}\n{d}%',
          color: '#606266'
        },
        labelLine: {
          show: true,
          length: 10,
          length2: 10
        },
        data: targetData
      }
    ]
  }
})

const deviationClass = (deviation: number) => {
  if (Math.abs(deviation) > 5) return 'danger'
  if (deviation > 0) return 'positive'
  if (deviation < 0) return 'negative'
  return ''
}

watch(
  targets,
  () => {
    if (isTotalValid.value) {
      saveTargets()
    }
  },
  { deep: true }
)

watch(
  () => props.latestRecord,
  () => {},
  { deep: true }
)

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
  gap: 32px;
  margin-bottom: 24px;
}

.chart-section {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.donut-chart {
  width: 100%;
  height: 320px;
}

.chart-legend {
  display: flex;
  gap: 24px;
  margin-top: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #606266;
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.legend-dot.actual {
  background: linear-gradient(135deg, #67c23a, #409eff);
}

.legend-dot.target {
  background: linear-gradient(135deg, #b3e19d, #a0cfff);
  border: 1px dashed #909399;
}

.settings-section {
  width: 320px;
  flex-shrink: 0;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin: 0 0 16px 0;
  padding-bottom: 8px;
  border-bottom: 1px solid #ebeef5;
}

.target-inputs {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 16px;
}

.input-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.input-label {
  width: 90px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #606266;
}

.label-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}

.cash-color .label-dot {
  background-color: #67c23a;
}

.invest-color .label-dot {
  background-color: #e6a23c;
}

.bond-color .label-dot {
  background-color: #409eff;
}

.target-input {
  flex: 1;
}

.unit {
  width: 20px;
  font-size: 14px;
  color: #909399;
}

.total-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background-color: #f5f7fa;
  border-radius: 6px;
  margin-bottom: 12px;
}

.total-row.error {
  background-color: #fef0f0;
}

.total-label {
  font-size: 14px;
  font-weight: 600;
  color: #606266;
}

.total-value {
  font-size: 18px;
  font-weight: 700;
  color: #303133;
}

.total-row.error .total-value {
  color: #f56c6c;
}

.validation-alert,
.warning-alert {
  margin-bottom: 0;
}

.deviation-section {
  border-top: 1px solid #ebeef5;
  padding-top: 20px;
}

.deviation-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.deviation-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  background-color: #fafafa;
  border-radius: 8px;
  border: 1px solid #ebeef5;
  transition: all 0.3s;
}

.deviation-item.warning {
  background-color: #fef0f0;
  border-color: #fbc4c4;
}

.deviation-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.deviation-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.deviation-label .label-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.deviation-values {
  font-size: 12px;
  color: #909399;
}

.deviation-result {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.deviation-number {
  font-size: 20px;
  font-weight: 700;
  color: #606266;
}

.deviation-number.positive {
  color: #67c23a;
}

.deviation-number.negative {
  color: #e6a23c;
}

.deviation-number.danger {
  color: #f56c6c;
  font-size: 22px;
}

.rebalance-tag {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.7;
  }
}

@media (max-width: 900px) {
  .allocation-content {
    flex-direction: column;
    gap: 24px;
  }

  .settings-section {
    width: 100%;
  }

  .donut-chart {
    height: 280px;
  }
}

@media (max-width: 480px) {
  .input-label {
    width: 80px;
    font-size: 13px;
  }

  .deviation-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .deviation-result {
    align-items: flex-start;
  }
}
</style>
