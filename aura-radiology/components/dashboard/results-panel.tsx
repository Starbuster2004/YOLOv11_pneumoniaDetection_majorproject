"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Activity, Brain, FileText, ChevronDown, ChevronUp, Download, Share, AlertTriangle, CheckCircle, XCircle } from "lucide-react"
import { AnalysisResponse, DetectionResult, MedicalReport } from "@/lib/api"

interface ResultsPanelProps {
  results: AnalysisResponse | null
  isAnalyzing: boolean
}

export default function ResultsPanel({ results, isAnalyzing }: ResultsPanelProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set())
  const [typedReport, setTypedReport] = useState("")
  const [isTyping, setIsTyping] = useState(false)

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections)
    if (newExpanded.has(section)) {
      newExpanded.delete(section)
    } else {
      newExpanded.add(section)
    }
    setExpandedSections(newExpanded)
  }

  // Typewriter effect for report
  useEffect(() => {
    const reportText = results?.medical_report?.clinical_findings || ""
    if (reportText && !isTyping) {
      setIsTyping(true)
      setTypedReport("")

      let index = 0
      const timer = setInterval(() => {
        if (index < reportText.length) {
          setTypedReport(reportText.slice(0, index + 1))
          index++
        } else {
          clearInterval(timer)
          setIsTyping(false)
        }
      }, 30)

      return () => clearInterval(timer)
    }
  }, [results?.medical_report?.clinical_findings, isTyping])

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
        return <Activity className="h-4 w-4 text-blue-500" />
    }
  }

  if (!results && !isAnalyzing) {
    return (
      <div className="h-full bg-slate-900 p-6 flex items-center justify-center">
        <div className="text-center text-slate-400">
          <Brain className="h-16 w-16 mx-auto mb-4 opacity-50" />
          <p className="text-lg font-medium mb-2">No Analysis Yet</p>
          <p className="text-sm">Upload an image and run analysis to see results</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full bg-slate-900 overflow-y-auto">
      <div className="p-6 border-b border-slate-800">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Activity className="h-5 w-5 text-blue-400" />
          Analysis Results
        </h2>
      </div>

      <div className="p-6 space-y-6">
        <AnimatePresence>
          {isAnalyzing && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="flex items-center gap-3">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
                  className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full"
                />
                <span className="text-blue-400 font-medium">Processing...</span>
              </div>

              <div className="space-y-2">
                <div className="h-4 bg-slate-800 rounded animate-pulse" />
                <div className="h-4 bg-slate-800 rounded animate-pulse w-3/4" />
                <div className="h-4 bg-slate-800 rounded animate-pulse w-1/2" />
              </div>
            </motion.div>
          )}

          {results && (
            <>
              {/* Detection Results */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
                  <CardHeader className="cursor-pointer" onClick={() => toggleSection("detection")}>
                    <CardTitle className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <Brain className="h-4 w-4 text-red-400" />
                        Detection Results
                      </span>
                      {expandedSections.has("detection") ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </CardTitle>
                  </CardHeader>
                  <AnimatePresence>
                    {expandedSections.has("detection") && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <CardContent className="space-y-4">
                          {/* Pneumonia Detection */}
                          <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-medium flex items-center gap-2">
                                Pneumonia Detection
                                {getRiskLevelIcon(results.detection_result?.risk_level || 'unknown')}
                              </span>
                              <Badge variant={getRiskLevelColor(results.detection_result?.risk_level || 'unknown')}>
                                {results.detection_result?.risk_level || 'Unknown'}
                              </Badge>
                            </div>
                            <div className="space-y-1">
                              <Progress value={(results.detection_result?.confidence || 0) * 100} className="h-2" />
                              <div className="text-right text-sm text-slate-400">
                                Confidence: {((results.detection_result?.confidence || 0) * 100).toFixed(1)}%
                              </div>
                            </div>
                          </motion.div>

                          {/* Detection Details */}
                          <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.1 }}
                            className="space-y-2"
                          >
                            <div className="grid grid-cols-2 gap-4 text-sm">
                              <div>
                                <span className="text-slate-400">Detections:</span>
                                <span className="ml-2 font-medium">{results.detection_result?.num_detections || 0}</span>
                              </div>
                              <div>
                                <span className="text-slate-400">Affected Area:</span>
                                <span className="ml-2 font-medium">{((results.detection_result?.affected_area_percentage || 0) * 100).toFixed(1)}%</span>
                              </div>
                              <div>
                                <span className="text-slate-400">Processing Time:</span>
                                <span className="ml-2 font-medium">{(results.detection_result?.processing_time_ms || 0).toFixed(0)}ms</span>
                              </div>
                              <div>
                                <span className="text-slate-400">Image Size:</span>
                                <span className="ml-2 font-medium">
                                  {results.detection_result?.image_dimensions?.width || 0}×{results.detection_result?.image_dimensions?.height || 0}
                                </span>
                              </div>
                            </div>
                          </motion.div>

                          {/* Per-detection details list */}
                          <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.15 }}
                            className="space-y-2"
                          >
                            <h4 className="font-medium text-sm text-slate-300">Detections</h4>
                            <div className="bg-slate-800 rounded-lg p-3">
                              {results.detection_result?.bounding_boxes && results.detection_result.bounding_boxes.length > 0 ? (
                                <ul className="space-y-2 text-sm text-slate-200">
                                  {results.detection_result.bounding_boxes.map((b, idx) => (
                                    <li key={idx} className="flex items-start justify-between">
                                      <div>
                                        <div className="font-medium">{b.class_name || `class ${b.label ?? idx}`}</div>
                                        <div className="text-xs text-slate-400">Confidence: {(b.confidence * 100).toFixed(1)}% • Area: {b.area_percentage?.toFixed(2) || '0.00'}%</div>
                                        <div className="text-xs text-slate-400">Coords (norm): {b.x1.toFixed(3)}, {b.y1.toFixed(3)} → {b.x2.toFixed(3)}, {b.y2.toFixed(3)}</div>
                                        <div className="text-xs text-slate-400">Coords (px): {b.x1_px ?? '-'},{b.y1_px ?? '-'} → {b.x2_px ?? '-'}, {b.y2_px ?? '-'}</div>
                                      </div>
                                      <div className="ml-4">
                                        <Badge variant="outline">#{idx + 1}</Badge>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <div className="text-sm text-slate-400">No detections</div>
                              )}
                            </div>
                          </motion.div>
                        </CardContent>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>

              {/* Medical Report - Only shown when detailed analysis is performed */}
              {results.medical_report && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                  <Card className="bg-slate-900/90 border-slate-700 backdrop-blur-sm">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 cursor-pointer" onClick={() => toggleSection("report")}>
                          <FileText className="h-4 w-4 text-blue-400" />
                          Medical Report
                        </span>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              // Create formatted text report
                              const patientInfo = results.medical_report?.patient_info;
                              const reportText = `
╔════════════════════════════════════════════════════════════════╗
║           PNEUMONIA DETECTION MEDICAL REPORT                   ║
╚════════════════════════════════════════════════════════════════╝

REPORT INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Analysis ID: ${results.detection_result?.analysis_id || 'N/A'}
Report Date: ${new Date(results.medical_report?.timestamp || '').toLocaleString()}
Generated By: ${results.medical_report?.generated_by || 'AI System'}

PATIENT INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Age: ${patientInfo?.age || 'N/A'}
Gender: ${patientInfo?.gender || 'N/A'}
Symptoms: ${patientInfo?.symptoms || 'N/A'}
Medical History: ${patientInfo?.history || 'N/A'}

DETECTION RESULTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Pneumonia Detected: ${results.detection_result?.has_pneumonia ? 'YES' : 'NO'}
Confidence: ${((results.detection_result?.confidence || 0) * 100).toFixed(1)}%
Number of Lesions: ${results.detection_result?.num_detections || 0}
Risk Level: ${results.detection_result?.risk_level || 'Unknown'}
Affected Area: ${(results.detection_result?.affected_area_percentage || 0).toFixed(1)}%

CLINICAL FINDINGS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${results.medical_report?.clinical_findings || 'No clinical findings available'}

IMPRESSION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${results.medical_report?.impression || 'No impression available'}

RECOMMENDATIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${results.medical_report?.recommendations?.map((rec, i) => `${i + 1}. ${rec}`).join('\n') || 'No recommendations available'}

SEVERITY ASSESSMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${results.medical_report?.severity_assessment || 'Unknown'}

FOLLOW-UP INSTRUCTIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${results.medical_report?.follow_up_instructions || 'No follow-up instructions'}

DISCLAIMER
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${results.medical_report?.disclaimer || 'This is an AI-generated report.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
End of Report
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`.trim();
                              
                              const blob = new Blob([reportText], { type: 'text/plain' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `pneumonia-report-${results.detection_result?.analysis_id || Date.now()}.txt`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }}
                            className="h-8 text-xs hover:bg-slate-700 border-slate-600"
                          >
                            <Download className="h-3 w-3 mr-1" />
                            Download Report
                          </Button>
                          <button onClick={() => toggleSection("report")} className="cursor-pointer">
                            {expandedSections.has("report") ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <AnimatePresence>
                      {expandedSections.has("report") && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <CardContent className="space-y-4">
                            {/* Clinical Findings */}
                            <div>
                              <h4 className="font-medium text-sm text-slate-300 mb-2">Clinical Findings</h4>
                              <div className="bg-slate-800 rounded-lg p-4">
                                <p className="text-sm leading-relaxed text-slate-200">
                                  {typedReport}
                                  {isTyping && (
                                    <motion.span
                                      animate={{ opacity: [1, 0] }}
                                      transition={{ duration: 0.5, repeat: Number.POSITIVE_INFINITY }}
                                      className="inline-block w-2 h-4 bg-blue-400 ml-1"
                                    />
                                  )}
                                </p>
                              </div>
                            </div>

                            {/* Impression */}
                            <div>
                              <h4 className="font-medium text-sm text-slate-300 mb-2">Impression</h4>
                              <div className="bg-slate-800 rounded-lg p-4">
                                <p className="text-sm leading-relaxed text-slate-200">
                                  {results.medical_report?.impression || 'No impression available'}
                                </p>
                              </div>
                            </div>

                            {/* Recommendations */}
                            {(results.medical_report?.recommendations && results.medical_report.recommendations.length > 0) && (
                              <div>
                                <h4 className="font-medium text-sm text-slate-300 mb-2">Recommendations</h4>
                                <div className="bg-slate-800 rounded-lg p-4">
                                  <ul className="space-y-2">
                                    {results.medical_report.recommendations.map((rec: string, index: number) => (
                                      <li key={index} className="text-sm text-slate-200 flex items-start gap-2">
                                        <span className="text-blue-400 mt-1">•</span>
                                        {rec}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                            )}

                            {/* Follow-up Instructions */}
                            {results.medical_report?.follow_up_instructions && (
                              <div>
                                <h4 className="font-medium text-sm text-slate-300 mb-2">Follow-up Instructions</h4>
                                <div className="bg-slate-800 rounded-lg p-4">
                                  <p className="text-sm leading-relaxed text-slate-200">
                                    {results.medical_report.follow_up_instructions}
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* Disclaimer */}
                            <div className="text-xs text-slate-400 bg-slate-800/50 rounded-lg p-3">
                              <p>{results.medical_report?.disclaimer || 'This AI-generated report requires review by a qualified radiologist.'}</p>
                              <p className="mt-1">Generated by: {results.medical_report?.generated_by || 'AI System'}</p>
                            </div>

                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-slate-600 hover:bg-slate-700 bg-transparent"
                              >
                                <Download className="h-4 w-4 mr-2" />
                                Export PDF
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
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                </motion.div>
              )}
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
