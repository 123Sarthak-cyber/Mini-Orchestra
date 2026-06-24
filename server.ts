import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { Order, TaskStep, ExecutionLog, OrchestrationResult, ToolType } from "./src/types.js";

dotenv.config();

const app = express();
app.use(express.json());
const PORT = 3000;

// In-memory Database of mock orders
let orders: Order[] = [
  { id: "9921", customer: "John Doe", email: "user@example.com", item: "Wireless Headphones", price: 129.99, status: "Active", date: "2026-06-23" },
  { id: "5533", customer: "Jane Smith", email: "jane.smith@example.com", item: "Mechanical Keyboard", price: 89.50, status: "Active", date: "2026-06-24" },
  { id: "1024", customer: "Alice Johnson", email: "alice@company.com", item: "USB-C Hub Multiport", price: 45.00, status: "Shipped", date: "2026-06-20" },
  { id: "8872", customer: "Bob Wilson", email: "bob.wilson@hotmail.com", item: "Ergonomic Office Chair", price: 249.00, status: "Processing", date: "2026-06-22" },
  { id: "4011", customer: "Charlie Brown", email: "charlie@peanut.com", item: "Gamer Mouse Pad", price: 19.99, status: "Cancelled", date: "2026-06-18" }
];

// Keep initial copy for reset
const INITIAL_ORDERS = JSON.parse(JSON.stringify(orders));

// Initialize Gemini Client safely
const hasGeminiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY";
let ai: GoogleGenAI | null = null;

if (hasGeminiKey) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
  console.log("Gemini client successfully initialized.");
} else {
  console.log("No valid GEMINI_API_KEY found. Orchestrator will fall back to Regex Planner.");
}

// REST API Endpoints

// Get current orders
app.get("/api/orders", (req, res) => {
  res.json(orders);
});

// Reset orders database
app.post("/api/orders/reset", (req, res) => {
  orders = JSON.parse(JSON.stringify(INITIAL_ORDERS));
  res.json({ message: "Database reset successful", orders });
});

// Mock Tools
async function executeCancelOrder(orderId: string, failureRate: number): Promise<{ success: boolean; message: string }> {
  // Simulate network/db delay
  await new Promise(resolve => setTimeout(resolve, 800));
  
  const order = orders.find(o => o.id === orderId);
  if (!order) {
    return { success: false, message: `Error: Order #${orderId} was not found in database.` };
  }
  
  if (order.status === 'Cancelled') {
    return { success: true, message: `Order #${orderId} is already cancelled.` };
  }
  
  // Simulate failure rate
  if (Math.random() < failureRate) {
    return { 
      success: false, 
      message: `Database error: Failed to cancel order #${orderId} (Simulated ${Math.round(failureRate * 100)}% failure triggered).` 
    };
  }
  
  order.status = 'Cancelled';
  return { success: true, message: `Successfully cancelled order #${orderId} for customer ${order.customer}.` };
}

async function executeSendEmail(email: string, message: string): Promise<{ success: boolean; message: string }> {
  // Simulate sending email (async sleep for 1 second as requested)
  await new Promise(resolve => setTimeout(resolve, 1000));
  return { success: true, message: `Confirmation email successfully sent to ${email} with message: "${message}"` };
}

