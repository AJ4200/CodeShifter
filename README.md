# CodeShifter

CodeShifter is a Groq-powered code translator that shifts code across languages in seconds. Choose a mode, pick a model, paste your input, and get clean output with automatic copy-to-clipboard.

## Features
- Code-to-code and natural-language-to-code modes
- 40+ language targets
- Groq model selection
- Fast streaming-free responses
- Polished cyan/black/white UI with shadcn-style components
- AI-generated common snippets and starter projects for each listed programming technology
- Code explanations read aloud, with spoken or typed follow-up questions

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

## Snippets, projects, and explanations

Select a technology and a common task (or describe a custom task) to generate a
snippet. Use **Use as translation input** to replace the editor contents with it.
For project starters, describe the project, generate it, and download the files
individually into the displayed relative paths. Follow the generated setup
instructions; some technologies require a host project, database, or external
tool. AI-generated code and commands can be incorrect, so review them before use.

The explainer uses a snapshot of the original input or the latest shifted output.
It reads answers aloud when browser speech synthesis is available. Follow-up
questions can be typed or dictated in browsers that support speech recognition;
microphone permission and a secure context may be required. Speech recognition
may send audio to the browser provider. Questions are submitted only when you
select **Send question**. Code, questions, and conversation history are sent to
Groq to generate answers. Start a new explanation to use changed code or continue
after reaching the conversation limit.

## Scripts
- `pnpm dev`
- `pnpm build`
- `pnpm start`
- `pnpm lint`

## Credits
Built by aj4200.
