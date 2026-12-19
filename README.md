# CultureLens AI

**Human-in-the-loop quality assessment for culturally grounded multimodal datasets in Sinhala, Tamil and English.**

CultureLens AI is an experimental research application for reviewing image–question–answer records. It combines Gemini-assisted multimodal evaluation with human annotation to identify potential cultural, linguistic and visual-grounding issues in datasets.

**Project status:** Initial AI-assisted prototype. The Google AI Studio preview was generated successfully; local dependency installation and end-to-end validation are still in progress. The interface and included synthetic examples are demonstrations, not evidence of validated model performance.

## Motivation

Multilingual vision-language models can struggle with cultural context, especially for underrepresented languages. A dataset may contain a grammatically correct question while the associated image, answer or cultural context is inaccurate.

CultureLens AI explores a structured way to review those issues, with a particular focus on Sri Lankan linguistic and cultural diversity. The project is inspired by research on CulturalVQA, multilingual model evaluation and culturally grounded visual question answering.

## Application Screenshots
<img width="971" height="540" alt="Screenshot 2026-12-19 at 7 33 59 pm" src="https://github.com/user-attachments/assets/e1a6bc8f-c196-42d5-9e79-7625e41dfa4c" />
<img width="971" height="540" alt="Screenshot 2026-12-19 at 7 20 28 pm" src="https://github.com/user-attachments/assets/d11ed99a-9e3d-4eb0-9723-ba1c52e061cb" />
<img width="971" height="540" alt="Screenshot 2026-12-19 at 7 23 24 pm" src="https://github.com/user-attachments/assets/47994586-94d8-42a3-adc1-c7719ff36057" />
<img width="971" height="540" alt="Screenshot 2026-12-19 at 7 23 37 pm" src="https://github.com/user-attachments/assets/3f7ed218-b14f-45fb-86f6-a80fd659706c" />


## Features

- Dashboard for reviewing dataset and annotation statistics.
- Image upload, question and proposed-answer input.
- Sinhala, Tamil and English language selection.
- Gemini-assisted multimodal evaluation.
- Structured rubric covering cultural relevance, question quality, answer correctness and visual grounding.
- Human review, including correction and uncertain judgments.
- Annotation history and CSV export.
- Synthetic cultural examples for demonstration.
- Methodology view explaining the evaluation approach.

These are the intended prototype capabilities; each workflow requires independent testing before research or production use.

## Evaluation rubric

| Dimension | Review question |
|---|---|
| Cultural relevance | Is the content appropriate for the stated cultural context, based on available evidence? |
| Language quality | Is the question clear, natural and semantically appropriate in the selected language? |
| Answer correctness | Does the proposed answer respond accurately to the question? |
| Visual grounding | Is the answer supported by visible details in the image? |

**Human judgment remains authoritative.** AI suggestions should not be treated as verified ground truth. Reviewers should flag ambiguity or insufficient evidence rather than invent unsupported cultural explanations.

## Architecture

```mermaid
flowchart TD
    A["Image, question, proposed answer"] --> B["React + TypeScript interface"]
    B --> C["Express server"]
    C --> D["Gemini multimodal evaluation"]
    D --> E["Proposed rubric scores and explanations"]
    E --> F["Human review and correction"]
    F --> G["Annotation history"]
    G --> H["CSV export"]
```

## Technology stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript |
| Development and build | Vite, tsx |
| Backend | Node.js, Express |
| AI integration | Google Gemini API (`@google/genai`) |
| Styling | Tailwind CSS, Lucide icons |
| Version control | Git and GitHub |

## Project structure

```text
culturelens-ai/
├── src/
│   ├── assets/images/       # Synthetic cultural example images
│   ├── components/         # Dashboard, evaluator, history and methodology views
│   ├── data/               # Synthetic example records
│   ├── utils/              # CSV, image and storage utilities
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   └── types.ts
├── server.ts                # Express backend and Gemini integration
├── package.json             # Dependencies and npm scripts
├── .env.example             # Environment variable template
├── .gitignore
├── vite.config.ts
├── tsconfig.json
├── index.html
└── README.md
```

