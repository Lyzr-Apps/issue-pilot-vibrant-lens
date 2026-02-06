'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Loader2, AlertCircle, CheckCircle, Copy, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react'
import { copyToClipboard } from '@/lib/clipboard'

// TypeScript Interfaces
interface TriageReport {
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
  category: 'Bug' | 'Performance' | 'Security' | 'Configuration' | 'Infrastructure'
  priority: 'P0' | 'P1' | 'P2' | 'P3'
  impact_score: number
  probable_root_cause: string
  suggested_fix_approach: string
  immediate_actions: string[]
  long_term_prevention: string[]
  confidence: 'High' | 'Medium' | 'Low'
  analysis_summary: string
}

interface FormData {
  title: string
  description: string
  environment: string
}

const AGENT_ID = '698599e87551cb7920ffe929'

// Severity color mappings
const severityColors = {
  Critical: { bg: 'bg-red-900/30', border: 'border-red-600', text: 'text-red-400' },
  High: { bg: 'bg-orange-900/30', border: 'border-orange-500', text: 'text-orange-400' },
  Medium: { bg: 'bg-yellow-900/30', border: 'border-yellow-500', text: 'text-yellow-400' },
  Low: { bg: 'bg-green-900/30', border: 'border-green-500', text: 'text-green-400' },
}

const confidenceColors = {
  High: 'text-green-400',
  Medium: 'text-yellow-400',
  Low: 'text-orange-400',
}

// JSON parsing utility - handles markdown-wrapped responses
function parseAgentJSON(responseText: string): TriageReport | null {
  try {
    // Remove markdown code blocks
    let cleaned = responseText.trim()
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '')
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '')
    }

    const parsed = JSON.parse(cleaned)
    return parsed
  } catch (error) {
    console.error('JSON parsing error:', error)
    return null
  }
}

// Collapsible Section Component
function CollapsibleSection({
  title,
  children,
  defaultOpen = true,
}: {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <div className="border border-gray-700 rounded-lg overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 bg-gray-800/50 hover:bg-gray-800 flex items-center justify-between transition-colors"
      >
        <span className="font-semibold text-gray-200">{title}</span>
        {isOpen ? (
          <ChevronUp className="w-5 h-5 text-gray-400" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400" />
        )}
      </button>
      {isOpen && <div className="px-4 py-3 bg-gray-900/30">{children}</div>}
    </div>
  )
}

