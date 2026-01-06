"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { 
  Settings, 
  Save, 
  RotateCcw, 
  TestTube, 
  CheckCircle, 
  XCircle, 
  Loader2,
  Brain,
  Key,
  Zap,
  Thermometer,
  ArrowLeft,
  Home
} from "lucide-react"
import { apiService, LLMConfig } from "@/lib/api"

interface SettingsPageProps {
  onBack: () => void
  onNavigateHome?: () => void
}

export default function SettingsPage({ onBack, onNavigateHome }: SettingsPageProps) {
  const [config, setConfig] = useState<LLMConfig>({
    provider: 'openrouter',
    api_key: '',
    model: 'google/gemini-2.0-flash-exp:free',
    base_url: 'https://openrouter.ai/api/v1',
    max_tokens: 1500,
    temperature: 0.2
  })
  
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [hasChanges, setHasChanges] = useState(false)

  // Load current configuration on mount
  useEffect(() => {
    loadCurrentConfig()
  }, [])

  const loadCurrentConfig = async () => {
    try {
      setIsLoading(true)
      const stats = await apiService.getSystemStats()
      setConfig({
        provider: stats.llm_info.provider,
        api_key: '', // Don't load API key for security
        model: stats.llm_info.model,
        base_url: '',
        max_tokens: stats.llm_info.max_tokens,
        temperature: stats.llm_info.temperature
      })
    } catch (error) {
      console.error('Failed to load configuration:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleConfigChange = (field: keyof LLMConfig, value: any) => {
    setConfig(prev => ({ ...prev, [field]: value }))
    setHasChanges(true)
    setTestResult(null)
  }

  const handleSave = async () => {
    try {
      setIsSaving(true)
      await apiService.updateLLMConfig(config)
      setHasChanges(false)
      setTestResult({ success: true, message: 'Configuration saved successfully!' })
    } catch (error) {
      console.error('Failed to save configuration:', error)
      setTestResult({ success: false, message: 'Failed to save configuration' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleReset = () => {
    loadCurrentConfig()
    setHasChanges(false)
    setTestResult(null)
  }

  const handleTest = async () => {
    try {
      setIsTesting(true)
      setTestResult(null)
      
      // Test with a simple health check
      await apiService.getHealthStatus()
      setTestResult({ success: true, message: 'Connection test successful!' })
    } catch (error) {
      console.error('Connection test failed:', error)
      setTestResult({ success: false, message: 'Connection test failed' })
    } finally {
      setIsTesting(false)
    }
  }

  const providerOptions = [
    { value: 'openrouter', label: 'OpenRouter (Recommended)', description: 'Access to multiple AI models' },
    { value: 'openai', label: 'OpenAI', description: 'GPT-4, GPT-3.5-turbo' },
    { value: 'anthropic', label: 'Anthropic', description: 'Claude-3, Claude-2' },
    { value: 'ollama', label: 'Ollama', description: 'Local models (Llama, Mistral)' },
    { value: 'gemini', label: 'Google Gemini', description: 'Gemini Pro, Gemini Flash' }
  ]

  const modelOptions = {
    openrouter: [
      { value: 'google/gemini-2.0-flash-exp:free', label: 'Gemini 2.0 Flash (Free)' },
      { value: 'google/gemini-pro-1.5', label: 'Gemini Pro 1.5' },
      { value: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
      { value: 'openai/gpt-4-turbo', label: 'GPT-4 Turbo' },
      { value: 'meta-llama/llama-3.1-70b-instruct', label: 'Llama 3.1 70B' }
    ],
    openai: [
      { value: 'gpt-4', label: 'GPT-4' },
      { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
      { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' }
    ],
    anthropic: [
      { value: 'claude-3-opus-20240229', label: 'Claude 3 Opus' },
      { value: 'claude-3-sonnet-20240229', label: 'Claude 3 Sonnet' },
      { value: 'claude-3-haiku-20240307', label: 'Claude 3 Haiku' }
    ],
    ollama: [
      { value: 'llama2', label: 'Llama 2' },
      { value: 'mistral', label: 'Mistral' },
      { value: 'codellama', label: 'Code Llama' }
    ],
    gemini: [
      { value: 'gemini-pro', label: 'Gemini Pro' },
      { value: 'gemini-2.0-flash-exp', label: 'Gemini 2.0 Flash' }
    ]
  }

  if (isLoading) {
    return (
      <div className="h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading configuration...</p>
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
            <Settings className="h-5 w-5" />
            Settings
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {hasChanges && (
            <span className="text-sm text-yellow-400">Unsaved changes</span>
          )}
          <Button
            onClick={handleTest}
            disabled={isTesting}
            variant="outline"
            className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
          >
            {isTesting ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <TestTube className="h-4 w-4 mr-2" />
            )}
            Test Connection
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || !hasChanges}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-950">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Test Result */}
          {testResult && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 rounded-lg flex items-center gap-2 ${
                testResult.success 
                  ? 'bg-green-500/20 border border-green-500/30 text-green-400' 
                  : 'bg-red-500/20 border border-red-500/30 text-red-400'
              }`}
            >
              {testResult.success ? (
                <CheckCircle className="h-5 w-5" />
              ) : (
                <XCircle className="h-5 w-5" />
              )}
              {testResult.message}
            </motion.div>
          )}

          {/* LLM Configuration */}
          <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-blue-400" />
                LLM Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Provider Selection */}
              <div className="space-y-2">
                <Label htmlFor="provider" className="text-sm font-medium">
                  AI Provider
                </Label>
                <Select
                  value={config.provider}
                  onValueChange={(value) => handleConfigChange('provider', value)}
                >
                  <SelectTrigger className="bg-slate-800 border-slate-600">
                    <SelectValue placeholder="Select AI provider" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-700 border-slate-600">
                    {providerOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div>
                          <div className="font-medium">{option.label}</div>
                          <div className="text-xs text-slate-400">{option.description}</div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Model Selection */}
              <div className="space-y-2">
                <Label htmlFor="model" className="text-sm font-medium">
                  Model
                </Label>
                <Select
                  value={config.model}
                  onValueChange={(value) => handleConfigChange('model', value)}
                >
                  <SelectTrigger className="bg-slate-800 border-slate-600">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-700 border-slate-600">
                    {modelOptions[config.provider as keyof typeof modelOptions]?.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* API Key */}
              <div className="space-y-2">
                <Label htmlFor="api_key" className="text-sm font-medium flex items-center gap-2">
                  <Key className="h-4 w-4" />
                  API Key
                </Label>
                <Input
                  id="api_key"
                  type="password"
                  placeholder={config.provider === 'openrouter' ? 'Enter your OpenRouter API key' : 'Enter your API key'}
                  value={config.api_key}
                  onChange={(e) => handleConfigChange('api_key', e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-400"
                />
                {config.provider === 'openrouter' ? (
                  <div className="text-xs text-slate-400 space-y-1">
                    <p>Get your free API key at <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 underline">openrouter.ai/keys</a></p>
                    <p>OpenRouter provides access to multiple AI models including free options.</p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Your API key is stored securely and only used for report generation.
                  </p>
                )}
              </div>

              {/* Base URL (for local/custom endpoints) */}
              {config.provider === 'ollama' && (
                <div className="space-y-2">
                  <Label htmlFor="base_url" className="text-sm font-medium">
                    Base URL
                  </Label>
                  <Input
                    id="base_url"
                    type="url"
                    placeholder="http://localhost:11434"
                    value={config.base_url}
                    onChange={(e) => handleConfigChange('base_url', e.target.value)}
                    className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-400"
                  />
                  <p className="text-xs text-slate-400">
                    URL for your local Ollama instance.
                  </p>
                </div>
              )}

              <Separator className="bg-slate-700" />

              {/* Advanced Settings */}
              <div className="space-y-4">
                <h3 className="text-sm font-medium text-slate-300">Advanced Settings</h3>
                
                {/* Max Tokens */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    Max Tokens: {config.max_tokens}
                  </Label>
                  <Slider
                    value={[config.max_tokens]}
                    onValueChange={([value]) => handleConfigChange('max_tokens', value)}
                    min={500}
                    max={4000}
                    step={100}
                    className="w-full"
                  />
                  <p className="text-xs text-slate-400">
                    Maximum number of tokens for generated reports (500-4000)
                  </p>
                </div>

                {/* Temperature */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Thermometer className="h-4 w-4" />
                    Temperature: {config.temperature}
                  </Label>
                  <Slider
                    value={[config.temperature]}
                    onValueChange={([value]) => handleConfigChange('temperature', value)}
                    min={0}
                    max={1}
                    step={0.1}
                    className="w-full"
                  />
                  <p className="text-xs text-slate-400">
                    Controls randomness in responses (0 = deterministic, 1 = creative)
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Current Configuration Summary */}
          <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-sm">Current Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-slate-400">Provider:</span>
                  <span className="ml-2 font-medium">{config.provider}</span>
                </div>
                <div>
                  <span className="text-slate-400">Model:</span>
                  <span className="ml-2 font-medium">{config.model}</span>
                </div>
                <div>
                  <span className="text-slate-400">Max Tokens:</span>
                  <span className="ml-2 font-medium">{config.max_tokens}</span>
                </div>
                <div>
                  <span className="text-slate-400">Temperature:</span>
                  <span className="ml-2 font-medium">{config.temperature}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button
              onClick={handleReset}
              variant="outline"
              className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Reset
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}


