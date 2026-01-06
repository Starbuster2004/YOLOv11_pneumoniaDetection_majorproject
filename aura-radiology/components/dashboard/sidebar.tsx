"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Settings, ImageIcon, Brain, BarChart3, Contrast, PanelRightClose as Brightness4, Zap, FileText } from "lucide-react"

interface DashboardSidebarProps {
  onNavigateToCamera?: () => void
  onNavigateToSettings?: () => void
  onNavigateToStats?: () => void
  onNavigateToViewer?: () => void
  onNavigateToReportGen?: () => void
}

export default function DashboardSidebar({ onNavigateToCamera, onNavigateToSettings, onNavigateToStats, onNavigateToViewer, onNavigateToReportGen }: DashboardSidebarProps) {
  const [brightness, setBrightness] = useState([50])
  const [contrast, setContrast] = useState([50])
  const [aiEnhancement, setAiEnhancement] = useState(true)
  const [autoAnalysis, setAutoAnalysis] = useState(false)

  const { state } = useSidebar()

  const [active, setActive] = useState<string>("Image Viewer")

  const menuItems = [
    { icon: ImageIcon, label: "Image Viewer", onClick: () => { setActive("Image Viewer"); onNavigateToViewer && onNavigateToViewer(); } },
    { icon: Brain, label: "AI Models", onClick: () => { setActive("AI Models"); onNavigateToCamera && onNavigateToCamera(); } },
    { icon: FileText, label: "Report Generator", onClick: () => { setActive("Report Generator"); onNavigateToReportGen && onNavigateToReportGen(); } },
    { icon: BarChart3, label: "Analytics", onClick: () => { setActive("Analytics"); onNavigateToStats && onNavigateToStats(); } },
    { icon: Settings, label: "Settings", onClick: () => { setActive("Settings"); onNavigateToSettings && onNavigateToSettings(); } },
  ]

  return (
    <Sidebar collapsible="icon" className="border-r border-slate-800">
      <SidebarHeader className="border-b border-slate-800 p-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
            <Brain className="h-5 w-5 text-white" />
          </div>
          {state === "expanded" && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="font-bold text-sm bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent"
            >
              Medical AI
            </motion.div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="p-4">
        {/* Navigation */}
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton
                    isActive={active === item.label}
                    onClick={item.onClick}
                    className="group hover:bg-slate-700/50 hover:text-white transition-all data-[active=true]:bg-blue-600/30 data-[active=true]:text-blue-400 data-[active=true]:border-l-2 data-[active=true]:border-blue-500"
                  >
                    <item.icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Image Controls */}
        {state === "expanded" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-2">
                <Contrast className="h-4 w-4" />
                Image Controls
              </SidebarGroupLabel>
              <SidebarGroupContent className="space-y-6">
                {/* Brightness */}
                <div className="space-y-2">
                  <Label className="text-sm text-slate-400 flex items-center gap-2">
                    <Brightness4 className="h-4 w-4" />
                    Brightness
                  </Label>
                  <Slider value={brightness} onValueChange={setBrightness} max={100} step={1} className="w-full" />
                  <div className="text-xs text-slate-500 text-right">{brightness[0]}%</div>
                </div>

                {/* Contrast */}
                <div className="space-y-2">
                  <Label className="text-sm text-slate-400 flex items-center gap-2">
                    <Contrast className="h-4 w-4" />
                    Contrast
                  </Label>
                  <Slider value={contrast} onValueChange={setContrast} max={100} step={1} className="w-full" />
                  <div className="text-xs text-slate-500 text-right">{contrast[0]}%</div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>

            {/* AI Settings */}
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-2">
                <Zap className="h-4 w-4" />
                AI Settings
              </SidebarGroupLabel>
              <SidebarGroupContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm text-slate-400">AI Enhancement</Label>
                  <Switch checked={aiEnhancement} onCheckedChange={setAiEnhancement} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm text-slate-400">Auto Analysis</Label>
                  <Switch checked={autoAnalysis} onCheckedChange={setAutoAnalysis} />
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </motion.div>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-slate-800 p-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
            <span className="text-white text-sm font-bold">DS</span>
          </div>
          {state === "expanded" && (
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white">Dr. Smith</span>
              <span className="text-xs text-slate-400">Radiologist</span>
            </div>
          )}
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
