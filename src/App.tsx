import React, { useState, useEffect } from "react";
import { 
  Play, 
  RotateCcw, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Sliders, 
  HelpCircle, 
  Mail, 
  Trash2, 
  Terminal, 
  Cpu, 
  Database, 
  Layers, 
  Server, 
  Code,
  Sparkles,
  ArrowRight
} from "lucide-react";
import { Order, TaskStep, ExecutionLog, OrchestrationResult } from "./types";

const EXAMPLE_PROMPTS = [
  {
    label: "Standard Success Workflow",
    text: "Cancel my order #9921 and email me the confirmation at user@example.com."
  },
  {
    label: "Order Not Found (Safety)",
    text: "Please cancel order #1234 and send a confirmation to sarthakmazumder0901@gmail.com"
  },
  {
    label: "Cancel Only (No Email)",
    text: "Cancel my order #5533 immediately, no email needed."
  },
  {
    label: "Already Cancelled (Idempotent)",
    text: "Cancel order 4011 and email confirmation to charlie@peanut.com."
  }
];

export default function App() {
  const [prompt, setPrompt] = useState<string>(EXAMPLE_PROMPTS[0].text);
  const [failureRate, setFailureRate] = useState<number>(0.20);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [result, setResult] = useState<OrchestrationResult | null>(null);
  const [executionLogs, setExecutionLogs] = useState<string[]>([]);
  const [history, setHistory] = useState<{ prompt: string; success: boolean; date: string }[]>([
    { prompt: "Cancel order #8812 (Success)", success: true, date: "12:01:10" },
    { prompt: "Cancel order #8811 (Simulated Failure)", success: false, date: "11:58:34" },
    { prompt: "Cancel order #8809 (Success)", success: true, date: "11:55:01" },
  ]);

  // Fetch current orders from express server
  const fetchOrders = async () => {
    try {
      const res = await fetch("/api/orders");
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleResetDatabase = async () => {
    try {
      const res = await fetch("/api/orders/reset", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders);
        // Add log entry
        setExecutionLogs(prev => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] [SYSTEM] Mock order database reset to initial state.`
        ]);
      }
    } catch (err) {
      console.error("Failed to reset database:", err);
    }
  };

  const handleOrchestrate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    setResult(null);
    setExecutionLogs([
      `[${new Date().toLocaleTimeString()}] [ORCHESTRATOR] Initiating new workflow...`,
      `[${new Date().toLocaleTimeString()}] [PLANNER] Parsing natural language input: "${prompt}"`,
    ]);

    try {
      const res = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, failureRate })
      });

      if (!res.ok) {
        throw new Error("Orchestration network request failed");
      }

      const data: OrchestrationResult = await res.json();
      setResult(data);

      // Construct interactive logs output
      const logs: string[] = [
        `[${new Date().toLocaleTimeString()}] [PLANNER] Parse completed via ${data.plannerUsed}.`,
        `[${new Date().toLocaleTimeString()}] [PLANNER] Explanation: "${data.explanation}"`,
        `[${new Date().toLocaleTimeString()}] [PLANNER] Action steps planned: ${data.plan.length}`,
      ];

      data.trace.forEach(step => {
        const time = new Date(step.timestamp).toLocaleTimeString();
        logs.push(`[${time}] [ORCHESTRATOR] Step ${step.step}: Starting Tool '${step.tool}'...`);
        
        if (step.status === 'COMPLETED') {
          logs.push(`[${time}] [SUCCESS] Tool '${step.tool}' completed. Result: ${step.result}`);
        } else if (step.status === 'FAILED') {
          logs.push(`[${time}] [CRITICAL_ERROR] Tool '${step.tool}' failed. Error: ${step.error}`);
          logs.push(`[${time}] [GUARDRAIL] Guardrail triggered. Terminating subsequent execution steps to prevent inconsistent state.`);
        } else if (step.status === 'SKIPPED') {
          logs.push(`[${time}] [SKIPPED] Tool '${step.tool}' bypassed safe mode.`);
        }
      });

      logs.push(`[${new Date().toLocaleTimeString()}] [ORCHESTRATOR] Execution finished. Workflow status: ${data.success ? 'SUCCESS' : 'FAILED'}`);
      setExecutionLogs(logs);

      // Refresh DB state
      fetchOrders();

      // Update local history
      setHistory(prev => [
        { 
          prompt: prompt.length > 40 ? prompt.substring(0, 40) + "..." : prompt, 
          success: data.success, 
          date: new Date().toLocaleTimeString() 
        },
        ...prev
      ]);

    } catch (err: any) {
      setExecutionLogs(prev => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] [SYSTEM_FATAL] Error occurred during process: ${err.message || err}`
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="orchestrator-app" className="w-full min-h-screen bg-[#09090B] text-zinc-300 font-sans flex flex-col justify-between select-none overflow-x-hidden md:overflow-y-hidden md:h-screen">
      
      {/* HEADER SECTION */}
      <header id="app-header" className="h-16 border-b border-zinc-800 flex flex-col md:flex-row items-center justify-between px-6 bg-zinc-900/50 shrink-0 gap-2 py-2 md:py-0">
        <div className="flex items-center space-x-4">
          <div id="brand-logo-container" className="w-8 h-8 bg-indigo-600 rounded-sm rotate-45 flex items-center justify-center shadow-[0_0_12px_rgba(79,70,229,0.3)]">
            <span className="text-white font-bold rotate-[-45deg] text-xs">M</span>
          </div>
          <div className="flex flex-col">
            <h1 id="app-title" className="text-sm font-bold tracking-tighter text-white uppercase">Mini Agent Orchestrator</h1>
            <span id="app-subtitle" className="text-[10px] text-zinc-500 font-mono">v1.1.0-stable // micro_kernel_ready</span>
          </div>
        </div>
        
        <div id="system-status" className="flex space-x-6 items-center text-[10px] md:text-[11px] font-mono">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"></div>
            <span>CORE ENGINE: ACTIVE</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${result?.plannerUsed === 'Regex Fallback' ? 'bg-amber-500' : 'bg-indigo-500'}`}></div>
            <span>LLM: {result?.plannerUsed === 'Gemini' ? 'GEMINI-3.5-ACTIVE' : 'LOCAL_PLANNER_ACTIVE'}</span>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main id="main-workspace" className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        
        {/* SIDEBAR: INPUT & CONTROLS */}
        <section id="sidebar-controls" className="w-full md:w-85 border-b md:border-b-0 md:border-r border-zinc-800 flex flex-col bg-zinc-950/40 p-6 overflow-y-auto space-y-6 shrink-0">
          
          {/* Incoming Prompt Form */}
          <form id="orchestration-form" onSubmit={handleOrchestrate} className="space-y-4">
            <div className="flex justify-between items-center">
              <label id="input-label" className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest">Natural Request</label>
              <span className="text-[10px] font-mono bg-zinc-900 text-indigo-400 px-1.5 py-0.5 rounded">API Endpoint</span>
            </div>
            
            <div className="relative">
              <textarea
                id="prompt-input"
                className="w-full min-h-[100px] bg-black border border-zinc-800 p-3 rounded-md font-mono text-xs text-indigo-300 leading-relaxed focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 placeholder-zinc-700 transition"
                placeholder="Enter order cancellation request here..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={isLoading}
              />
              <div className="absolute bottom-2 right-2 flex items-center space-x-1">
                {isLoading ? (
                  <span className="text-[9px] font-mono bg-indigo-900/40 text-indigo-300 px-2 py-0.5 rounded animate-pulse">
                    PLANNING...
                  </span>
                ) : (
                  <button
                    id="submit-prompt-btn"
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-500 text-white p-1.5 rounded-md cursor-pointer transition flex items-center justify-center shadow-md hover:shadow-indigo-500/20"
                    title="Run Orchestration"
                  >
                    <Play size={14} className="fill-current" />
                  </button>
                )}
              </div>
            </div>

            {/* Quick Examples Selection */}
            <div className="space-y-1.5">
              <span className="text-[9px] uppercase font-bold text-zinc-600 tracking-wider">Load Sample Prompts</span>
              <div className="grid grid-cols-1 gap-1">
                {EXAMPLE_PROMPTS.map((ex, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="text-left text-[11px] font-mono bg-zinc-900 hover:bg-zinc-800 border border-zinc-800/60 p-2 rounded hover:text-white transition truncate cursor-pointer"
                    onClick={() => setPrompt(ex.text)}
                  >
                    🚀 {ex.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Guardrails and Simulation settings */}
          <div id="simulation-panel" className="border-t border-zinc-900 pt-5 space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest flex items-center gap-1">
                <Sliders size={12} className="text-zinc-500" />
                Guardrail Params
              </label>
              <span className="text-[9px] font-mono text-rose-400 bg-rose-950/50 px-1.5 py-0.5 border border-rose-900/30 rounded">
                SIMULATOR
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-[11px] font-mono text-zinc-400">
                <span>Cancel Failure Probability:</span>
                <span className="text-rose-400 font-bold">{Math.round(failureRate * 100)}%</span>
              </div>
              <input
                id="failure-rate-slider"
                type="range"
                min="0"
                max="100"
                step="5"
                value={failureRate * 100}
                onChange={(e) => setFailureRate(parseFloat(e.target.value) / 100)}
                className="w-full accent-rose-500 bg-zinc-800 h-1.5 rounded-lg appearance-none cursor-pointer"
              />
              <p className="text-[9px] font-mono text-zinc-600 leading-normal">
                Determines how often <code className="text-zinc-400">cancel_order</code> throws a database error. When triggered, subsequent steps (like emails) are skipped entirely to safeguard the state.
              </p>
            </div>
          </div>

          {/* Recent Task List History */}
          <div id="history-panel" className="border-t border-zinc-900 pt-5 flex-1 flex flex-col min-h-0">
            <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-widest block mb-3">
              Task Executions Trace
            </label>
            <div className="space-y-2 overflow-y-auto flex-1 pr-1 max-h-[160px] md:max-h-none">
              {history.map((h, idx) => (
                <div 
                  key={idx} 
                  className={`p-2.5 bg-zinc-900/60 border-l-2 ${h.success ? 'border-emerald-500' : 'border-rose-500'} flex justify-between items-center text-xs rounded-sm`}
                >
                  <div className="flex flex-col space-y-0.5 truncate max-w-[160px]">
                    <span className="text-[11px] text-zinc-300 truncate font-mono" title={h.prompt}>{h.prompt}</span>
                    <span className="text-[9px] text-zinc-600 font-mono">{h.date}</span>
                  </div>
                  <span className={`text-[8px] px-1.5 py-0.5 rounded font-mono uppercase ${h.success ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                    {h.success ? 'Success' : 'Failure'}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </section>

        {/* ORCHESTRATION VISUALIZER GRAPH AND STATE */}
        <section id="visualizer-container" className="flex-1 bg-[radial-gradient(#1c1c22_1px,transparent_1px)] bg-[size:24px_24px] relative flex flex-col overflow-y-auto p-6 md:p-8 space-y-6">
          
          {/* Visual Header / Current Status */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-zinc-900 pb-4 gap-4">
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 border-2 border-zinc-700 rounded-sm"></div>
              <h2 id="current-plan-header" className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                {isLoading ? "Generating Flow..." : result ? `Active Workflow // Status: ${result.success ? "COMPLETED" : "TERMINATED"}` : "System Idle // Awaiting Request"}
              </h2>
            </div>

            <div className="flex items-center space-x-3">
              <button 
                id="reset-db-btn"
                onClick={handleResetDatabase}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white px-3 py-1.5 rounded border border-zinc-800 text-xs font-mono transition flex items-center space-x-1.5 cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Reset Database</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
            
            {/* LEFT / CENTER: VISUAL DIRECTED GRAPH OF PLAN */}
            <div id="directed-graph-view" className="lg:col-span-2 border border-zinc-800/80 bg-zinc-950/30 p-6 rounded-md flex flex-col justify-between relative min-h-[350px]">
              <div className="absolute top-2 left-4 bg-[#09090B] px-2 text-[9px] font-mono text-zinc-600">DAG GRAPH FLOW VISUALIZER</div>
              
              {!result && !isLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 p-8">
                  <div className="w-12 h-12 rounded-full bg-zinc-900 flex items-center justify-center border border-zinc-800 text-indigo-400">
                    <Layers size={20} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-zinc-300">No active orchestration plan</p>
                    <p className="text-xs text-zinc-500 max-w-sm">
                      Submit a query on the left pane. The LLM Planner will parse your request into sequence steps, then execute them with real-time guardrails.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-center items-center py-6">
                  
                  {/* Visual flowchart container */}
                  <div className="flex flex-col items-center space-y-6 w-full max-w-lg">
                    
                    {/* Node 1: AI PLANNER */}
                    <div id="node-planner" className="relative flex flex-col items-center w-full">
                      <div className="w-full max-w-[280px] border border-indigo-500/50 bg-indigo-950/10 p-3.5 text-center rounded-sm shadow-[0_0_15px_rgba(99,102,241,0.05)]">
                        <div className="flex items-center justify-center space-x-1 mb-1">
                          <Sparkles size={11} className="text-indigo-400 animate-pulse" />
                          <span className="text-[9px] text-indigo-400 font-mono tracking-widest font-bold">[LLM PLANNER]</span>
                        </div>
                        <h4 className="text-xs font-bold text-white uppercase truncate">Intent Extraction</h4>
                        <div className="text-[9px] font-mono text-zinc-500 mt-1.5 truncate">
                          Engine: {result?.plannerUsed || 'Gemini-3.5'}
                        </div>
                      </div>
                      
                      {/* Connection line down */}
                      <div className="w-px h-6 bg-zinc-800 flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></div>
                      </div>
                    </div>

                    {/* Node 2: CANCEL ORDER TOOL */}
                    <div id="node-cancel" className="relative flex flex-col items-center w-full">
                      {/* Line connecting prior */}
                      <div className="w-full max-w-[380px] border border-zinc-800/80 bg-zinc-950 rounded-md p-4 relative shadow-md">
                        
                        {/* Running indicators */}
                        {isLoading ? (
                          <div className="absolute top-2 right-3 flex items-center space-x-1.5">
                            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-ping"></span>
                            <span className="text-[8px] font-mono text-indigo-400">WAITING</span>
                          </div>
                        ) : result ? (
                          <div className="absolute top-2 right-3">
                            {result.trace[0]?.status === 'COMPLETED' ? (
                              <span className="text-[8px] font-mono bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-1.5 py-0.5 rounded font-bold uppercase">Success</span>
                            ) : result.trace[0]?.status === 'FAILED' ? (
                              <span className="text-[8px] font-mono bg-rose-500/10 border border-rose-500/30 text-rose-400 px-1.5 py-0.5 rounded font-bold uppercase">Failed</span>
                            ) : (
                              <span className="text-[8px] font-mono text-zinc-500 uppercase">{result.trace[0]?.status || 'Idle'}</span>
                            )}
                          </div>
                        ) : null}

                        <div className="flex items-center space-x-3.5">
                          <div className={`w-9 h-9 border flex items-center justify-center font-bold text-xs ${result && result.trace[0]?.status === 'COMPLETED' ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5' : result && result.trace[0]?.status === 'FAILED' ? 'border-rose-500 text-rose-400 bg-rose-500/5' : 'border-zinc-700 text-zinc-500'}`}>
                            01
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[11px] font-mono font-bold text-zinc-200">
                              cancel_order
                            </div>
                            <div className="text-[9px] font-mono text-zinc-500 mt-1 truncate">
                              Args: {result ? JSON.stringify(result.plan[0]?.args || {}) : '{"order_id": "9921"}'}
                            </div>
                          </div>
                        </div>

                        {/* Visual progress mini bar */}
                        <div className="mt-3 h-1 bg-zinc-900 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${isLoading ? 'w-0' : result && result.trace[0]?.status === 'COMPLETED' ? 'w-full bg-emerald-500' : result && result.trace[0]?.status === 'FAILED' ? 'w-full bg-rose-500' : 'w-0'}`}></div>
                        </div>

                        {/* Result summary text */}
                        {result && result.trace[0]?.status === 'COMPLETED' && (
                          <div className="mt-2 text-[10px] font-mono text-emerald-400/90 leading-tight">
                            ✓ {result.trace[0].result}
                          </div>
                        )}
                        {result && result.trace[0]?.status === 'FAILED' && (
                          <div className="mt-2 text-[10px] font-mono text-rose-400/90 leading-tight">
                            ⚠ {result.trace[0].error}
                          </div>
                        )}
                      </div>

                      {/* Connection arrow/line down */}
                      <div className="w-px h-6 bg-zinc-800 flex items-center justify-center relative">
                        <div className={`w-2 h-2 rounded-full ${result && result.trace[0]?.status === 'FAILED' ? 'bg-rose-500' : 'bg-zinc-700'}`}></div>
                        {result && result.trace[0]?.status === 'FAILED' && (
                          <div className="absolute left-3 text-[8px] font-mono text-rose-400 bg-rose-950/40 px-1 py-0.5 rounded border border-rose-900/30 whitespace-nowrap">
                            HALTING WORKFLOW (GUARDRAIL ACTIVE)
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Node 3: SEND EMAIL TOOL */}
                    <div id="node-email" className={`relative flex flex-col items-center w-full transition ${result && result.trace[1]?.status === 'SKIPPED' ? 'opacity-40' : ''}`}>
                      <div className={`w-full max-w-[380px] border rounded-md p-4 relative shadow-md transition-all ${
                        result && result.trace[1]?.status === 'COMPLETED' 
                          ? 'border-emerald-500/80 bg-zinc-950' 
                          : result && result.trace[1]?.status === 'SKIPPED' 
                          ? 'border-zinc-800 bg-zinc-950/20 line-through' 
                          : 'border-zinc-800 bg-zinc-950'
                      }`}>
                        
                        {/* Right status badge */}
                        {isLoading ? (
                          <div className="absolute top-2 right-3">
                            <span className="text-[8px] font-mono text-zinc-600">QUEUED</span>
                          </div>
                        ) : result ? (
                          <div className="absolute top-2 right-3">
                            {result.trace[1]?.status === 'COMPLETED' ? (
                              <span className="text-[8px] font-mono bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-1.5 py-0.5 rounded font-bold uppercase">Success</span>
                            ) : result.trace[1]?.status === 'SKIPPED' ? (
                              <span className="text-[8px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded font-bold uppercase">Skipped</span>
                            ) : (
                              <span className="text-[8px] font-mono text-zinc-500 uppercase">{result.trace[1]?.status || 'Bypassed'}</span>
                            )}
                          </div>
                        ) : null}

                        <div className="flex items-center space-x-3.5">
                          <div className={`w-9 h-9 border flex items-center justify-center font-bold text-xs ${result && result.trace[1]?.status === 'COMPLETED' ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5' : result && result.trace[1]?.status === 'SKIPPED' ? 'border-zinc-800 text-zinc-600' : 'border-zinc-700 text-zinc-500'}`}>
                            02
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[11px] font-mono font-bold text-zinc-200">
                              send_email
                            </div>
                            <div className="text-[9px] font-mono text-zinc-500 mt-1 truncate">
                              Args: {result && result.plan[1] ? JSON.stringify(result.plan[1].args || {}) : '{"email": "user@example.com"}'}
                            </div>
                          </div>
                        </div>

                        {/* Progress bar */}
                        <div className="mt-3 h-1 bg-zinc-900 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${result && result.trace[1]?.status === 'COMPLETED' ? 'w-full bg-emerald-500' : 'w-0'}`}></div>
                        </div>

                        {/* Result / Confirmation text */}
                        {result && result.trace[1]?.status === 'COMPLETED' && (
                          <div className="mt-2 text-[10px] font-mono text-emerald-400/90 leading-tight">
                            ✓ {result.trace[1].result}
                          </div>
                        )}
                        {result && result.trace[1]?.status === 'SKIPPED' && (
                          <div className="mt-2 text-[10px] font-mono text-rose-400/80 italic">
                            🚫 Bypassed automatically due to cancellation step failure.
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {/* Status explanation alert footer */}
              {result && (
                <div id="explanation-alert" className={`p-3.5 rounded border text-xs flex items-start space-x-3 ${result.success ? 'bg-emerald-950/10 border-emerald-800/40 text-emerald-400' : 'bg-rose-950/10 border-rose-800/40 text-rose-400'}`}>
                  <div className="mt-0.5 shrink-0">
                    {result.success ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  </div>
                  <div>
                    <span className="font-bold uppercase tracking-wider block text-[10px] mb-0.5">
                      {result.success ? "Workflow Execution Successful" : "Workflow Interrupted"}
                    </span>
                    <p className="font-mono text-[11px] text-zinc-300 leading-normal">
                      {result.explanation}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: MOCK ORDERS DATABASE STATE */}
            <div id="mock-orders-db" className="border border-zinc-800/80 bg-zinc-950/30 p-6 rounded-md flex flex-col justify-between relative min-h-[300px]">
              <div className="absolute top-2 left-4 bg-[#09090B] px-2 text-[9px] font-mono text-zinc-600">MOCK RELATIONAL DB</div>
              
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-4 mt-2">
                  <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider flex items-center gap-1">
                    <Database size={11} className="text-zinc-500" />
                    Orders Table
                  </span>
                  <span className="text-[9px] font-mono text-zinc-500">
                    {orders.length} Records
                  </span>
                </div>

                <div className="space-y-2.5 overflow-y-auto flex-1 pr-1">
                  {orders.map((order) => (
                    <div 
                      key={order.id} 
                      className={`p-3 bg-zinc-900/40 border border-zinc-800/60 rounded-md flex flex-col space-y-1.5 hover:border-zinc-700 transition`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-white">#{order.id} - {order.customer}</span>
                        <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded uppercase font-bold ${
                          order.status === 'Cancelled' 
                            ? 'bg-rose-950/50 text-rose-400 border border-rose-900/30' 
                            : order.status === 'Active' 
                            ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-900/30' 
                            : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {order.status}
                        </span>
                      </div>

                      <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
                        <span>{order.item}</span>
                        <span className="text-zinc-300 font-semibold">${order.price.toFixed(2)}</span>
                      </div>
                      <div className="text-[9px] text-zinc-600 font-mono italic">
                        {order.email}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-zinc-900 text-center">
                <p className="text-[9px] font-mono text-zinc-500">
                  Target order IDs to query: <code className="text-zinc-300 font-bold bg-zinc-900 px-1 py-0.5 rounded">9921</code>, <code className="text-zinc-300 font-bold bg-zinc-900 px-1 py-0.5 rounded">5533</code>, <code className="text-zinc-300 font-bold bg-zinc-900 px-1 py-0.5 rounded">1024</code>
                </p>
              </div>
            </div>

          </div>

          {/* LOGS FOOTER - TERMINAL/CONSOLE */}
          <div id="logs-console" className="border border-zinc-800 bg-black/60 rounded p-4 font-mono text-[10px] md:text-[11px] space-y-1.5 shrink-0 min-h-[120px] max-h-[160px] overflow-y-auto">
            <div className="flex justify-between items-center text-zinc-500 border-b border-zinc-900 pb-1.5 mb-1.5 select-none text-[9px] uppercase font-bold tracking-widest">
              <span className="flex items-center gap-1">
                <Terminal size={11} className="text-zinc-500" />
                Execution Logs Console
              </span>
              <span>STDOUT // ASYNC_POOL</span>
            </div>

            {executionLogs.length === 0 ? (
              <p className="text-zinc-600 italic">// Awaiting orchestration trigger to stream events...</p>
            ) : (
              executionLogs.map((log, idx) => {
                let colorClass = "text-zinc-500";
                if (log.includes("[SUCCESS]")) colorClass = "text-emerald-400 font-semibold";
                if (log.includes("[CRITICAL_ERROR]")) colorClass = "text-rose-400 font-bold";
                if (log.includes("[GUARDRAIL]")) colorClass = "text-amber-400";
                if (log.includes("[SYSTEM]")) colorClass = "text-zinc-400";
                if (log.includes("[PLANNER]")) colorClass = "text-indigo-400";
                
                return (
                  <p key={idx} className={`${colorClass} leading-normal`}>
                    {log}
                  </p>
                );
              })
            )}

            {isLoading && (
              <p className="text-indigo-400 animate-pulse flex items-center gap-1">
                <span>⚡</span>
                <span>Executing plan tasks asynchronously...</span>
              </p>
            )}
          </div>

        </section>

      </main>

      {/* BOTTOM STATUS BAR */}
      <footer id="app-footer" className="h-8 border-t border-zinc-800 flex items-center px-6 bg-zinc-950 justify-between text-[9px] font-mono tracking-wider shrink-0 select-none">
        <div className="flex items-center space-x-4">
          <span className="text-zinc-600">STABILITY_POOL: ACTIVE</span>
          <span className="text-zinc-600 hidden sm:inline">MEM_USED: 48MB / 512MB</span>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-emerald-500">● MOCK_SANDBOX_ACTIVE</span>
          <span className="text-zinc-500 italic hidden md:inline">LOC: /src/types.ts & /server.ts</span>
        </div>
      </footer>

    </div>
  );
}
