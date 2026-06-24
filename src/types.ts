export interface Order {
  id: string;
  customer: string;
  email: string;
  item: string;
  price: number;
  status: 'Active' | 'Cancelled' | 'Processing' | 'Shipped';
  date: string;
}

export type ToolType = 'cancel_order' | 'send_email' | 'unknown';

export interface TaskStep {
  step: number;
  tool: ToolType;
  args: {
    order_id?: string;
    email?: string;
    message?: string;
  };
  description: string;
}

export type ExecutionStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'SKIPPED';

export interface ExecutionLog {
  step: number;
  tool: ToolType;
  args: Record<string, any>;
  description: string;
  status: ExecutionStatus;
  result?: string;
  error?: string;
  timestamp: string;
}

export interface OrchestrationResult {
  success: boolean;
  explanation: string;
  plan: TaskStep[];
  trace: ExecutionLog[];
  plannerUsed: 'Gemini' | 'Regex Fallback';
}
