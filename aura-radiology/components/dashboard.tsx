"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import Sidebar from "@/components/dashboard/sidebar"
import ImageViewer from "@/components/dashboard/image-viewer"
import ResultsPanel from "@/components/dashboard/results-panel"
import { SidebarProvider } from "@/components/ui/sidebar"
import { AnalysisResponse } from "@/lib/api"

interface DashboardProps {
  onNavigateToCamera: () => void
  onNavigateToSettings: () => void
  onNavigateToStats: () => void
  onNavigateToReportGen: () => void
}

export default function Dashboard({ onNavigateToCamera, onNavigateToSettings, onNavigateToStats, onNavigateToReportGen }: DashboardProps) {
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [analysisResults, setAnalysisResults] = useState<AnalysisResponse | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  const handleImageUpload = (file: File) => {
    setSelectedImage(file)
    setAnalysisResults(null)
  }

  const handleAnalysisComplete = (response: AnalysisResponse) => {
    setAnalysisResults(response)
    setIsAnalyzing(false)
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex h-screen bg-slate-950 text-white">
        {/* Left Sidebar */}
        <Sidebar 
          onNavigateToCamera={onNavigateToCamera}
          onNavigateToSettings={onNavigateToSettings}
          onNavigateToStats={onNavigateToStats}
          onNavigateToViewer={() => { /* stays on dashboard viewer */ }}
          onNavigateToReportGen={onNavigateToReportGen}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex">
          {/* Center Panel - Image Viewer */}
          <div className="flex-1 flex flex-col">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="h-full"
            >
              <ImageViewer
                selectedImage={selectedImage}
                onImageUpload={handleImageUpload}
                onAnalysisComplete={handleAnalysisComplete}
                isAnalyzing={isAnalyzing}
              />
            </motion.div>
          </div>

          {/* Right Panel - Results */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="w-96 border-l border-slate-800"
          >
            <ResultsPanel results={analysisResults} isAnalyzing={isAnalyzing} />
          </motion.div>
        </div>
      </div>
    </SidebarProvider>
  )
}
