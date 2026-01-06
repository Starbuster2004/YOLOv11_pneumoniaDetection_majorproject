"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { 
  BarChart3, 
  RefreshCw, 
  Download, 
  Server, 
  Brain, 
  Zap, 
  Activity,
  CheckCircle,
  AlertTriangle,
  Clock,
  Cpu,
  Database,
  Globe,
  ArrowLeft,
  Home
} from "lucide-react"
import { apiService, SystemStats } from "@/lib/api"

interface StatsPageProps {
  onBack: () => void
  onNavigateHome?: () => void
}

export default function StatsPage({ onBack, onNavigateHome }: StatsPageProps) {
  const [stats, setStats] = useState<SystemStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const loadStats = async () => {
    try {
      setIsLoading(true)
      const data = await apiService.getSystemStats()
      setStats(data)
      setLastUpdated(new Date())
    } catch (error) {
      console.error('Failed to load statistics:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadStats()
  }, [])

  const handleRefresh = () => {
    loadStats()
  }

  const handleExport = () => {
    if (!stats) return
    
    const dataStr = JSON.stringify(stats, null, 2)
    const dataBlob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(dataBlob)
    const link = document.createElement('a')
    link.href = url
    link.download = `pneumonia-detection-stats-${new Date().toISOString().split('T')[0]}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading) {
    return (
      <div className="h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading statistics...</p>
        </div>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center text-red-400">
          <AlertTriangle className="h-16 w-16 mx-auto mb-4" />
          <p className="text-lg font-medium mb-2">Failed to Load Statistics</p>
          <p className="text-sm">Unable to connect to the backend service</p>
          <Button onClick={handleRefresh} className="mt-4">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen bg-slate-950 text-white flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/95 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onBack}
              className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            {onNavigateHome && (
              <Button
                variant="outline"
                size="sm"
                onClick={onNavigateHome}
                className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
              >
                <Home className="h-4 w-4 mr-1" />
                Home
              </Button>
            )}
          </div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            System Statistics
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-sm text-slate-400">
              Last updated: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <Button
            onClick={handleRefresh}
            disabled={isLoading}
            variant="outline"
            className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            onClick={handleExport}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-950">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* System Overview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Service Status</CardTitle>
                <Server className="h-4 w-4 text-green-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-400">Healthy</div>
                <p className="text-xs text-slate-400">
                  Version {stats.system_info.version}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Detection Model</CardTitle>
                <Brain className="h-4 w-4 text-blue-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.model_info.detection_model}</div>
                <p className="text-xs text-slate-400">
                  Input size: {stats.model_info.input_size}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">LLM Provider</CardTitle>
                <Zap className="h-4 w-4 text-purple-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold capitalize">{stats.llm_info.provider}</div>
                <p className="text-xs text-slate-400">
                  Model: {stats.llm_info.model}
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Model Information */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5 text-blue-400" />
                  Detection Model Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-medium text-slate-300 mb-2">Model Configuration</h4>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Model Name:</span>
                        <span className="font-medium">{stats.model_info.detection_model}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Input Size:</span>
                        <span className="font-medium">{stats.model_info.input_size}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Classes:</span>
                        <span className="font-medium">{stats.model_info.classes.join(', ')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-medium text-slate-300 mb-2">Confidence Thresholds</h4>
                    </div>
                    <div className="space-y-3">
                      {Object.entries(stats.model_info.confidence_thresholds).map(([level, threshold]) => (
                        <div key={level} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="text-slate-400 capitalize">{level}:</span>
                            <span className="font-medium">{(threshold * 100).toFixed(0)}%</span>
                          </div>
                          <Progress value={threshold * 100} className="h-2" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* LLM Information */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-purple-400" />
                  LLM Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-medium text-slate-300 mb-2">Provider Settings</h4>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Provider:</span>
                        <Badge variant="outline" className="capitalize">
                          {stats.llm_info.provider}
                        </Badge>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Model:</span>
                        <span className="font-medium">{stats.llm_info.model}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Max Tokens:</span>
                        <span className="font-medium">{stats.llm_info.max_tokens}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Temperature:</span>
                        <span className="font-medium">{stats.llm_info.temperature}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-medium text-slate-300 mb-2">Report Features</h4>
                    </div>
                    <div className="space-y-2">
                      {stats.llm_info.report_features.map((feature, index) => (
                        <div key={index} className="flex items-center gap-2 text-sm">
                          <CheckCircle className="h-4 w-4 text-green-400" />
                          <span className="text-slate-200">{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* System Capabilities */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-green-400" />
                  System Capabilities
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {stats.capabilities.map((capability, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 * index }}
                      className="flex items-center gap-3 p-3 bg-slate-700/50 rounded-lg"
                    >
                      <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0" />
                      <span className="text-sm text-slate-200">{capability}</span>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* System Information */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5 text-orange-400" />
                  System Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-slate-300">Service Details</h4>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Service:</span>
                        <span className="font-medium">{stats.system_info.service}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Version:</span>
                        <span className="font-medium">{stats.system_info.version}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Uptime:</span>
                        <span className="font-medium">
                          {new Date(stats.system_info.uptime).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-slate-300">Performance</h4>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Status:</span>
                        <Badge variant="outline" className="text-green-400 border-green-400">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Operational
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Model Loaded:</span>
                        <span className="font-medium text-green-400">✓</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">LLM Ready:</span>
                        <span className="font-medium text-green-400">✓</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-slate-300">Last Updated</h4>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Timestamp:</span>
                        <span className="font-medium">
                          {lastUpdated?.toLocaleString() || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Status:</span>
                        <span className="font-medium text-green-400">Current</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  )
}


