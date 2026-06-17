import { ref, computed } from 'vue'
import axios from 'axios'
import type { AllocationConfig } from '../types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      
      try {
        const response = await axios.post(`${API_BASE_URL}/api/auth/refresh`, {}, {
          withCredentials: true
        })
        
        const { accessToken } = response.data
        localStorage.setItem('accessToken', accessToken)
        
        originalRequest.headers.Authorization = `Bearer ${accessToken}`
        return api(originalRequest)
      } catch (refreshError) {
        localStorage.removeItem('accessToken')
        window.location.href = '/login'
        return Promise.reject(refreshError)
      }
    }
    
    return Promise.reject(error)
  }
)

export function useAllocationConfig() {
  const config = ref<AllocationConfig>({
    cashTarget: 30,
    investTarget: 50,
    bondTarget: 20
  })
  const loading = ref(false)
  const error = ref('')

  const fetchConfig = async () => {
    loading.value = true
    error.value = ''
    try {
      const response = await api.get('/api/assets/allocation-config')
      config.value = response.data.config
    } catch (err: any) {
      error.value = err.response?.data?.error || '获取配置失败'
    } finally {
      loading.value = false
    }
  }

  const updateConfig = async (newConfig: AllocationConfig): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await api.put('/api/assets/allocation-config', newConfig)
      config.value = response.data.config
      return { success: true }
    } catch (err: any) {
      const message = err.response?.data?.error || '更新配置失败'
      return { success: false, error: message }
    }
  }

  const isValidSum = computed(() => {
    const sum = config.value.cashTarget + config.value.investTarget + config.value.bondTarget
    return Math.abs(sum - 100) < 0.1
  })

  return {
    config,
    loading,
    error,
    fetchConfig,
    updateConfig,
    isValidSum
  }
}
