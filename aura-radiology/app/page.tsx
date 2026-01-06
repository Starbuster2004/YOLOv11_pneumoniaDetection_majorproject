"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import HeroPage from "@/components/hero-page"
import Dashboard from "@/components/dashboard"
import CameraAnalysis from "@/components/camera-analysis"
import SettingsPage from "@/components/settings-page"
import StatsPage from "@/components/stats-page"
import ReportGenerator from "@/components/report-generator"

export default function App() {
  const [currentPage, setCurrentPage] = useState<"hero" | "dashboard" | "camera" | "settings" | "stats" | "reportgen">("hero")

  const handleGetStarted = () => {
    setCurrentPage("dashboard")
  }

  const handleBackToDashboard = () => {
    setCurrentPage("dashboard")
  }

  const handleNavigateToCamera = () => {
    setCurrentPage("camera")
  }

  const handleNavigateToSettings = () => {
    setCurrentPage("settings")
  }

  const handleNavigateToStats = () => {
    setCurrentPage("stats")
  }

  const handleNavigateToReportGen = () => {
    setCurrentPage("reportgen")
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white overflow-hidden">
      <AnimatePresence mode="wait">
        {currentPage === "hero" && (
          <motion.div
            key="hero"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.8, ease: "easeInOut" }}
          >
            <HeroPage onGetStarted={handleGetStarted} />
          </motion.div>
        )}

        {currentPage === "dashboard" && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <Dashboard 
              onNavigateToCamera={handleNavigateToCamera}
              onNavigateToSettings={handleNavigateToSettings}
              onNavigateToStats={handleNavigateToStats}
              onNavigateToReportGen={handleNavigateToReportGen}
            />
          </motion.div>
        )}

        {currentPage === "camera" && (
          <motion.div
            key="camera"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 100 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          >
            <CameraAnalysis 
              onBack={handleBackToDashboard}
              onNavigateHome={() => setCurrentPage("hero")}
            />
          </motion.div>
        )}

        {currentPage === "settings" && (
          <motion.div
            key="settings"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 100 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          >
            <SettingsPage 
              onBack={handleBackToDashboard}
              onNavigateHome={() => setCurrentPage("hero")}
            />
          </motion.div>
        )}

        {currentPage === "stats" && (
          <motion.div
            key="stats"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 100 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          >
            <StatsPage 
              onBack={handleBackToDashboard}
              onNavigateHome={() => setCurrentPage("hero")}
            />
          </motion.div>
        )}

        {currentPage === "reportgen" && (
          <motion.div
            key="reportgen"
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          >
            <ReportGenerator 
              onBack={handleBackToDashboard}
              onNavigateHome={() => setCurrentPage("hero")}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