## Local setup

Install Node.js and npm. The initial export was prepared on a Mac with Node.js 25.4.0 and npm 11.7.0; compatibility with other environments has not yet been verified.

Clone the repository or download the source code, then open the project directory.

### 1. Install dependencies

```bash
npm install
```

If npm reports an esbuild peer-dependency conflict with Vite 8, update the development dependency to a compatible version, then retry:

```bash
npm pkg set 'devDependencies.esbuild=^0.28.0'
npm install --fetch-retries=5
```

If downloads time out, check connectivity with `npm ping` and retry on a stable connection. Do not bypass dependency conflicts with force flags.

### 2. Configure the Gemini API

Create a private environment file using the supplied template:

```bash
cp -n .env.example .env
```

Set `GEMINI_API_KEY` to your own key from [Google AI Studio](https://aistudio.google.com/apikey). Never commit the actual `.env` file or a real API key.

### 3. Start development

```bash
npm run dev
```

Open the localhost address printed in the terminal.

### 4. Check the implementation

```bash
npm run lint
npm run build
```

These run the configured TypeScript check and production frontend build. Successful execution on the exported local project has not yet been confirmed.

## How to use

1. Open the evaluation view.
2. Upload an image that you are permitted to process.
3. Select the question language.
4. Enter your question and proposed answer.
5. Request an AI-assisted assessment.
6. Review its reasoning, scores and uncertainty flags.
7. Approve, reject or correct the suggestions through the human review workflow.
8. Export reviewed annotation records as CSV.

The included synthetic records are illustrative. Do not use restricted competition data, private images or sensitive personal information without permission. API calls may be subject to quota and charges.

## Research and evaluation roadmap

- Validate the rubric with Sinhala and Tamil native-speaking annotators.
- Develop independent reference annotations and inter-annotator agreement procedures.
- Compare manual review with AI-assisted review in a small, controlled pilot.
- Evaluate agreement, error detection, correction rates and annotation time by language.
- Compare multiple vision-language models and document model versions.
- Add batch auditing, reproducible experiment configuration and language-specific analysis.
- Check Unicode handling, privacy controls and application security before public deployment.

## Research background

- Nayak et al. (2024), [Benchmarking Vision Language Models for Cultural Understanding](https://aclanthology.org/2024.emnlp-main.329/), EMNLP.
- Hada et al. (2024), [Are Large Language Model-based Evaluators the Solution to Scaling Up Multilingual Evaluation?](https://aclanthology.org/2024.findings-eacl.71/), Findings of EACL.
- Fu and Liu (2025), [How Reliable is Multilingual LLM-as-a-Judge?](https://aclanthology.org/2025.findings-emnlp.587/), Findings of EMNLP.
- [MMCultureQA — SemEval 2027](https://mmcultureqa-semeval27.github.io/tasks/), culturally grounded visual question answering.

Related tools include [Label Studio](https://labelstud.io/templates/visual_question_answering) and [Argilla](https://docs.argilla.io/latest/). CultureLens AI is an exploratory specialized workflow, not a claim to replace those platforms or an official shared-task tool.

## Human–AI collaboration and acknowledgement

Developed by **Chathuri Alwis** as a personal AI research and software portfolio project during **DevFest Sri Lanka 2026**.

The initial prototype was generated through natural-language prompting in Google AI Studio, inspired by Ammar Ahamed's codelab, *From Idea to Validated, Working App in 60 Minutes, No Code*. Product research, requirements, implementation review, local testing and GitHub version control are part of the ongoing learning process.

This project is independent of Google, DevFest, the workshop instructor and the MMCultureQA organizers.

---

*An experimental step toward more transparent, culturally responsive and human-centred multimodal AI.*
