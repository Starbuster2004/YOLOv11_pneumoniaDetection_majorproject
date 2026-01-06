"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { 
  Camera, 
  CameraOff, 
  Play, 
  Pause, 
  Square, 
  Loader2, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  FileText,
  Download,
  Share,
  ArrowLeft,
  Home
} from "lucide-react"
import { apiService, DetectionResult, MedicalReport } from "@/lib/api"

interface CameraAnalysisProps {
  onBack: () => void
  onNavigateHome?: () => void
}

export default function CameraAnalysis({ onBack, onNavigateHome }: CameraAnalysisProps) {
  const [isStreaming, setIsStreaming] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [currentFrame, setCurrentFrame] = useState<string | null>(null)
  const [lastAnalysis, setLastAnalysis] = useState<DetectionResult | null>(null)
  const [medicalReport, setMedicalReport] = useState<MedicalReport | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected')
  const [error, setError] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const animationRef = useRef<number | null>(null)
  const pingIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Initialize camera
  const initializeCamera = useCallback(async () => {
    try {
      setConnectionStatus('connecting')
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment'
        } 
      })
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        streamRef.current = stream
        setConnectionStatus('connected')
        setError(null)
      }
    } catch (err) {
      console.error('Camera initialization failed:', err)
      setError('Failed to access camera. Please check permissions.')
      setConnectionStatus('error')
    }
  }, [])

  // Start WebSocket connection
  const startWebSocket = useCallback(() => {
    try {
      const ws = apiService.createCameraWebSocket()
      wsRef.current = ws

      ws.onopen = () => {
        console.log('WebSocket connected successfully')
        setConnectionStatus('connected')
        setError(null)
        
        // Start ping interval to keep connection alive
        pingIntervalRef.current = setInterval(() => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'ping' }))
          }
        }, 30000) // Ping every 30 seconds
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          
          if (data.type === 'analysis_result') {
            setLastAnalysis(data.data)
            setIsAnalyzing(false)
          } else if (data.type === 'detailed_report') {
            setMedicalReport(data.data)
          } else if (data.type === 'error') {
            setError(data.message)
            setIsAnalyzing(false)
          } else if (data.type === 'pong') {
            // Handle ping/pong for connection health
            console.log('WebSocket ping received')
          }
        } catch (parseError) {
          console.error('Failed to parse WebSocket message:', parseError)
          setError('Invalid response from server')
        }
      }

      ws.onclose = (event) => {
        console.log('WebSocket disconnected:', event.code, event.reason)
        setConnectionStatus('disconnected')
        
        // Clear ping interval
        if (pingIntervalRef.current) {
          clearInterval(pingIntervalRef.current)
          pingIntervalRef.current = null
        }
        
        // If it was an unexpected close, try to reconnect
        if (event.code !== 1000 && isStreaming) {
          console.log('Attempting to reconnect WebSocket...')
          setTimeout(() => {
            if (isStreaming) {
              startWebSocket()
            }
          }, 2000)
        }
      }

      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        setConnectionStatus('error')
        setError('WebSocket connection failed. Please check if the backend is running.')
      }
    } catch (err) {
      console.error('WebSocket initialization failed:', err)
      setError('Failed to connect to analysis service. Please check your network connection.')
      setConnectionStatus('error')
    }
  }, [isStreaming])

  // Capture frame and send for analysis
  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return
    }

    const canvas = canvasRef.current
    const video = videoRef.current
    const ctx = canvas.getContext('2d')

    if (!ctx) return

    // Set canvas dimensions to match video
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    // Draw current video frame to canvas
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    // Convert to base64
    const base64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
    setCurrentFrame(base64)

    // Send frame for analysis
    const message = {
      type: 'frame',
      data: base64
    }

    wsRef.current.send(JSON.stringify(message))
    setIsAnalyzing(true)
  }, [])

  // Start/stop streaming
  const toggleStreaming = useCallback(() => {
    if (isStreaming) {
      // Stop streaming
      setIsStreaming(false)
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
        animationRef.current = null
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
        streamRef.current = null
      }
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current)
        pingIntervalRef.current = null
      }
      setConnectionStatus('disconnected')
    } else {
      // Start streaming
      initializeCamera()
      startWebSocket()
      setIsStreaming(true)
    }
  }, [isStreaming, initializeCamera, startWebSocket])

  // Generate detailed report
  const generateReport = useCallback(() => {
    if (wsRef.current && lastAnalysis) {
      const message = {
        type: 'generate_report',
        detection_result: lastAnalysis
      }
      wsRef.current.send(JSON.stringify(message))
    }
  }, [lastAnalysis])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
      if (wsRef.current) {
        wsRef.current.close()
      }
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current)
      }
    }
  }, [])

  // Animation loop for continuous analysis
  useEffect(() => {
    if (isStreaming && !isAnalyzing) {
      const animate = () => {
        captureAndAnalyze()
        animationRef.current = requestAnimationFrame(animate)
      }
      animationRef.current = requestAnimationFrame(animate)
    } else if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
  }, [isStreaming, isAnalyzing, captureAndAnalyze])

  const getRiskLevelColor = (riskLevel: string) => {
    switch (riskLevel.toLowerCase()) {
      case 'severe':
        return 'destructive'
      case 'moderate':
        return 'default'
      case 'mild':
        return 'secondary'
      case 'minimal':
        return 'outline'
      default:
        return 'secondary'
    }
  }

  const getRiskLevelIcon = (riskLevel: string) => {
    switch (riskLevel.toLowerCase()) {
      case 'severe':
        return <XCircle className="h-4 w-4 text-red-500" />
      case 'moderate':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />
      case 'mild':
        return <AlertTriangle className="h-4 w-4 text-orange-500" />
      case 'minimal':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      default:
        return <Camera className="h-4 w-4 text-blue-500" />
    }
  }

  return (
    <div className="h-screen bg-slate-950 text-white flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800">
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
          <h1 className="text-xl font-semibold">Live Camera Analysis</h1>
        </div>

        <div className="flex items-center gap-4">
          {/* Connection Status */}
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${
              connectionStatus === 'connected' ? 'bg-green-500' :
              connectionStatus === 'connecting' ? 'bg-yellow-500' :
              connectionStatus === 'error' ? 'bg-red-500' : 'bg-gray-500'
            }`} />
            <span className="text-sm text-slate-400 capitalize">{connectionStatus}</span>
          </div>

          {/* Control Buttons */}
          <Button
            onClick={toggleStreaming}
            className={`${
              isStreaming 
                ? 'bg-red-600 hover:bg-red-700' 
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isStreaming ? (
              <>
                <CameraOff className="h-4 w-4 mr-2" />
                Stop Camera
              </>
            ) : (
              <>
                <Camera className="h-4 w-4 mr-2" />
                Start Camera
              </>
            )}
          </Button>

          {lastAnalysis && (
            <Button
              onClick={generateReport}
              variant="outline"
              className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
            >
              <FileText className="h-4 w-4 mr-2" />
              Generate Report
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 flex">
        {/* Camera Feed */}
        <div className="flex-1 flex flex-col">
          <div className="flex-1 relative bg-slate-900 flex items-center justify-center">
            {error ? (
              <div className="text-center text-red-400">
                <AlertTriangle className="h-16 w-16 mx-auto mb-4" />
                <p className="text-lg font-medium mb-2">Camera Error</p>
                <p className="text-sm">{error}</p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`max-w-full max-h-full object-contain ${
                    isStreaming ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <canvas
                  ref={canvasRef}
                  className="hidden"
                />
                
                {isAnalyzing && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center"
                  >
                    <div className="text-center">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
                        className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"
                      />
                      <p className="text-lg font-semibold mb-2">Analyzing Frame</p>
                      <p className="text-slate-400">AI models are processing the image...</p>
                    </div>
                  </motion.div>
                )}

                {!isStreaming && (
                  <div className="text-center text-slate-400">
                    <Camera className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <p className="text-lg font-medium mb-2">Camera Ready</p>
                    <p className="text-sm">Click "Start Camera" to begin live analysis</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Results Panel */}
        <div className="w-96 border-l border-slate-800 bg-slate-900 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Current Analysis */}
            {lastAnalysis ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <Card className="bg-slate-800/50 border-slate-700">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Camera className="h-4 w-4 text-blue-400" />
                      Live Analysis Results
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Pneumonia Detection */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-medium flex items-center gap-2">
                          Pneumonia Detection
                          {getRiskLevelIcon(lastAnalysis.risk_level)}
                        </span>
                        <Badge variant={getRiskLevelColor(lastAnalysis.risk_level)}>
                          {lastAnalysis.risk_level}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <Progress value={lastAnalysis.confidence * 100} className="h-2" />
                        <div className="text-right text-sm text-slate-400">
                          Confidence: {(lastAnalysis.confidence * 100).toFixed(1)}%
                        </div>
                      </div>
                    </div>

                    {/* Detection Details */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-slate-400">Detections:</span>
                        <span className="ml-2 font-medium">{lastAnalysis.num_detections}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Affected Area:</span>
                        <span className="ml-2 font-medium">{lastAnalysis.affected_area_percentage.toFixed(1)}%</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Processing Time:</span>
                        <span className="ml-2 font-medium">{lastAnalysis.processing_time_ms.toFixed(0)}ms</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Analysis ID:</span>
                        <span className="ml-2 font-medium text-xs">{lastAnalysis.analysis_id.slice(0, 8)}...</span>
                      </div>
                    </div>

                    {lastAnalysis.detailed_findings && (
                      <div className="text-sm text-slate-300 bg-slate-700/50 rounded-lg p-3">
                        <p>{lastAnalysis.detailed_findings}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Medical Report */}
                {medicalReport && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="bg-slate-800/50 border-slate-700">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-sm">
                          <FileText className="h-4 w-4 text-green-400" />
                          Medical Report
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-medium text-sm text-slate-300 mb-2">Clinical Findings</h4>
                          <div className="bg-slate-700/50 rounded-lg p-3">
                            <p className="text-sm text-slate-200">{medicalReport.clinical_findings}</p>
                          </div>
                        </div>

                        <div>
                          <h4 className="font-medium text-sm text-slate-300 mb-2">Impression</h4>
                          <div className="bg-slate-700/50 rounded-lg p-3">
                            <p className="text-sm text-slate-200">{medicalReport.impression}</p>
                          </div>
                        </div>

                        {medicalReport.recommendations && medicalReport.recommendations.length > 0 && (
                          <div>
                            <h4 className="font-medium text-sm text-slate-300 mb-2">Recommendations</h4>
                            <div className="bg-slate-700/50 rounded-lg p-3">
                              <ul className="space-y-1">
                                {medicalReport.recommendations.map((rec, index) => (
                                  <li key={index} className="text-sm text-slate-200 flex items-start gap-2">
                                    <span className="text-blue-400 mt-1">•</span>
                                    {rec}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}

                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-slate-600 hover:bg-slate-700 bg-transparent"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Export
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-slate-600 hover:bg-slate-700 bg-transparent"
                          >
                            <Share className="h-4 w-4 mr-2" />
                            Share
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </motion.div>
            ) : (
              <div className="text-center text-slate-400 py-8">
                <Camera className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium mb-2">No Analysis Yet</p>
                <p className="text-sm">Start the camera to begin live analysis</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

