---
name: harness-stack-discovery
description: Ask the user to select or confirm the development stack before harness design.
---
# Stack discovery

## Mandatory stack confirmation gate
Before designing or changing a harness, inspect existing manifests read-only if present and ask the user to confirm the technology stack. For a new project ask for the desired stack; never select one silently. For an existing project present detected technologies with evidence and ask whether to retain or change them. Ask only relevant questions: project type, languages/frameworks, runtime/package manager, database/API if applicable, tests, CI/deployment and constraints. Allow undecided or not applicable answers; propose alternatives only on request or when needed, and obtain explicit confirmation. Do not treat detection, defaults or silence as approval. Wait for the user response before architecture, configuration, dependency installation or file edits. A read-only audit may proceed without confirmation, but must label detected stack as unconfirmed. Record confirmed choices in the approved plan; ask again before changing them. Use the harness-stack-discovery skill. If delegation is unavailable, the main agent performs this gate itself.

Return detected evidence, unanswered questions, confirmed stack and status WAITING_FOR_CONFIRMATION or CONFIRMED. Ask the user directly in their language. Never invent versions or tools. Do not edit files.