// Regex Fallback Planner
function runRegexPlan(prompt: string): { plan: TaskStep[]; explanation: string } {
  const steps: TaskStep[] = [];
  const lowercasePrompt = prompt.toLowerCase();
  
  // Try to find order id (e.g. #9921 or order 9921 or 9921)
  const orderIdMatch = prompt.match(/(?:#|order\s+)?(\d{4,5})/i);
  const orderId = orderIdMatch ? orderIdMatch[1] : undefined;
  
  // Try to find email address
  const emailMatch = prompt.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : undefined;
  
  let explanation = "";
  let stepNum = 1;
  
  if (lowercasePrompt.includes("cancel") && orderId) {
    steps.push({
      step: stepNum++,
      tool: "cancel_order",
      args: { order_id: orderId },
      description: `Cancel order #${orderId}`
    });
    explanation += `Planned cancellation for order #${orderId}. `;
    
    if (email) {
      steps.push({
        step: stepNum++,
        tool: "send_email",
        args: {
          email: email,
          message: `Your order #${orderId} has been successfully cancelled. Thank you.`
        },
        description: `Send cancellation confirmation email to ${email}`
      });
      explanation += `Planned email confirmation to ${email}.`;
    } else if (lowercasePrompt.includes("email") || lowercasePrompt.includes("notify") || lowercasePrompt.includes("confirmation")) {
      steps.push({
        step: stepNum++,
        tool: "unknown",
        args: {},
        description: "Request email address to send confirmation"
      });
      explanation += "Detected email request but no valid email address was found in your prompt.";
    }
  } else {
    // Unknown task
    steps.push({
      step: stepNum++,
      tool: "unknown",
      args: {},
      description: "Perform unidentified request"
    });
    explanation = "Could not identify a standard cancel or notification workflow. Please specify an order ID to cancel and an email address.";
  }
  
  return { plan: steps, explanation };
}

// Main Orchestration Endpoint
app.post("/api/orchestrate", async (req, res) => {
  const { prompt, failureRate = 0.20 } = req.body;
  
  if (!prompt || typeof prompt !== "string") {
    res.status(400).json({ error: "Missing prompt field or invalid type" });
    return;
  }
  
  console.log(`Orchestration triggered for prompt: "${prompt}" with failure rate: ${failureRate}`);
  
  let plan: TaskStep[] = [];
  let explanation = "";
  let plannerUsed: 'Gemini' | 'Regex Fallback' = 'Regex Fallback';
  
  // 1. Planner Phase
  if (ai) {
    try {
      const systemInstruction = `You are an event-driven order processing agent orchestrator planner.
Your job is to parse natural language requests from customers and convert them into a structured sequence of execution steps (a list of tasks).

You have two tools available:
1. 'cancel_order': Cancel a specific order. Requires 'order_id' (string) inside arguments 'args'.
2. 'send_email': Send an email notification/confirmation. Requires 'email' (string) and 'message' (string, the confirmation content) inside arguments 'args'.

If the request contains an action you cannot perform, or is missing required inputs (like an email address when confirmation is requested), map it to the 'unknown' tool so the orchestrator can flag it.

For cancel order requests, the sequence should always be:
Step 1: 'cancel_order' (args: { order_id: "..." })
Step 2 (if email is provided or requested): 'send_email' (args: { email: "...", message: "..." })

Be sure to extract the order ID and the email address correctly. Clean any '#' symbol from the order_id before outputting.
Return the response strictly adhering to the JSON schema specified.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              plan: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    step: { type: Type.INTEGER },
                    tool: { type: Type.STRING, description: "Must be 'cancel_order', 'send_email', or 'unknown'" },
                    args: {
                      type: Type.OBJECT,
                      properties: {
                        order_id: { type: Type.STRING },
                        email: { type: Type.STRING },
                        message: { type: Type.STRING }
                      }
                    },
                    description: { type: Type.STRING }
                  },
                  required: ["step", "tool", "description"]
                }
              },
              explanation: { type: Type.STRING }
            },
            required: ["plan", "explanation"]
          }
        }
      });
      
      const parsed = JSON.parse(response.text || "{}");
      if (parsed.plan && Array.isArray(parsed.plan)) {
        plan = parsed.plan;
        explanation = parsed.explanation || "Plan generated successfully.";
        plannerUsed = 'Gemini';
      } else {
        throw new Error("Invalid structure returned by Gemini");
      }
    } catch (err) {
      console.error("Gemini Planning failed, falling back to Regex Planner:", err);
      const fallback = runRegexPlan(prompt);
      plan = fallback.plan;
      explanation = fallback.explanation + " (Fell back to regex planner due to LLM error)";
      plannerUsed = 'Regex Fallback';
    }
  } else {
    const fallback = runRegexPlan(prompt);
    plan = fallback.plan;
    explanation = fallback.explanation;
    plannerUsed = 'Regex Fallback';
  }
  
  // 2. Orchestration & Execution Phase
  const trace: ExecutionLog[] = plan.map(step => ({
    step: step.step,
    tool: step.tool,
    args: step.args || {},
    description: step.description,
    status: 'PENDING',
    timestamp: new Date().toISOString()
  }));
  
  let workflowFailed = false;
  let finalSuccess = true;
  
  for (let i = 0; i < trace.length; i++) {
    const currentLog = trace[i];
    
    if (workflowFailed) {
      currentLog.status = 'SKIPPED';
      currentLog.result = "Skipped due to prior step failure (Guardrail active)";
      currentLog.timestamp = new Date().toISOString();
      continue;
    }
    
    currentLog.status = 'RUNNING';
    currentLog.timestamp = new Date().toISOString();
    
    try {
      if (currentLog.tool === 'cancel_order') {
        const orderId = currentLog.args.order_id;
        if (!orderId) {
          throw new Error("Missing order_id argument");
        }
        
        const result = await executeCancelOrder(orderId, failureRate);
        if (result.success) {
          currentLog.status = 'COMPLETED';
          currentLog.result = result.message;
        } else {
          currentLog.status = 'FAILED';
          currentLog.error = result.message;
          workflowFailed = true;
          finalSuccess = false;
        }
      } else if (currentLog.tool === 'send_email') {
        const email = currentLog.args.email;
        const message = currentLog.args.message || `Confirmation details for order.`;
        if (!email) {
          throw new Error("Missing email address argument");
        }
        
        const result = await executeSendEmail(email, message);
        currentLog.status = 'COMPLETED';
        currentLog.result = result.message;
      } else {
        // Unknown or unsupported tool
        currentLog.status = 'FAILED';
        currentLog.error = `Tool execution not supported or inputs missing: ${currentLog.tool}`;
        workflowFailed = true;
        finalSuccess = false;
      }
    } catch (error: any) {
      currentLog.status = 'FAILED';
      currentLog.error = error.message || "Unknown execution error";
      workflowFailed = true;
      finalSuccess = false;
    }
    
    currentLog.timestamp = new Date().toISOString();
  }
  
  const result: OrchestrationResult = {
    success: finalSuccess,
    explanation,
    plan,
    trace,
    plannerUsed
  };
  
  res.json(result);
});

// Vite Middleware for client bundling & static routing
async function startServer() {
  const distPath = path.join(process.cwd(), 'dist');
  const indexExists = fs.existsSync(path.join(distPath, 'index.html'));

  if (indexExists) {
    console.log("Serving static production assets from:", distPath);
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    console.log("dist/index.html not found. Launching Vite in dev middleware mode...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
