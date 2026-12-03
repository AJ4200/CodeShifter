# CodeShifter

CodeShifter is a Groq-powered code translator that shifts code across languages in seconds. Choose a mode, pick a model, paste your input, and get clean output with automatic copy-to-clipboard.

## Features
- Code-to-code and natural-language-to-code modes
- 40+ language targets
- Groq model selection
- Fast streaming generation with cancel and retry controls
- Keyboard-first workflow with `Ctrl/Cmd+Enter`, `Alt+1`–`Alt+5`, arrow-key tabs, and editor window shortcuts
- Local-first language detection for common code, with Groq fallback only when the browser result is uncertain
- Mobile bottom navigation, responsive control layouts, and touch-resizable floating editors
- Downloadable editor results, character limits, privacy notices, and basic fence/delimiter validation cues
- Polished cyan/black/white UI with shadcn-style components
- Separate Code Shifter, Code Explain, Code Optimizer, Common Snippet Generator, and Project Starter tools
- AI-generated common snippets and starter projects for each listed programming technology
- Text-based code explanations with follow-up questions
- Language-aware code optimization for performance, readability, security, or balanced improvements
- Line-level optimizer diff with per-change accept/reject controls and automated risk cues
- Versioned EULA with browser-local acceptance and footer access
- Browser-local multi-entry run history with search, rename, delete, restore, and reset controls

The available models are Groq's production `openai/gpt-oss-120b` (default)
and `openai/gpt-oss-20b`. Model availability depends on your Groq account;
see [Groq's supported models](https://console.groq.com/docs/models).

## Tech Stack
- Next.js (App Router)
- AI SDK + Groq
- Tailwind CSS
- Radix UI + shadcn-style components
- CodeMirror editor

## Getting Started
1. Install dependencies:

```bash
pnpm install
```

2. Create a `.env` file with your Groq API key:

```bash
GROQ_API_KEY=your_api_key_here
```

3. Run the dev server:

```bash
pnpm dev
```

4. Open the app:

```text
http://localhost:3000
```

## API
`POST /api/translate`

Body:
- `inputLanguage` (string)
- `outputLanguage` (string)
- `inputCode` (string)
- `model` (string)

Returns plain text output from the model.

`POST /api/workbench` powers snippets, project starters, and explanations using
the selected Groq model. All generation requires `GROQ_API_KEY`.
`POST /api/detect-language` identifies supported code languages, and
`POST /api/optimize` returns optimized code, a summary, and specific changes.

## Connected tools

Select a technology and a common task (or describe a custom task) to generate a
snippet. Use **Use in Code Shifter** to replace the code-entry contents with it.
For project starters, describe the project, generate it, and download the files
individually into the displayed relative paths. You can also load an individual
project file into Code Shifter. Follow the generated setup
instructions; some technologies require a host project, database, or external
tool. AI-generated code and commands can be incorrect, so review them before use.

The explainer has its own editor, or can use a snapshot of Code Shifter's input
or output. Common languages are detected locally when code is pasted; uncertain
code falls back to Groq for detection and syntax highlighting. Check the result
and change the language manually if needed; unsupported highlighters display
plain text. Typed code can also be detected with **Detect language** or assigned
a language manually.
Follow-up questions are text-based. Code, questions, and conversation history
are sent to Groq to generate answers. Start a new explanation to use changed
code or continue after reaching the conversation limit.

The Code Optimizer detects the language of pasted code and can also detect typed
code on demand or accept a manual language selection. Choose a balanced,
performance, readability, or security goal and optionally add constraints. The
result includes optimized source, a summary, and a list of changes, and can be
sent directly to Code Shifter. Always review generated code before using it;
optimization does not run the code or automatically benchmark behavior.

CodeShifter remembers the selected feature and model, along with each tool's
inputs, languages, conversations, and results in browser storage. Use the trash
button beside the model selector to clear saved workspace history. This storage
is local to the browser and should not be treated as secure storage for secrets.
The **History** button opens up to 50 timestamped runs across all tools. Search,
rename, delete, or restore a saved run to reopen its complete workspace state.

## Scripts
- `pnpm dev`
- `pnpm build`
- `pnpm start`
- `pnpm lint`

## Credits
Built by aj4200.