export default function Home() {
  const [formData, setFormData] = useState<FormData>({
    title: '',
    description: '',
    environment: 'production',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [triageReport, setTriageReport] = useState<TriageReport | null>(null)
  const [rawResponse, setRawResponse] = useState<string>('')
  const [showRawJSON, setShowRawJSON] = useState(false)

  // Keyboard shortcut: Cmd/Ctrl+Enter to submit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        handleAnalyze()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [formData])

  const handleAnalyze = async () => {
    // Form validation
    if (!formData.title.trim() || !formData.description.trim()) {
      setError('Please provide both issue title and description')
      return
    }

    setLoading(true)
    setError(null)
    setTriageReport(null)
    setRawResponse('')

    try {
      // Construct agent message
      const message = `Analyze this GitHub issue:

Title: ${formData.title}
Description: ${formData.description}
Environment: ${formData.environment}

Please provide a complete triage analysis in JSON format with severity, category, priority, impact_score, probable_root_cause, suggested_fix_approach, immediate_actions, long_term_prevention, confidence, and analysis_summary.`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        // Extract response text from various possible locations
        const responseText =
          result.response.result?.response ||
          result.response.result?.text ||
          result.response.result?.data ||
          result.response.message ||
          JSON.stringify(result.response.result)

        setRawResponse(responseText)

        // Parse JSON (handle markdown wrapping)
        const parsed = parseAgentJSON(responseText)

        if (parsed) {
          setTriageReport(parsed)
        } else {
          setError(
            'Failed to parse agent response. The response may not be in the expected JSON format. Check the raw JSON viewer below.'
          )
        }
      } else {
        setError(result.error || result.response.message || 'Agent analysis failed')
        setRawResponse(JSON.stringify(result.response, null, 2))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleNewAnalysis = () => {
    setFormData({ title: '', description: '', environment: 'production' })
    setTriageReport(null)
    setRawResponse('')
    setError(null)
    setShowRawJSON(false)
  }

  const handleCopyJSON = async () => {
    if (rawResponse) {
      await copyToClipboard(rawResponse)
    }
  }

  return (
    <div className="min-h-screen bg-[#0d1117] text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#238636] rounded-lg flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">IssuePilot AI</h1>
              <p className="text-sm text-gray-400">Intelligent GitHub Issue Triage</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        <div className="grid lg:grid-cols-5 gap-6">
          {/* Input Form - 40% */}
          <div className="lg:col-span-2">
            <Card className="bg-gray-900 border-gray-800">
              <CardHeader>
                <CardTitle className="text-xl text-white">Issue Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Title Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Issue Title *
                  </label>
                  <Input
                    placeholder="e.g., Database connection timeout in production"
                    value={formData.title}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, title: e.target.value }))
                    }
                    disabled={loading}
                    className="bg-gray-800 border-gray-700 text-white placeholder:text-gray-500 focus:border-[#238636]"
                  />
                </div>

                {/* Description Textarea */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Description *
                  </label>
                  <textarea
                    placeholder="Describe the issue in detail..."
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, description: e.target.value }))
                    }
                    disabled={loading}
                    rows={8}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[#238636] focus:border-transparent resize-none"
                  />
                </div>

                {/* Environment Dropdown */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Environment
                  </label>
                  <select
                    value={formData.environment}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, environment: e.target.value }))
                    }
                    disabled={loading}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-[#238636] focus:border-transparent"
                  >
                    <option value="production">Production</option>
                    <option value="staging">Staging</option>
                    <option value="development">Development</option>
                    <option value="testing">Testing</option>
                  </select>
                </div>

                {/* Analyze Button */}
                <Button
                  onClick={handleAnalyze}
                  disabled={loading || !formData.title.trim() || !formData.description.trim()}
                  className="w-full bg-[#238636] hover:bg-[#2ea043] text-white font-semibold"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Analyzing issue...
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 mr-2" />
                      Analyze Issue
                    </>
                  )}
                </Button>

                <p className="text-xs text-gray-500 text-center">
                  Press Cmd/Ctrl + Enter to analyze
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Results Panel - 60% */}
          <div className="lg:col-span-3">
            <Card className="bg-gray-900 border-gray-800 min-h-[600px]">
              <CardHeader>
                <CardTitle className="text-xl text-white flex items-center justify-between">
                  <span>Triage Analysis</span>
                  {triageReport && (
                    <Button
                      onClick={handleNewAnalysis}
                      variant="outline"
                      size="sm"
                      className="border-gray-700 text-gray-300 hover:bg-gray-800"
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      New Analysis
                    </Button>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Error State */}
                {error && (
                  <div className="bg-red-900/20 border border-red-800 rounded-lg p-4 mb-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-red-400 mb-1">Analysis Error</h3>
                        <p className="text-sm text-red-300">{error}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Empty State */}
                {!loading && !triageReport && !error && (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mb-4">
                      <AlertCircle className="w-8 h-8 text-gray-600" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-400 mb-2">
                      No Analysis Yet
                    </h3>
                    <p className="text-sm text-gray-500 max-w-md">
                      Enter issue details on the left and click &ldquo;Analyze Issue&rdquo; to get AI-powered triage recommendations
                    </p>
                  </div>
                )}

                {/* Loading State */}
                {loading && (
                  <div className="flex flex-col items-center justify-center py-16">
                    <Loader2 className="w-12 h-12 text-[#238636] animate-spin mb-4" />
                    <p className="text-gray-400 font-mono text-sm">Analyzing issue...</p>
                  </div>
                )}

                {/* Results Display */}
                {triageReport && (
                  <div className="space-y-4">
                    {/* Summary Header */}
                    <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-700">
                      <div className="flex items-start gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-3">
                            {/* Severity Badge */}
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                                severityColors[triageReport.severity].bg
                              } ${severityColors[triageReport.severity].border} ${
                                severityColors[triageReport.severity].text
                              }`}
                            >
                              {triageReport.severity.toUpperCase()}
                            </span>

                            {/* Category Tag */}
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-900/30 border border-blue-600 text-blue-400">
                              {triageReport.category}
                            </span>

                            {/* Priority */}
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-900/30 border border-purple-600 text-purple-400">
                              {triageReport.priority}
                            </span>
                          </div>

                          {/* Analysis Summary */}
                          <p className="text-gray-300 text-sm leading-relaxed">
                            {triageReport.analysis_summary}
                          </p>
                        </div>

                        {/* Confidence Indicator */}
                        <div className="text-right">
                          <p className="text-xs text-gray-500 mb-1">Confidence</p>
                          <p
                            className={`text-lg font-bold ${
                              confidenceColors[triageReport.confidence]
                            }`}
                          >
                            {triageReport.confidence}
                          </p>
                        </div>
                      </div>

                      {/* Impact Score Meter */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-gray-400">
                            Impact Score
                          </span>
                          <span className="text-xs font-bold text-gray-200">
                            {triageReport.impact_score}/10
                          </span>
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-2">
                          <div
                            className="bg-gradient-to-r from-[#238636] to-[#2ea043] h-2 rounded-full transition-all"
                            style={{ width: `${triageReport.impact_score * 10}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Expandable Sections */}
                    <CollapsibleSection title="Probable Root Cause">
                      <p className="text-gray-300 text-sm leading-relaxed font-mono">
                        {triageReport.probable_root_cause}
                      </p>
                    </CollapsibleSection>

                    <CollapsibleSection title="Suggested Fix Approach">
                      <p className="text-gray-300 text-sm leading-relaxed font-mono">
                        {triageReport.suggested_fix_approach}
                      </p>
                    </CollapsibleSection>

                    <CollapsibleSection title="Immediate Actions">
                      <ul className="space-y-2">
                        {triageReport.immediate_actions.map((action, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 text-[#238636] flex-shrink-0 mt-0.5" />
                            <span className="text-gray-300 text-sm font-mono">{action}</span>
                          </li>
                        ))}
                      </ul>
                    </CollapsibleSection>

                    <CollapsibleSection title="Long-term Prevention">
                      <ul className="space-y-2">
                        {triageReport.long_term_prevention.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                            <span className="text-gray-300 text-sm font-mono">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </CollapsibleSection>

                    {/* Raw JSON Viewer */}
                    <div className="border border-gray-700 rounded-lg overflow-hidden">
                      <button
                        onClick={() => setShowRawJSON(!showRawJSON)}
                        className="w-full px-4 py-3 bg-gray-800/50 hover:bg-gray-800 flex items-center justify-between transition-colors"
                      >
                        <span className="font-semibold text-gray-200">Raw JSON</span>
                        <div className="flex items-center gap-2">
                          <Button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleCopyJSON()
                            }}
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-gray-400 hover:text-white hover:bg-gray-700"
                          >
                            <Copy className="w-4 h-4 mr-1" />
                            Copy
                          </Button>
                          {showRawJSON ? (
                            <ChevronUp className="w-5 h-5 text-gray-400" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                      </button>
                      {showRawJSON && (
                        <div className="px-4 py-3 bg-black/50">
                          <pre className="text-xs text-gray-300 font-mono overflow-x-auto">
                            {rawResponse}
                          </pre>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-2">
                      <Button
                        onClick={handleCopyJSON}
                        variant="outline"
                        className="flex-1 border-gray-700 text-gray-300 hover:bg-gray-800"
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Copy JSON
                      </Button>
                      <Button
                        onClick={handleNewAnalysis}
                        className="flex-1 bg-[#238636] hover:bg-[#2ea043] text-white"
                      >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        New Analysis
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
