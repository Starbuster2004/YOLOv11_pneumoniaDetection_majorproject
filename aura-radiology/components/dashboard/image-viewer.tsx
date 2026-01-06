"use client"

import type React from "react"

import { useState, useRef, useCallback, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Upload, Play, Loader2, ZoomIn, ZoomOut, RotateCw, FileText } from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { apiService, AnalysisResponse, PatientInfo } from "@/lib/api"
import PatientForm from "@/components/patient-form"

interface ImageViewerProps {
  selectedImage: File | null
  onImageUpload: (file: File) => void
  onAnalysisComplete: (response: AnalysisResponse) => void
  isAnalyzing: boolean
}

export default function ImageViewer({ selectedImage, onImageUpload, onAnalysisComplete, isAnalyzing }: ImageViewerProps) {
  const [isDragOver, setIsDragOver] = useState(false)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [annotatedUrl, setAnnotatedUrl] = useState<string | null>(null)
  const [preprocessedUrl, setPreprocessedUrl] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null as any)
  const [detections, setDetections] = useState<any[] | null>(null)
  const [patientInfo, setPatientInfo] = useState<PatientInfo>({})
  const [showPatientForm, setShowPatientForm] = useState(false)
  const [analysisMode, setAnalysisMode] = useState<'basic' | 'detailed'>('detailed')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)

    const files = Array.from(e.dataTransfer.files)
    const imageFile = files.find((file) => file.type.startsWith("image/"))

    if (imageFile) {
      handleFileSelect(imageFile)
    }
  }, [])

  const handleFileSelect = (file: File) => {
    onImageUpload(file)
    const url = URL.createObjectURL(file)
    setImageUrl(url)
    setZoom(1)
    setRotation(0)
    setShowPatientForm(true)
  }

  const handleAnalyze = async () => {
    if (!selectedImage) return

    try {
      // Import config for confidence threshold
      const { config } = await import('@/lib/config')
      
      const response = await apiService.analyzeImage(
        selectedImage,
        analysisMode === 'detailed',
        Object.keys(patientInfo).length > 0 ? patientInfo : undefined,
        config.api.confThreshold  // Pass 0.01 threshold from config
      )
      
      // Handle the response format from the backend
      // Backend returns full data URIs (data:image/jpeg;base64,...)
      if (response.preprocessed_image_base64) {
        setPreprocessedUrl(response.preprocessed_image_base64)
      }
      
      if (response.annotated_image_base64) {
        setAnnotatedUrl(response.annotated_image_base64)
        setDetections(null)
      } else if (response.detection_result && response.detection_result.bounding_boxes) {
        // Use detections to draw on canvas
        setDetections(response.detection_result.bounding_boxes)
        setAnnotatedUrl(null)
        // draw will be handled in effect
      } else {
        setAnnotatedUrl(null)
        setDetections(null)
      }

      onAnalysisComplete(response)
    } catch (error) {
      console.error('Analysis failed:', error)
      // You might want to show a toast notification here
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  // Draw detections on canvas
  useDrawDetections(imageUrl, detections, canvasRef, zoom, rotation)

  return (
    <div className="h-full flex flex-col bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800">
        <div className="flex items-center gap-4">
          <SidebarTrigger />
          <h2 className="text-lg font-semibold">Image Analysis</h2>
        </div>

        {selectedImage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
              className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm text-slate-400 min-w-[60px] text-center">{Math.round(zoom * 100)}%</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setZoom(Math.min(3, zoom + 0.25))}
              className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRotation((rotation + 90) % 360)}
              className="border-slate-600 bg-slate-900/50 hover:bg-slate-700/50 hover:border-slate-500 transition-all"
            >
              <RotateCw className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 relative overflow-hidden">
        <AnimatePresence mode="wait">
          {!selectedImage ? (
            <motion.div
              key="upload"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="h-full flex items-center justify-center p-8"
            >
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`w-full max-w-2xl h-96 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all duration-300 cursor-pointer ${
                  isDragOver
                    ? "border-blue-500 bg-blue-500/10"
                    : "border-slate-600 hover:border-slate-500 hover:bg-slate-800/50"
                }`}
                onClick={() => fileInputRef.current?.click()}
              >
                <motion.div animate={isDragOver ? { scale: 1.1 } : { scale: 1 }} className="text-center">
                  <Upload className="h-16 w-16 text-slate-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold mb-2">
                    {isDragOver ? "Drop your image here" : "Upload Medical Image"}
                  </h3>
                  <p className="text-slate-400 mb-4">Drag and drop or click to select DICOM, PNG, or JPEG files</p>
                  <Button variant="outline" className="border-slate-600 hover:bg-slate-700/50 hover:border-slate-500 bg-slate-900/30 transition-all">
                    Choose File
                  </Button>
                </motion.div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.dcm"
                onChange={handleFileInputChange}
                className="hidden"
              />
            </motion.div>
          ) : (
            <motion.div
              key="viewer"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="h-full flex flex-col"
            >
              {/* Image Display */}
              <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
                <div className={`relative w-full grid gap-4 ${preprocessedUrl || annotatedUrl ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
          {isAnalyzing && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="absolute inset-0 z-10 bg-slate-900/80 backdrop-blur-sm rounded-lg flex items-center justify-center"
                    >
                      <div className="text-center">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
                          className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"
                        />
                        <p className="text-lg font-semibold mb-2">Analyzing Image</p>
                        <p className="text-slate-400">AI models are processing your image...</p>
                      </div>
                    </motion.div>
                  )}

                  {/* Original Uploaded Image */}
                  <div className="relative flex flex-col">
                    <motion.img
                      src={imageUrl || ""}
                      alt="Uploaded image"
                      className="w-full h-auto max-h-96 object-contain rounded-lg shadow-2xl border-2 border-slate-600/30"
                      style={{
                        transform: `scale(${zoom}) rotate(${rotation}deg)`,
                        transition: "transform 0.3s ease",
                      }}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: zoom }}
                      transition={{ duration: 0.5 }}
                    />
                    <div className="mt-2 text-center">
                      <div className="text-sm text-slate-300 font-semibold">Original Image</div>
                      <div className="text-xs text-slate-500">Uploaded X-ray</div>
                    </div>
                  </div>

                  {/* Preprocessed Image (what model sees) */}
                  {preprocessedUrl && (
                    <div className="relative flex flex-col">
                      <img 
                        src={preprocessedUrl} 
                        alt="Preprocessed - Model Input" 
                        className="w-full h-auto max-h-96 object-contain rounded-lg shadow-2xl border-2 border-blue-500/50" 
                      />
                      <div className="mt-2 text-center">
                        <div className="text-sm text-blue-400 font-semibold">Model Input</div>
                        <div className="text-xs text-slate-500">CLAHE enhanced, normalized, 640x640</div>
                      </div>
                    </div>
                  )}

                  {/* Detection Results (with bounding boxes) */}
                  {annotatedUrl ? (
                    <div className="relative flex flex-col">
                      <img 
                        src={annotatedUrl} 
                        alt="Detection Results" 
                        className="w-full h-auto max-h-96 object-contain rounded-lg shadow-2xl border-2 border-green-500/50" 
                      />
                      <div className="mt-2 text-center">
                        <div className="text-sm text-green-400 font-semibold">Detection Results</div>
                        <div className="text-xs text-slate-500">With bounding boxes and labels</div>
                      </div>
                    </div>
                  ) : detections && detections.length > 0 ? (
                    <div className="relative flex flex-col">
                      {/* Canvas overlay for drawing boxes when annotated image not supplied */}
                      <canvas ref={canvasRef} className="w-full h-96 bg-black/20 rounded-lg border-2 border-yellow-500/30" />
                      <div className="mt-2 text-center">
                        <div className="text-sm text-yellow-400 font-semibold">Canvas Results</div>
                        <div className="text-xs text-slate-500">Client-side rendering</div>
                      </div>
                      
                      {/* Detections list */}
                      <div className="mt-3 space-y-2">
                        <h4 className="text-sm font-medium">Detections</h4>
                        <ul className="text-sm text-slate-300 space-y-1">
                          {detections.map((d, i) => (
                            <li key={i} className="flex items-center justify-between">
                              <span>{d.class_name || `Class ${d.label}`}</span>
                              <span className="text-slate-400">{(d.confidence * 100).toFixed(1)}%</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Patient Form */}
              {showPatientForm && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="p-4 border-t border-slate-800"
                >
                  <PatientForm
                    onPatientInfoChange={setPatientInfo}
                    initialData={patientInfo}
                  />
                </motion.div>
              )}

              {/* Analysis Options */}
              <div className="p-4 border-t border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-300">Analysis Mode</span>
                  <div className="flex gap-2">
                    <Button
                      variant={analysisMode === 'basic' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setAnalysisMode('basic')}
                      className={analysisMode === 'basic' 
                        ? 'bg-blue-600 hover:bg-blue-700' 
                        : 'border-slate-600 hover:bg-slate-700 bg-transparent'
                      }
                    >
                      Basic
                    </Button>
                    <Button
                      variant={analysisMode === 'detailed' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setAnalysisMode('detailed')}
                      className={analysisMode === 'detailed' 
                        ? 'bg-blue-600 hover:bg-blue-700' 
                        : 'border-slate-600 hover:bg-slate-700 bg-transparent'
                      }
                    >
                      <FileText className="h-4 w-4 mr-1" />
                      Detailed
                    </Button>
                  </div>
                </div>

                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                  <Button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="w-full h-12 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold rounded-xl transition-all duration-300 group"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin mr-2" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Play className="h-5 w-5 mr-2 group-hover:scale-110 transition-transform" />
                        {analysisMode === 'detailed' ? 'Generate Detailed Analysis' : 'Generate Basic Analysis'}
                      </>
                    )}
                  </Button>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
// Draw detections on canvas when detections change
function useDrawDetections(imageUrl: string | null, detections: any[] | null, canvasRef: React.RefObject<HTMLCanvasElement>, zoom: number, rotation: number) {
  useEffect(() => {
    if (!canvasRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (!imageUrl || !detections || detections.length === 0) return

    const img = new Image()
    img.onload = () => {
      // Resize canvas to image size (limit to container width)
      const maxW = canvas.clientWidth || img.width
      const scale = Math.min(maxW / img.width, 1)
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

      // Draw boxes
      ctx.lineWidth = Math.max(2, Math.round(canvas.width / 200))
      ctx.strokeStyle = 'rgba(0,160,255,0.9)'
      ctx.fillStyle = 'rgba(0,160,255,0.9)'
      ctx.font = `${Math.max(12, Math.round(canvas.width / 40))}px sans-serif`

      detections.forEach((d) => {
        // Expected normalized bbox [x1, y1, x2, y2] or absolute
        let x1 = d.x1 ?? (d.xyxy ? d.xyxy[0] : null)
        let y1 = d.y1 ?? (d.xyxy ? d.xyxy[1] : null)
        let x2 = d.x2 ?? (d.xyxy ? d.xyxy[2] : null)
        let y2 = d.y2 ?? (d.xyxy ? d.xyxy[3] : null)

        if (x1 == null || y1 == null || x2 == null || y2 == null) return

        // If coordinates are normalized (0-1), convert
        if (x1 <= 1 && y1 <= 1 && x2 <= 1 && y2 <= 1) {
          x1 = x1 * canvas.width
          y1 = y1 * canvas.height
          x2 = x2 * canvas.width
          y2 = y2 * canvas.height
        }

        const w = x2 - x1
        const h = y2 - y1
        ctx.strokeRect(x1, y1, w, h)
        const label = d.class_name || `Class ${d.label}`
        const conf = (d.confidence ?? 0)
        const text = `${label} ${Math.round(conf * 100)}%`
        const textWidth = ctx.measureText(text).width
        ctx.fillStyle = 'rgba(0,160,255,0.9)'
        ctx.fillRect(x1, Math.max(0, y1 - 20), textWidth + 8, 20)
        ctx.fillStyle = '#000'
        ctx.fillText(text, x1 + 4, Math.max(12, y1 - 6))
      })
    }
    img.src = imageUrl
  }, [imageUrl, detections, canvasRef, zoom, rotation])
}

// use the drawing hook inside the component by exporting a small wrapper (called below)
