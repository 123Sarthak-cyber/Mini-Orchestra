<div align="center">

<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />

# Mini Agent Orchestrator

A lightweight event-driven AI agent that converts natural language requests into executable workflows using planning, orchestration, asynchronous tool execution, and guardrails.

</div>

---

## Overview

This project demonstrates a simple agentic architecture that accepts natural language requests, generates an execution plan, and executes asynchronous tools while maintaining workflow state and enforcing business rules.

### Example Request

```text
Cancel my order #9921 and email me the confirmation at user@example.com
```

### Workflow

```text
User Request
     ↓
   Planner
     ↓
 Structured Plan
     ↓
 Orchestrator
     ↓
 cancel_order()
     ↓
 Success?
  ↙      ↘
No        Yes
↓          ↓
Stop    send_email()
             ↓
         Return Result
```

---

## Architecture

### Planner

The planner converts natural language into structured executable tasks.

Example Output:

```json
[
  {
    "tool": "cancel_order",
    "order_id": "9921"
  },
  {
    "tool": "send_email",
    "email": "user@example.com",
    "message": "Your order has been cancelled."
  }
]
```

The planner can use Gemini/OpenAI APIs or a lightweight mock implementation.

---

### Orchestrator

The orchestrator manages workflow execution.

Responsibilities:

* Execute tasks in order
* Maintain execution state
* Handle failures
* Enforce guardrails
* Return final workflow status

---

### Tools

#### cancel_order(order_id)

Mock asynchronous service that:

* Simulates order cancellation
* Has a random 20% failure rate
* Returns success/failure status

#### send_email(email, message)

Mock asynchronous service that:

* Simulates sending emails
* Uses async delays
* Returns delivery status

---

## State Management

State is maintained in-memory throughout request execution.

Example:

```json
{
  "order_id": "9921",
  "cancel_status": "success",
  "email_status": "pending"
}
```

Each tool updates the workflow state before passing control to the next step.

---

## Async Task Handling

All tool calls use async/await.

Example:

```javascript
async function sendEmail(email, message) {
  await new Promise(resolve => setTimeout(resolve, 1000));

  return {
    success: true
  };
}
```

Benefits:

* Non-blocking execution
* Better scalability
* Simulates external service calls

---

## Handling LLM Unreliability

LLMs can generate invalid outputs. To improve reliability:

### Structured Responses

The planner returns a predefined JSON schema.

### Validation

Before execution:

* Verify required fields
* Validate tool names
* Reject malformed plans

### Safe Failure

If planning fails:

```json
{
  "status": "error",
  "message": "Invalid execution plan generated."
}
```

No tools are executed.

---

## Guardrails

Business Rule:

> Email confirmation must never be sent if order cancellation fails.

Implementation:

```javascript
if (!cancelResult.success) {
  return {
    status: "failed",
    reason: "Order cancellation failed"
  };
}
```

This prevents invalid workflow execution.

---

## API Endpoint

### POST /process

Request:

```json
{
  "request": "Cancel my order #9921 and email me the confirmation at user@example.com"
}
```

Success Response:

```json
{
  "status": "success",
  "message": "Order cancelled and email sent."
}
```

Failure Response:

```json
{
  "status": "failed",
  "reason": "Order cancellation failed"
}
```

---

## Run Locally

### Prerequisites

* Node.js 18+
* Gemini API Key

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env.local` file:

```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

### Start Development Server

```bash
npm run dev
```

Application will be available at:

```text
http://localhost:3000
```

---

## Design Decisions

* Lightweight architecture without LangChain
* Separation of planning and execution
* Async tool execution
* In-memory state management
* Validation against unreliable LLM outputs
* Guardrails for workflow correctness
* FastAPI/Express-compatible design

---

## Demo

Demonstrate:

1. Successful cancellation workflow
2. Failed cancellation workflow
3. Planner output
4. Orchestrator execution
5. Guardrail enforcement

This showcases planning, asynchronous execution, state handling, and agent orchestration in a production-inspired environment.

