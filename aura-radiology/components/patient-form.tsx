"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { User, X, ChevronDown, ChevronUp } from "lucide-react"
import { PatientInfo } from "@/lib/api"

interface PatientFormProps {
  onPatientInfoChange: (info: PatientInfo) => void
  initialData?: PatientInfo
  className?: string
}

export default function PatientForm({ onPatientInfoChange, initialData, className }: PatientFormProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [formData, setFormData] = useState<PatientInfo>(initialData || {})

  const handleInputChange = (field: keyof PatientInfo, value: string | number) => {
    const newData = { ...formData, [field]: value }
    setFormData(newData)
    onPatientInfoChange(newData)
  }

  const handleClear = () => {
    const clearedData = {}
    setFormData(clearedData)
    onPatientInfoChange(clearedData)
  }

  const hasData = Object.values(formData).some(value => value !== undefined && value !== "")

  return (
    <Card className={`bg-slate-800/50 border-slate-700 ${className}`}>
      <CardHeader 
        className="cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <CardTitle className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <User className="h-4 w-4 text-blue-400" />
            Patient Information
            {hasData && (
              <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full">
                Filled
              </span>
            )}
          </span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </CardTitle>
      </CardHeader>

      <motion.div
        initial={false}
        animate={{ height: isExpanded ? "auto" : 0 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="overflow-hidden"
      >
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="age" className="text-sm text-slate-300">
                Age
              </Label>
              <Input
                id="age"
                type="number"
                placeholder="Enter age"
                value={formData.age || ""}
                onChange={(e) => handleInputChange("age", parseInt(e.target.value) || 0)}
                className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400"
                min="0"
                max="120"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gender" className="text-sm text-slate-300">
                Gender
              </Label>
              <Select
                value={formData.gender || ""}
                onValueChange={(value) => handleInputChange("gender", value)}
              >
                <SelectTrigger className="bg-slate-700/50 border-slate-600 text-white">
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent className="bg-slate-700 border-slate-600">
                  <SelectItem value="Male">Male</SelectItem>
                  <SelectItem value="Female">Female</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                  <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="symptoms" className="text-sm text-slate-300">
              Current Symptoms
            </Label>
            <Textarea
              id="symptoms"
              placeholder="Describe any current symptoms..."
              value={formData.symptoms || ""}
              onChange={(e) => handleInputChange("symptoms", e.target.value)}
              className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400 resize-none"
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="history" className="text-sm text-slate-300">
              Medical History
            </Label>
            <Textarea
              id="history"
              placeholder="Relevant medical history..."
              value={formData.medical_history || ""}
              onChange={(e) => handleInputChange("medical_history", e.target.value)}
              className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400 resize-none"
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleClear}
              className="border-slate-600 hover:bg-slate-700 bg-transparent text-slate-300"
            >
              <X className="h-4 w-4 mr-2" />
              Clear
            </Button>
          </div>
        </CardContent>
      </motion.div>
    </Card>
  )
}


