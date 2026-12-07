> ## Documentation Index
> Fetch the complete documentation index at: https://fal.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

> ## Agent Instructions
> fal has two developer products. Model APIs run hosted models through an API key. fal Serverless deploys your own Python apps and models on fal GPUs.
> To call a hosted model, start with the [Quick Start](https://fal.ai/docs/documentation/quickstart.md) and the [Model APIs overview](https://fal.ai/docs/documentation/model-apis/overview.md).
> To deploy your own model with fal Serverless, start with these pages:
> - [Introduction to Serverless](https://fal.ai/docs/documentation/serverless/index.md): What fal Serverless is and the three ways to deploy on it.
> - [Installation & Setup](https://fal.ai/docs/documentation/development/getting-started/installation.md): Install the fal CLI with `pip install fal` and authenticate.
> - [Quick Start](https://fal.ai/docs/documentation/development/getting-started/quick-start.md): Build a Hello World app, test it with `fal run`, and ship it with `fal deploy`.
> - [App Lifecycle](https://fal.ai/docs/documentation/development/app-lifecycle.md): How a `fal.App` goes from code to running runners.
> - [Define Your Endpoints](https://fal.ai/docs/documentation/development/endpoints-overview.md): Structure the API endpoints that your app exposes.
> - [Deploy to Production](https://fal.ai/docs/documentation/deployment/deploy-to-production.md): Persistent URLs, authentication modes, and automatic scaling.
> - [Machine Types](https://fal.ai/docs/documentation/deployment/machine-types.md): Available GPU and CPU machine types and how to choose one.
> - [Pricing](https://fal.ai/docs/documentation/serverless/pricing.md): Per-second billing and the runner states that are billed.
> - [Scaling Parameter Reference](https://fal.ai/docs/documentation/deployment/scale-your-application.md): Parameters that control runners, concurrency, and scale to zero.
> - [Optimizing Cold Starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts.md): Causes of cold starts and ways to make them shorter.
> - [Examples](https://fal.ai/docs/examples/index.md): Complete Serverless apps for image, video, audio, 3D, realtime, and multi-GPU workloads.
> - [Migrating to fal](https://fal.ai/docs/documentation/development/migrating-to-fal.md): Guides to move an existing Docker server or an app from another platform to fal.
> fal Serverless deploys need access that the fal team approves for each account. Request access at https://fal.ai/dashboard/serverless-get-started.

# Agent SDK quickstart

> Install the TypeScript SDK, run your first task, and read the result.

Generate an image from a Node.js application. Use Node.js 22.22 or later for these examples.

## Install

The Agent SDK is in alpha. Install the version used in this guide:

```bash theme={null}
npm install @fal-ai/client@1.11.0-alpha.4
npm install --save-dev tsx
```

## Configure your credentials

Create a fal API key with the **AGENT** permission preset.
Set your API key in the environment:

```bash theme={null}
export FAL_KEY="YOUR_API_KEY"
```

Replace `YOUR_API_KEY` with your key.
The SDK sends Agent requests to `https://fal.ai/api/agent-v2/sdk`.
Keep the API key on your server. Do not include it in browser code.

## Create a client

Create `client.ts`. The other examples in this guide import this client.

```ts theme={null}
import { createFalClient } from "@fal-ai/client";

export const agent = createFalClient().agent;
```

## Run your first task

Create `agent.mts` next to `client.ts`:

```ts theme={null}
import { agent } from "./client.ts";

const response = await agent.run({
  input:
    "Generate a product photo of a blue ceramic mug.",
});

console.log(response.status, response.output_text);
console.log(
  response.artifacts,
  response.pending_inputs,
  response.error,
);
```

Run the file:

```bash theme={null}
npx tsx agent.mts
```

`run()` returns when execution stops or needs user input. Check `status` and `fal.phase` before using the result.
Media generation can incur charges.

## Stream progress

Use `stream()` to observe updates as the task runs:

```ts theme={null}
import { agent } from "./client.ts";

for await (const response of agent.stream({
  input: "Photograph a blue mug.",
})) {
  console.log(response.output_text);
}
```

Each update contains the complete response snapshot.
Replace the displayed text on each update instead of appending it.
This example starts a new task. Use `responses.stream(responseId)` to observe an existing task.

## Continue the conversation

Replace `CONVERSATION_ID` with `response.fal.conversation_id` from the earlier response:

```ts theme={null}
import { agent } from "./client.ts";

const response = await agent.run({
  conversation: "CONVERSATION_ID",
  input:
    "Make another version with warmer lighting.",
});

console.log(response.output_text);
```

A follow-up creates a new response in the same conversation.
To answer a pending question, use `responses.answer()` with the existing response ID.

## Next steps

* [Save response IDs and recover interrupted requests](https://fal.ai/docs/documentation/agent/sdk/responses.md).
* [Answer questions and approvals](https://fal.ai/docs/documentation/agent/sdk/inputs.md).
* [Edit and run a plan](https://fal.ai/docs/documentation/agent/sdk/plans.md).
* [Reuse generated media](https://fal.ai/docs/documentation/agent/sdk/media.md).
> ## Documentation Index
> Fetch the complete documentation index at: https://fal.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

> ## Agent Instructions
> fal has two developer products. Model APIs run hosted models through an API key. fal Serverless deploys your own Python apps and models on fal GPUs.
> To call a hosted model, start with the [Quick Start](https://fal.ai/docs/documentation/quickstart.md) and the [Model APIs overview](https://fal.ai/docs/documentation/model-apis/overview.md).
> To deploy your own model with fal Serverless, start with these pages:
> - [Introduction to Serverless](https://fal.ai/docs/documentation/serverless/index.md): What fal Serverless is and the three ways to deploy on it.
> - [Installation & Setup](https://fal.ai/docs/documentation/development/getting-started/installation.md): Install the fal CLI with `pip install fal` and authenticate.
> - [Quick Start](https://fal.ai/docs/documentation/development/getting-started/quick-start.md): Build a Hello World app, test it with `fal run`, and ship it with `fal deploy`.
> - [App Lifecycle](https://fal.ai/docs/documentation/development/app-lifecycle.md): How a `fal.App` goes from code to running runners.
> - [Define Your Endpoints](https://fal.ai/docs/documentation/development/endpoints-overview.md): Structure the API endpoints that your app exposes.
> - [Deploy to Production](https://fal.ai/docs/documentation/deployment/deploy-to-production.md): Persistent URLs, authentication modes, and automatic scaling.
> - [Machine Types](https://fal.ai/docs/documentation/deployment/machine-types.md): Available GPU and CPU machine types and how to choose one.
> - [Pricing](https://fal.ai/docs/documentation/serverless/pricing.md): Per-second billing and the runner states that are billed.
> - [Scaling Parameter Reference](https://fal.ai/docs/documentation/deployment/scale-your-application.md): Parameters that control runners, concurrency, and scale to zero.
> - [Optimizing Cold Starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts.md): Causes of cold starts and ways to make them shorter.
> - [Examples](https://fal.ai/docs/examples/index.md): Complete Serverless apps for image, video, audio, 3D, realtime, and multi-GPU workloads.
> - [Migrating to fal](https://fal.ai/docs/documentation/development/migrating-to-fal.md): Guides to move an existing Docker server or an app from another platform to fal.
> fal Serverless deploys need access that the fal team approves for each account. Request access at https://fal.ai/dashboard/serverless-get-started.

# fal Agent SDK for JavaScript and TypeScript

> Install the fal Agent SDK for JavaScript and TypeScript. Generate AI media, stream progress, and handle questions and approvals with code examples.

The fal Agent SDK connects your JavaScript or TypeScript application to [fal Agent](https://fal.ai/docs/documentation/agent.md).
Describe a task in natural language to generate images, video, audio, or 3D media through the fal model catalog.
The agent chooses models, prepares prompts, and executes the task.

Use the Agent SDK when your application needs the agent to coordinate a task across multiple steps.
It supports conversations, editable plans, user approvals, and generated media.
For a direct call to a specific model, use the [fal model clients](https://fal.ai/docs/api-reference/client-libraries.md) instead.

> [!NOTE]
>
> The Agent SDK is in alpha. These examples use `@fal-ai/client@1.11.0-alpha.4`.
> Media generation can incur charges. See [Access and
> pricing](https://fal.ai/docs/documentation/agent/access-and-pricing.md).

## Install the SDK

The Agent SDK is part of the [`@fal-ai/client` npm package](https://www.npmjs.com/package/@fal-ai/client).
It supports JavaScript and includes TypeScript types for requests, responses, and resources.
Use Node.js 22.22 or later for these examples.
See [client configuration](https://fal.ai/docs/documentation/agent/sdk/configuration.md#runtime-requirements) for runtime requirements.

```bash npm theme={null}
npm install @fal-ai/client@1.11.0-alpha.4
```

```bash yarn theme={null}
yarn add @fal-ai/client@1.11.0-alpha.4
```

```bash pnpm theme={null}
pnpm add @fal-ai/client@1.11.0-alpha.4
```

### Python support

The Agent SDK currently supports JavaScript and TypeScript.
The [fal Python client](https://fal.ai/docs/api-reference/client-libraries/python/index.md) supports direct model calls.
It does not provide the Agent SDK methods for conversations, plans, or approvals.

### Authentication

Create a [fal API key](https://fal.ai/docs/documentation/setting-up/authentication.md) with the **AGENT** permission preset.
Set the key in your environment:

```bash theme={null}
export FAL_KEY="YOUR_API_KEY"
```

Replace `YOUR_API_KEY` with your key.
The SDK reads `FAL_KEY` when you omit `credentials`.
Keep the API key on your server.
For a browser application, use a server endpoint that enforces your users' permissions.
See [browser applications](https://fal.ai/docs/documentation/agent/sdk/configuration.md#browser-applications).

## Generate media

Use `agent.run()` to submit a task and wait for its result.
The agent creates a response that contains the task status, assistant text, generated media, and any questions or approvals.
An artifact identifies generated media and can contain files with download URLs.

Create `agent.mts`:

```ts theme={null}
import { createFalClient } from "@fal-ai/client";

const agent = createFalClient().agent;

const response = await agent.run(
  { input: "Generate a product photo of a blue ceramic mug." },
  { timeoutMs: 5 * 60 * 1000 },
);

console.log(response.id, response.status, response.output_text);
console.log(response.pending_inputs, response.error);

for (const artifact of response.artifacts) {
  for (const file of artifact.files ?? []) {
    console.log(file.url);
  }
}
```

Install `tsx` to execute the TypeScript example:

```bash theme={null}
npm install --save-dev tsx
npx tsx agent.mts
```

`run()` returns when execution stops or needs user input.
Check the response before you use its media:

| Field | Purpose |
| - | - |
| `status` | Reports the task's execution state. |
| `output_text` | Contains the assistant's text. |
| `artifacts` | Contains generated media and optional files with URLs. |
| `pending_inputs` | Contains questions and approvals that need the user's answer. |

Execution failures appear in `response.status` and `response.error`.
Request failures throw `AgentRequestError`.
See [errors and troubleshooting](https://fal.ai/docs/documentation/agent/sdk/errors.md) for failure and recovery details.
See [media and costs](https://fal.ai/docs/documentation/agent/sdk/media.md) to reuse media or select final results.

### SDK methods

Use these methods to submit tasks and control their execution:

| SDK method | Purpose |
| - | - |
| `agent.run()` | Submit a new task and poll until execution stops. |
| `agent.stream()` | Submit a new task and stream progress. |
| `agent.responses.create()` | Submit a new task. Return its initial response. |
| `agent.responses.retrieve()` | Read the current state of an existing task. |
| `agent.responses.wait()` | Poll an existing task until execution stops. |
| `agent.responses.stream()` | Stream an existing task. |
| `agent.responses.answer()` | Answer a question or approval for an existing task. |
| `agent.responses.cancel()` | Request cancellation of an existing task. |

See the [method reference](https://fal.ai/docs/documentation/agent/sdk/methods.md) for all methods and the [type reference](https://fal.ai/docs/documentation/agent/sdk/types.md) for their types.

## Progress and user input

### Stream progress

Use `agent.stream()` to start a task with progress updates:

```ts theme={null}
import { createFalClient } from "@fal-ai/client";

const agent = createFalClient().agent;

for await (const response of agent.stream(
  { input: "Generate a product photo of a blue ceramic mug." },
  { timeoutMs: 5 * 60 * 1000 },
)) {
  console.log(response.status, response.output_text);
  console.log(response.artifacts, response.pending_inputs);
}
```

This example creates a new task.
Use `responses.stream(responseId)` to observe a task that already exists.

Each update contains the complete response state, called a snapshot.
Replace the displayed state on each update.
Do not append each snapshot's `output_text` to the previous text.

### Questions and approvals

The agent can pause to ask a question or request approval.
When `pending_inputs` contains a request, show it to the user.
Collect the user's answer.
Submit the answer with `responses.answer()` and the same response ID.
Then resume observation with `responses.wait()` or `responses.stream()`.

See [questions and approvals](https://fal.ai/docs/documentation/agent/sdk/inputs.md) for answer formats and examples.

### Recovery and cancellation

Save the response ID to reconnect after a process restart, timeout, or lost connection.
Use `responses.wait()` or `responses.stream()` with that ID to observe the existing task.
For an application that stores task state, submit the task with `responses.create()`.
Save the response ID.
Then call `responses.wait()` or `responses.stream()`.
See [responses and recovery](https://fal.ai/docs/documentation/agent/sdk/responses.md) for submission retries and reconnection options.

> [!WARNING]
>
> A timeout, an aborted signal, or a closed stream does not cancel server
> execution. Use `responses.cancel()` to request cancellation of the task.

## Next steps

* Use the [quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart.md) to run your first task.
* Configure credentials, transport, and retries with [client configuration](https://fal.ai/docs/documentation/agent/sdk/configuration.md).
* Control a task's steps with [plans](https://fal.ai/docs/documentation/agent/sdk/plans.md).
* Organize tasks with [conversations](https://fal.ai/docs/documentation/agent/sdk/resources.md) and [projects](https://fal.ai/docs/documentation/agent/sdk/projects.md).
* Add reusable instructions with [skills](https://fal.ai/docs/documentation/agent/sdk/skills.md).
* Display execution progress with [tool activity](https://fal.ai/docs/documentation/agent/sdk/activity.md).
* Find integration guides in [guidance for coding agents](https://fal.ai/docs/documentation/agent/sdk/for-agents.md).

> ## Documentation Index
> Fetch the complete documentation index at: https://fal.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

> ## Agent Instructions
> fal has two developer products. Model APIs run hosted models through an API key. fal Serverless deploys your own Python apps and models on fal GPUs.
> To call a hosted model, start with the [Quick Start](https://fal.ai/docs/documentation/quickstart.md) and the [Model APIs overview](https://fal.ai/docs/documentation/model-apis/overview.md).
> To deploy your own model with fal Serverless, start with these pages:
> - [Introduction to Serverless](https://fal.ai/docs/documentation/serverless/index.md): What fal Serverless is and the three ways to deploy on it.
> - [Installation & Setup](https://fal.ai/docs/documentation/development/getting-started/installation.md): Install the fal CLI with `pip install fal` and authenticate.
> - [Quick Start](https://fal.ai/docs/documentation/development/getting-started/quick-start.md): Build a Hello World app, test it with `fal run`, and ship it with `fal deploy`.
> - [App Lifecycle](https://fal.ai/docs/documentation/development/app-lifecycle.md): How a `fal.App` goes from code to running runners.
> - [Define Your Endpoints](https://fal.ai/docs/documentation/development/endpoints-overview.md): Structure the API endpoints that your app exposes.
> - [Deploy to Production](https://fal.ai/docs/documentation/deployment/deploy-to-production.md): Persistent URLs, authentication modes, and automatic scaling.
> - [Machine Types](https://fal.ai/docs/documentation/deployment/machine-types.md): Available GPU and CPU machine types and how to choose one.
> - [Pricing](https://fal.ai/docs/documentation/serverless/pricing.md): Per-second billing and the runner states that are billed.
> - [Scaling Parameter Reference](https://fal.ai/docs/documentation/deployment/scale-your-application.md): Parameters that control runners, concurrency, and scale to zero.
> - [Optimizing Cold Starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts.md): Causes of cold starts and ways to make them shorter.
> - [Examples](https://fal.ai/docs/examples/index.md): Complete Serverless apps for image, video, audio, 3D, realtime, and multi-GPU workloads.
> - [Migrating to fal](https://fal.ai/docs/documentation/development/migrating-to-fal.md): Guides to move an existing Docker server or an app from another platform to fal.
> fal Serverless deploys need access that the fal team approves for each account. Request access at https://fal.ai/dashboard/serverless-get-started.

# Client configuration

> Configure authentication, transport, retries, and the public Agent exports.

Create one client for the credentials your application uses.
Agent requests use `https://fal.ai/api/agent-v2/sdk`.

```ts theme={null}
import { createFalClient } from "@fal-ai/client";

const agent = createFalClient({
  credentials: process.env.FAL_KEY,
  retry: { maxRetries: 3 },
}).agent;
```

See the [quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart.md) for environment setup and a runnable task.

## Configuration fields

| Field | Behavior |
| - | - |
| `credentials` | API key string or synchronous function that returns a string or `undefined`. |
| `fetch` | Custom fetch implementation. Defaults to the runtime's global `fetch`. |
| `retry` | Partial retry configuration. Omitted fields use the defaults below. |
| `requestMiddleware` | Function that receives request configuration and returns a promise with the updated configuration. |
| `proxyUrl` | Shared fal client proxy configuration. The proxy must support the Agent paths and streaming. |
| `suppressLocalCredentialsWarning` | Suppress the browser credential warning. This does not protect an exposed key. |
| `responseHandler` | Shared fal client configuration. Agent JSON calls use the SDK's JSON response handler. |

Use a key with the **AGENT** permission preset. The SDK authenticates requests with `Authorization: Key <key_id>:<key_secret>`.
Browser sessions do not authenticate SDK requests.
The key acts on its account's resources. It does not inherit a signed-in browser user's account selection or administrator role.

When `credentials` is omitted, the shared client reads `FAL_KEY` from the environment.
It also supports the `FAL_KEY_ID` and `FAL_KEY_SECRET` pair.

## Browser applications

Keep the API key on your server. Use a server endpoint to call the Agent SDK for browser clients.
The server must enforce your application's user permissions before forwarding requests.
Your proxy must forward Agent requests and preserve streaming responses.

`proxyUrl` accepts a URL string or `{ url, when }`.
The `when` value is `"browser"`, `"always"`, or a function that receives `{ isBrowser }` and returns a boolean.
A URL string uses the `"browser"` behavior.

`requestMiddleware` receives `{ url, method, headers? }` and returns a promise containing the same shape.
Headers map names to strings or string arrays.
Preserve the required authorization, content type, and idempotency headers when changing a request.

## Request retries

| Retry field | Default | Meaning |
| - | - | - |
| `maxRetries` | `3` | Additional attempts after a retryable failure. |
| `baseDelay` | `1000` | Initial retry delay in milliseconds. |
| `maxDelay` | `30000` | Maximum base delay in milliseconds. |
| `backoffMultiplier` | `2` | Delay multiplier between attempts. |
| `retryableStatusCodes` | `[429, 502, 503, 504]` | HTTP failures eligible for retry. |
| `enableJitter` | `true` | Add variation to retry delays. |

Reads and response commands use this retry policy for eligible HTTP and transport failures.
Resource writes for projects, settings, preferences, skills, library, queues, runs, and final selections are sent once.
Idle conversation creation is also sent once.
Conversation rename and deletion can use automatic retries. Read the conversation after a network error before repeating either operation.

A retry within one command preserves its idempotency key.
To recover after a process restart, persist the request and key before submission.
See [response recovery](https://fal.ai/docs/documentation/agent/sdk/responses.md#recover-an-uncertain-submission).

`timeoutMs` covers local request attempts and waits. An abort or timeout stops retries.
Neither cancels server execution.
Streaming also has `maxReconnects` and `reconnectDelayMs`. See [response options](https://fal.ai/docs/documentation/agent/sdk/responses.md#options).

## Public exports

| Export | Use |
| - | - |
| `createFalClient(config).agent` | Create the configured Agent client. |
| `AgentClient` | Type for the full Agent client. See the [method reference](https://fal.ai/docs/documentation/agent/sdk/methods.md). |
| `AgentResponsesClient` | Type for `agent.responses`. |
| `isAgentTerminal(response)` | True for `completed`, `incomplete`, `failed`, or `cancelled`. |
| `isAgentStopped(response)` | True for terminal responses, `waiting_for_input`, or a present `fal.pending_submission`. |
| `AgentRequestError` | Request failure with optional response and retry context. |
| `AgentProtocolError` | Invalid response or stream protocol. |
| `Agent*` data types | Complete definitions in the [type reference](https://fal.ai/docs/documentation/agent/sdk/types.md). |

```ts theme={null}
import { agent } from "./client.ts";
import {
  isAgentStopped,
  isAgentTerminal,
} from "@fal-ai/client";

const response =
  await agent.responses.retrieve("RESPONSE_ID");
console.log(
  isAgentStopped(response),
  isAgentTerminal(response),
);
```

`createAgentClient(config)` accepts a resolved `RequiredConfig`.
For standard setup, use `createFalClient()` to supply transport and retry defaults.

## Runtime requirements

The client uses `fetch`, `AbortController`, `URL`, and asynchronous iterators.
These guides use Node.js 22.22 or later, including its global `File` constructor for document uploads.

Use `agent.projects.documents.upload` to upload and import a project document.
For other uploads, use the shared fal storage client and pass the resulting URL to an Agent request or resource method.
> ## Documentation Index
> Fetch the complete documentation index at: https://fal.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

> ## Agent Instructions
> fal has two developer products. Model APIs run hosted models through an API key. fal Serverless deploys your own Python apps and models on fal GPUs.
> To call a hosted model, start with the [Quick Start](https://fal.ai/docs/documentation/quickstart.md) and the [Model APIs overview](https://fal.ai/docs/documentation/model-apis/overview.md).
> To deploy your own model with fal Serverless, start with these pages:
> - [Introduction to Serverless](https://fal.ai/docs/documentation/serverless/index.md): What fal Serverless is and the three ways to deploy on it.
> - [Installation & Setup](https://fal.ai/docs/documentation/development/getting-started/installation.md): Install the fal CLI with `pip install fal` and authenticate.
> - [Quick Start](https://fal.ai/docs/documentation/development/getting-started/quick-start.md): Build a Hello World app, test it with `fal run`, and ship it with `fal deploy`.
> - [App Lifecycle](https://fal.ai/docs/documentation/development/app-lifecycle.md): How a `fal.App` goes from code to running runners.
> - [Define Your Endpoints](https://fal.ai/docs/documentation/development/endpoints-overview.md): Structure the API endpoints that your app exposes.
> - [Deploy to Production](https://fal.ai/docs/documentation/deployment/deploy-to-production.md): Persistent URLs, authentication modes, and automatic scaling.
> - [Machine Types](https://fal.ai/docs/documentation/deployment/machine-types.md): Available GPU and CPU machine types and how to choose one.
> - [Pricing](https://fal.ai/docs/documentation/serverless/pricing.md): Per-second billing and the runner states that are billed.
> - [Scaling Parameter Reference](https://fal.ai/docs/documentation/deployment/scale-your-application.md): Parameters that control runners, concurrency, and scale to zero.
> - [Optimizing Cold Starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts.md): Causes of cold starts and ways to make them shorter.
> - [Examples](https://fal.ai/docs/examples/index.md): Complete Serverless apps for image, video, audio, 3D, realtime, and multi-GPU workloads.
> - [Migrating to fal](https://fal.ai/docs/documentation/development/migrating-to-fal.md): Guides to move an existing Docker server or an app from another platform to fal.
> fal Serverless deploys need access that the fal team approves for each account. Request access at https://fal.ai/dashboard/serverless-get-started.

# Responses and recovery

> Submit tasks, observe response snapshots, and recover without creating duplicate work.

Use the [quickstart client](https://fal.ai/docs/documentation/agent/sdk/quickstart.md#create-a-client). Replace uppercase IDs with your resource IDs.

A response represents one task. Use its ID to observe, answer, or cancel that task.

## Methods

All methods below belong to the configured `agent` client.
`Response` in this table means `AgentResponseView`.

| Method | Result | Behavior |
| - | - | - |
| `run(request, options?)` | `Promise<Response>` | Creates a response, then polls until it stops or needs input. |
| `stream(request, options?)` | `AsyncIterable<Response>` | Creates a response, then streams snapshots. |
| `responses.create(request, options?)` | `Promise<Response>` | Returns the accepted response without waiting for completion. |
| `responses.retrieve(id, options?)` | `Promise<Response>` | Reads the current snapshot once. |
| `responses.wait(id, options?)` | `Promise<Response>` | Polls an existing response. |
| `responses.stream(id, options?)` | `AsyncIterable<Response>` | Streams an existing response. |
| `responses.answer(id, input, options?)` | `Promise<Response>` | Answers a pending input request. |
| `responses.cancel(id, options?)` | `Promise<Response>` | Requests cancellation of execution. |
| `responses.selectFinalArtifacts(id, input, options?)` | `Promise<Response>` | Saves explicit final artifact selections. |

## Request fields

| Field | Required | Description |
| - | - | - |
| `input` | Yes | A string of 1–100,000 characters, or an array containing one user message. |
| `conversation` | No | Adds a new response to this conversation. |
| `previous_response_id` | No | Continues from the latest settled response. Mutually exclusive with `conversation`. |
| `model` | No | Reasoning model ID from `models.listAgentModels()`. Overrides the default for this response. |
| `fal.generation_settings` | No | A generation settings snapshot. |
| `fal.generation_settings_overrides` | No | Generation setting overrides for this response. |
| `fal.skills` | No | Skill names to activate. Activated skills carry into later conversation turns. |
| `fal.on_ambiguity` | No | Only `"ask"` is supported. |

A structured user message has `role: "user"` and 1–40 content parts.
Supported parts are `input_text`, `input_image`, `input_file`, and `fal.input_artifact`.
Use `image_url` for images and `file_url` for files. See [media inputs](https://fal.ai/docs/documentation/agent/sdk/media.md).

Follow-ups create new response IDs. Answers continue the existing response ID.

## Options

| Option | Default | Applies to |
| - | - | - |
| `signal` | None | Local requests and observation. Aborting does not cancel server execution. |
| `timeoutMs` | No deadline | Positive finite deadline for the helper, including retries and observation. |
| `idempotencyKey` | Generated for mutations | Reuse the same key and body to recover a create, answer, or plan command. |
| `onAccepted` | None | `run()` and `stream()`. Called after acceptance, before observation. |
| `pollIntervalMs` | `1000` | Polling helpers. Must be nonnegative and finite. |
| `maxReconnects` | `3` | Streaming. Maximum consecutive failed or disconnected observation attempts. |
| `reconnectDelayMs` | `500` | Streaming. Delay between reconnect attempts. |

`selectFinalArtifacts` uses resource options: `signal` and `timeoutMs` only.
It uses `expected_sequence_number` to detect conflicting writes.

`maxReconnects` must be a nonnegative integer. `reconnectDelayMs` must be nonnegative and finite.
Idempotency keys must be nonempty, single-line strings with at most 200 characters.
`onAccepted` is synchronous. The helper does not await a promise returned by this callback.
Use `responses.create` when durable asynchronous storage must finish before observation starts.

## Read the response

| Field | Meaning |
| - | - |
| `id` | Stable response ID. |
| `status` | Execution status from the table below. |
| `output` | Ordered messages, operations, artifacts, and input requests. |
| `output_text` | Derived text from the output messages. |
| `artifacts` | Derived list of available artifacts. |
| `final_artifacts` | Artifacts explicitly selected as final results. |
| `pending_inputs` | Input requests that currently require an answer. |
| `error` | Response failure details, or `null`. |
| `fal.conversation_id` | Conversation that owns the response. |
| `fal.phase` | `queued`, `running`, `waiting_for_input`, `cancelling`, or `finished`. |
| `fal.sequence_number` | Cursor for changes reflected in this snapshot. |

| Status | Terminal | Meaning |
| - | - | - |
| `queued` | No | The task is waiting to run. |
| `in_progress` | No | The task is active or waiting for user input. |
| `completed` | Yes | The response completed. Inspect individual operations for handled generation failures. |
| `incomplete` | Yes | The response stopped before full completion. |
| `failed` | Yes | The response failed. Available artifacts can remain usable. |
| `cancelled` | Yes | The response was cancelled. |

Observation also stops at `fal.phase === "waiting_for_input"`, even when the status is not terminal.
After answering, resume observation with the same response ID.
Observation also stops when `fal.pending_submission` reports a saved answer that could not resume.
Follow [saved-answer recovery](https://fal.ai/docs/documentation/agent/sdk/inputs.md#recover-a-saved-answer-that-could-not-resume) before resuming observation.

`fal.model_usage` reports conversation model tokens across the response's turns.
Its `scope` is `"conversation_model"`.
The `input_tokens` and `output_tokens` fields are included only when every turn has reported that count.
These counts exclude media generation and auxiliary model calls. An absent field or `null` means unavailable, never zero.
`usage` is `null` when complete accounting is unavailable. Do not treat conversation model counts as a billing total.
`fal.pending_input_ids` and `fal.final_artifact_ids` reference items in `output`.
The convenience views are derived getters. `JSON.stringify(response)` omits them.
Read the getters explicitly when saving a presentation view.

## Example snapshot

This illustrative accepted response has no output yet. IDs vary for each request.
The derived fields `output_text`, `artifacts`, `final_artifacts`, and `pending_inputs` are added by the SDK.

```json theme={null}
{
  "id": "resp_example",
  "status": "queued",
  "output": [],
  "error": null,
  "usage": null,
  "fal": {
    "conversation_id": "conversation_example",
    "phase": "queued",
    "sequence_number": 0,
    "pending_input_ids": [],
    "final_artifact_ids": []
  },
  "output_text": "",
  "artifacts": [],
  "final_artifacts": [],
  "pending_inputs": []
}
```

### Output item types

| `type` | Contents | How to use it |
| - | - | - |
| `message` | Assistant content with `output_text` or `fal.block` parts. | Render text and supported blocks. Use a block's `fallback_text` for unknown kinds. |
| `fal.operation` | Operation status, artifact IDs, and an optional error or progress. | Show work in progress and handled generation failures. |
| `fal.artifact` | Completed media identity, revision, and optional files. | Display, download, or reference the media in a new task. |
| `fal.input_request` | A clarification or approval with its status and prompt. | Collect a decision from the user, then answer the request. |

Treat IDs as opaque strings. Response, input request, and artifact IDs identify different resources.

## Stream snapshots

The stream yields complete snapshots, not text deltas.
Replace the displayed state on each update. Do not append each snapshot's `output_text`.

```ts theme={null}
import { agent } from "./client.ts";

for await (const response of agent.responses.stream(
  "RESPONSE_ID",
)) {
  console.log(
    response.status,
    response.output_text,
  );
}
```

The SDK reconnects to existing work when an SSE connection closes.

## Recover an uncertain submission

Save the exact request body and idempotency key before the first attempt.

```ts theme={null}
import { agent } from "./client.ts";

const response = await agent.responses.create(
  { input: "Photograph a blue ceramic mug." },
  { idempotencyKey: "SAVED_COMMAND_KEY" },
);

console.log(response.id);
```

Retry an uncertain command with the same key and body.
A command key is scoped to your account and fal project, so replacing your API key does not create new work.
A new command key creates new work. A changed body with an existing command key returns a conflict.
`SAVED_COMMAND_KEY` represents the key stored before the original attempt. Use its exact saved input, too.

## Handle errors

Inspect `response.status` and `response.error` for execution failures.
Catch `AgentRequestError` for request failures.
See [errors and troubleshooting](https://fal.ai/docs/documentation/agent/sdk/errors.md) for recovery actions and error context.

## Cancel execution

```ts theme={null}
import { agent } from "./client.ts";

await agent.responses.cancel("RESPONSE_ID");
const response =
  await agent.responses.wait("RESPONSE_ID");
console.log(response.status);
```

Closing a stream, aborting a signal, or reaching a timeout only stops local observation.
Cancellation requests server and provider cancellation. It does not refund charges already incurred.
If cancellation fails, retrieve the same response and retry cancellation.
The response can remain active until cancellation is confirmed.
> ## Documentation Index
> Fetch the complete documentation index at: https://fal.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

> ## Agent Instructions
> fal has two developer products. Model APIs run hosted models through an API key. fal Serverless deploys your own Python apps and models on fal GPUs.
> To call a hosted model, start with the [Quick Start](https://fal.ai/docs/documentation/quickstart.md) and the [Model APIs overview](https://fal.ai/docs/documentation/model-apis/overview.md).
> To deploy your own model with fal Serverless, start with these pages:
> - [Introduction to Serverless](https://fal.ai/docs/documentation/serverless/index.md): What fal Serverless is and the three ways to deploy on it.
> - [Installation & Setup](https://fal.ai/docs/documentation/development/getting-started/installation.md): Install the fal CLI with `pip install fal` and authenticate.
> - [Quick Start](https://fal.ai/docs/documentation/development/getting-started/quick-start.md): Build a Hello World app, test it with `fal run`, and ship it with `fal deploy`.
> - [App Lifecycle](https://fal.ai/docs/documentation/development/app-lifecycle.md): How a `fal.App` goes from code to running runners.
> - [Define Your Endpoints](https://fal.ai/docs/documentation/development/endpoints-overview.md): Structure the API endpoints that your app exposes.
> - [Deploy to Production](https://fal.ai/docs/documentation/deployment/deploy-to-production.md): Persistent URLs, authentication modes, and automatic scaling.
> - [Machine Types](https://fal.ai/docs/documentation/deployment/machine-types.md): Available GPU and CPU machine types and how to choose one.
> - [Pricing](https://fal.ai/docs/documentation/serverless/pricing.md): Per-second billing and the runner states that are billed.
> - [Scaling Parameter Reference](https://fal.ai/docs/documentation/deployment/scale-your-application.md): Parameters that control runners, concurrency, and scale to zero.
> - [Optimizing Cold Starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts.md): Causes of cold starts and ways to make them shorter.
> - [Examples](https://fal.ai/docs/examples/index.md): Complete Serverless apps for image, video, audio, 3D, realtime, and multi-GPU workloads.
> - [Migrating to fal](https://fal.ai/docs/documentation/development/migrating-to-fal.md): Guides to move an existing Docker server or an app from another platform to fal.
> fal Serverless deploys need access that the fal team approves for each account. Request access at https://fal.ai/dashboard/serverless-get-started.

# Questions and approvals

> Answer questions and approvals, then resume the same Agent response.

Use the [quickstart client](https://fal.ai/docs/documentation/agent/sdk/quickstart.md#create-a-client). Replace uppercase IDs with values from the pending request.
The `SAVED_*_KEY` values represent persisted keys for those answers.

When `response.fal.phase` is `waiting_for_input`, read `response.pending_inputs` for the questions or approvals that need an answer.

## Answer a clarification

Render each question's text and options using its `multiple` and `allow_text` fields. Use IDs from the pending input request.

```ts theme={null}
import { agent } from "./client.ts";

await agent.responses.answer(
  "RESPONSE_ID",
  {
    input_request_id: "INPUT_REQUEST_ID",
    answer: {
      kind: "answers",
      answers: [
        {
          question_id: "QUESTION_ID",
          selected_option_ids: ["OPTION_ID"],
        },
      ],
    },
  },
  { idempotencyKey: "SAVED_ANSWER_KEY" },
);
```

Answer every question exactly once. Select only the returned option IDs, without duplicates.
When `multiple` is false, select at most one option.
Include free text only when `allow_text` is true.
Each answer requires an option or nonempty text.
Submit 1–20 answers, with at most 20 selected options per question and 2,000 characters of text.

Model preference questions use the same answer format. Select the returned option IDs.
The answer applies the requested preference change before execution continues.

## Submit an approval decision

An approval identifies its target with `target.item_id` and `target.revision`.
The `accepted_answers` field lists the permitted decisions for that target.

```ts theme={null}
import { agent } from "./client.ts";

await agent.responses.answer(
  "RESPONSE_ID",
  {
    input_request_id: "INPUT_REQUEST_ID",
    answer: {
      kind: "approval",
      decision: "approve",
    },
  },
  { idempotencyKey: "SAVED_APPROVAL_KEY" },
);
```

Send `approve` to allow the requested action or `reject` to decline it.

Input request states are `pending`, `answered`, `rejected`, `expired`, and `cancelled`.
An optional `expires_at` gives the expiry time. Only pending requests can accept an answer.

## Resume and recover

After answering, call `responses.wait(id)` or `responses.stream(id)` with the same response ID. The agent can request another input.

If the acknowledgement is lost, retry with the exact answer body and idempotency key.
If the input is stale, retrieve the response and render its current pending inputs.

### Recover a saved answer that could not resume

An answer can be saved before the next turn starts.
If that turn fails to start, `fal.pending_submission` contains the `input_request_id`, `action: "retry_input"`, and an `error`.
The response stays unfinished. Polling and streaming helpers return the snapshot.

Fix the reported problem. Retry `responses.answer` with the exact saved body and idempotency key.
This resumes the saved answer without applying the decision twice. Observation alone does not retry submission.
> ## Documentation Index
> Fetch the complete documentation index at: https://fal.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

> ## Agent Instructions
> fal has two developer products. Model APIs run hosted models through an API key. fal Serverless deploys your own Python apps and models on fal GPUs.
> To call a hosted model, start with the [Quick Start](https://fal.ai/docs/documentation/quickstart.md) and the [Model APIs overview](https://fal.ai/docs/documentation/model-apis/overview.md).
> To deploy your own model with fal Serverless, start with these pages:
> - [Introduction to Serverless](https://fal.ai/docs/documentation/serverless/index.md): What fal Serverless is and the three ways to deploy on it.
> - [Installation & Setup](https://fal.ai/docs/documentation/development/getting-started/installation.md): Install the fal CLI with `pip install fal` and authenticate.
> - [Quick Start](https://fal.ai/docs/documentation/development/getting-started/quick-start.md): Build a Hello World app, test it with `fal run`, and ship it with `fal deploy`.
> - [App Lifecycle](https://fal.ai/docs/documentation/development/app-lifecycle.md): How a `fal.App` goes from code to running runners.
> - [Define Your Endpoints](https://fal.ai/docs/documentation/development/endpoints-overview.md): Structure the API endpoints that your app exposes.
> - [Deploy to Production](https://fal.ai/docs/documentation/deployment/deploy-to-production.md): Persistent URLs, authentication modes, and automatic scaling.
> - [Machine Types](https://fal.ai/docs/documentation/deployment/machine-types.md): Available GPU and CPU machine types and how to choose one.
> - [Pricing](https://fal.ai/docs/documentation/serverless/pricing.md): Per-second billing and the runner states that are billed.
> - [Scaling Parameter Reference](https://fal.ai/docs/documentation/deployment/scale-your-application.md): Parameters that control runners, concurrency, and scale to zero.
> - [Optimizing Cold Starts](https://fal.ai/docs/documentation/serverless/optimizations/optimize-cold-starts.md): Causes of cold starts and ways to make them shorter.
> - [Examples](https://fal.ai/docs/examples/index.md): Complete Serverless apps for image, video, audio, 3D, realtime, and multi-GPU workloads.
> - [Migrating to fal](https://fal.ai/docs/documentation/development/migrating-to-fal.md): Guides to move an existing Docker server or an app from another platform to fal.
> fal Serverless deploys need access that the fal team approves for each account. Request access at https://fal.ai/dashboard/serverless-get-started.

# Media and costs

> Read completed artifacts, reuse media in follow-ups, and select final results.

Use the [quickstart client](https://fal.ai/docs/documentation/agent/sdk/quickstart.md#create-a-client). Replace uppercase IDs with your resource IDs.

Pending generation appears as a `fal.operation`.
Completed media appears in `response.artifacts` as a `fal.artifact`.

## Read artifacts

`artifacts.retrieve(id, { revision }?)` returns an `AgentArtifact`. Omit `revision` to read the available version. Media artifacts use revision `1`.
An unavailable revision returns `404`.
Each artifact has an ID, revision, and optional files.
A file includes its role, URL, MIME type, and optional URL expiry.

```ts theme={null}
import { agent } from "./client.ts";

const artifact =
  await agent.artifacts.retrieve("ARTIFACT_ID");
console.log(artifact.files);
```

Artifact reads enforce ownership and retention.
An artifact ID is different from a library asset-record ID.

## Refine an existing result

Reference a completed artifact alongside the new instruction to reuse media without uploading it again.

```ts theme={null}
import { agent } from "./client.ts";

const response = await agent.run({
  conversation: "CONVERSATION_ID",
  input: [
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: "Make the lighting warmer.",
        },
        {
          type: "fal.input_artifact",
          artifact_id: "ARTIFACT_ID",
        },
      ],
    },
  ],
});

console.log(response.status, response.artifacts);
```

A `fal.input_artifact` part accepts an optional `revision` of `1`. Omit it to use the available artifact.
This creates a new response in the same conversation.
A media refinement can incur new generation charges.

For an external image, use `{ type: "input_image", image_url }`.
For a file, use `{ type: "input_file", file_url, mime_type }`.
The URL must be accessible to the runtime. These content parts reference files and do not upload them.

## Select final results

Completion does not mark every artifact as a final result.
After the response finishes, select final artifacts with its current sequence number.

```ts theme={null}
import { agent } from "./client.ts";

const response =
  await agent.responses.retrieve("RESPONSE_ID");

await agent.responses.selectFinalArtifacts(
  response.id,
  {
    artifact_ids: ["ARTIFACT_ID"],
    expected_sequence_number:
      response.fal.sequence_number,
  },
);
```

The returned `final_artifacts` reflects the selection.
Pass an empty array to clear it. On a `409`, retrieve the current response and apply the selection to that version.

## Inspect generation costs

```ts theme={null}
import { agent } from "./client.ts";

const summary =
  await agent.conversations.generationSummary(
    "CONVERSATION_ID",
  );
console.log(summary);
```

The summary reports generation costs and unpriced requests for that conversation.
`totalCostNanoUsd` and `costsNanoUsd` use billionths of a US dollar. Divide by `1_000_000_000` for USD.
`unpricedRequestCount` counts requests without a price. The reported total excludes those costs and LLM usage.

## Handle partial results

A failed response can retain usable artifacts.
Inspect each operation for generation failures and the response error for execution failure.
Export blocks can contain download links without a corresponding SDK artifact.
Render their `fallback_text` when your application does not understand the block kind.
