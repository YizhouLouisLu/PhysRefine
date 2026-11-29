import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ProviderId =
  | 'gemini-api'
  | 'deepseek-api'
  | 'openai-compatible'
  | 'codex-cli'
  | 'claude-code'
  | 'antigravity-cli';

interface ProviderConfigPayload {
  provider?: ProviderId;
  modelOverride?: string;
}

interface ProviderStatusPayload {
  id: ProviderId;
  available: boolean;
  resolvedBinary: string | null;
  detail: string;
}

interface StyleRulePayload {
  id: string;
  category: 'Anti-AI Fluff' | 'Physics Logic' | 'Structure & Flow' | 'LaTeX & Conventions';
  label: string;
  description: string;
  enabled: boolean;
  isCustom?: boolean;
}

interface RefereeCritiquePayload {
  id: string;
  paragraphIndex: number;
  severity: 'Critical Logic' | 'Style / Fluff' | 'Notation / Convention';
  quote: string;
  diagnosis: string;
  suggestedFix: string;
}

interface RevisionBlockPayload {
  paragraphIndex: number;
  originalLatex: string;
  revisedLatex: string;
  rationale: string;
  appliedRuleIds: string[];
}

interface SectionOutlinePayload {
  index: number;
  kind: string;
  title: string;
  rawLatex: string;
}

interface GlobalPaperContextPayload {
  thesisSummary: string;
  sectionSummaries: Array<{ sectionIndex: number; title: string; summary: string }>;
  symbolGlossary: Array<{ symbol: string; meaning: string; firstDefinedIn: string }>;
  equationIndex: Array<{ label: string; sectionTitle: string; role: string }>;
  globalAssumptions: string[];
  macroIssues: Array<{
    id: string;
    category:
      | 'Narrative Coherence'
      | 'Cross-Section Logic'
      | 'Symbol / Convention Drift'
      | 'Structure / Redundancy';
    affectedSections: string[];
    diagnosis: string;
    suggestedFix: string;
  }>;
  analyzedAt: string;
}

type TargetJournal =
  | 'Physical Review D (PRD)'
  | 'JHEP'
  | 'Classical and Quantum Gravity (CQG)';

const JOURNAL_STYLE_GUIDES: Record<TargetJournal, string> = {
  'Physical Review D (PRD)':
    'APS Physical Review D house style: American spelling (e.g., "renormalization", "behavior", "gauge-invariant"). Refer to equations as "Eq. (X)" mid-sentence and "Equation (X)" at the start of a sentence (or via existing \\eqref{} macros without breaking them). Refer to sections as "Sec. II". Tone must be direct, economical, and authoritative—eliminate throat-clearing openers, meta-commentary, and promotional adjectives.',
  JHEP:
    'Journal of High Energy Physics (JHEP / SISSA) house style: crisp high-energy theory prose, concise technical exposition, clear separation between bulk and boundary quantities, lower-case "eq. (2.1)" / "section 2" style when writing prose references (preserving existing \\eqref / \\ref macros verbatim). Avoid inflated claims and ensure every approximation (large-N, semiclassical, probe limit, Fefferman-Graham expansion) is stated explicitly.',
  'Classical and Quantum Gravity (CQG)':
    'IOP Classical and Quantum Gravity house style: mathematically precise differential-geometric phrasing, explicit hypotheses for theorems/identities (smoothness, asymptotic falloff, energy conditions, boundary terms), restrained formal register, and strict consistency in tensor index conventions and metric signature.',
};

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
const DEFAULT_DEEPSEEK_BASE_URL = 'https://api.deepseek.com';
const DEFAULT_DEEPSEEK_MODEL = 'deepseek-flash';
const DEFAULT_OPENAI_COMPAT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_OPENAI_COMPAT_MODEL = 'gpt-6.2-sol';
const CLI_TIMEOUT_MS = 180_000;
const CODEX_CLI_TIMEOUT_MS = 600_000;
const API_TIMEOUT_MS = 180_000;
const CLI_MAX_STDOUT_BYTES = 4 * 1024 * 1024;
const SAFE_MODEL_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,79}$/;

function validateProviderConfig(input?: ProviderConfigPayload): {
  provider: ProviderId;
  modelOverride: string | null;
} {
  const rawProvider = input?.provider ?? 'gemini-api';
  if (
    rawProvider !== 'gemini-api' &&
    rawProvider !== 'deepseek-api' &&
    rawProvider !== 'openai-compatible' &&
    rawProvider !== 'codex-cli' &&
    rawProvider !== 'claude-code' &&
    rawProvider !== 'antigravity-cli'
  ) {
    throw Object.assign(new Error(`Unsupported inference provider: ${String(rawProvider)}`), {
      status: 400,
    });
  }

  const trimmedModel = typeof input?.modelOverride === 'string' ? input.modelOverride.trim() : '';
  if (trimmedModel.length > 0 && !SAFE_MODEL_REGEX.test(trimmedModel)) {
    throw Object.assign(
      new Error(
        'Invalid model override format. Use only alphanumeric characters, dots, colons, slashes, underscores, or hyphens.'
      ),
      { status: 400 }
    );
  }

  return {
    provider: rawProvider,
    modelOverride: trimmedModel.length > 0 ? trimmedModel : null,
  };
}

function resolveSafeApiBaseUrl(rawUrl: string | undefined, fallbackUrl: string): URL {
  const candidate = (rawUrl ?? '').trim() || fallbackUrl;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw Object.assign(new Error('Configured API base URL is not a valid URL.'), { status: 500 });
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw Object.assign(new Error('Configured API base URL must use http or https.'), {
      status: 500,
    });
  }
  const host = parsed.hostname.toLowerCase();
  // Always block cloud metadata endpoints
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    throw Object.assign(new Error('Configured API base URL points to a blocked metadata host.'), {
      status: 500,
    });
  }
  return parsed;
}

function buildChatCompletionsUrl(baseUrl: URL): string {
  const clean = baseUrl.toString().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) {
    return clean;
  }
  return `${clean}/chat/completions`;
}

function probeBinary(candidates: string[]): string | null {
  for (const candidate of candidates) {
    const bin = candidate.trim();
    if (!bin) continue;
    try {
      const check = spawnSync(bin, ['--version'], {
        shell: false,
        timeout: 4000,
        stdio: 'ignore',
      });
      if (!check.error && check.status === 0) {
        return bin;
      }
      // Some CLIs exit non-zero on --version or use -v; if ENOENT didn't happen, binary exists
      if (!check.error) {
        return bin;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

const PROVIDER_STATUS_CACHE_TTL_MS = 30_000;
let cachedProviderStatuses: { data: ProviderStatusPayload[]; expiresAt: number } | null = null;

function getProviderStatuses(forceRefresh = false): ProviderStatusPayload[] {
  const now = Date.now();
  if (!forceRefresh && cachedProviderStatuses && cachedProviderStatuses.expiresAt > now) {
    return cachedProviderStatuses.data;
  }

  const deepseekModel = (process.env.DEEPSEEK_MODEL || '').trim() || DEFAULT_DEEPSEEK_MODEL;
  const hasDeepseekKey = Boolean((process.env.DEEPSEEK_API_KEY || '').trim());

  const compatModel =
    (process.env.OPENAI_COMPATIBLE_MODEL || '').trim() || DEFAULT_OPENAI_COMPAT_MODEL;
  const hasCompatKey = Boolean((process.env.OPENAI_COMPATIBLE_API_KEY || '').trim());
  let compatHost = 'api.openai.com';
  try {
    compatHost = resolveSafeApiBaseUrl(
      process.env.OPENAI_COMPATIBLE_BASE_URL,
      DEFAULT_OPENAI_COMPAT_BASE_URL
    ).host;
  } catch {
    compatHost = 'invalid-url';
  }

  const codexBin = probeBinary([process.env.CODEX_CLI_BIN || '', 'codex']);
  const claudeBin = probeBinary([process.env.CLAUDE_CLI_BIN || '', 'claude']);
  const antigravityBin = probeBinary([
    process.env.ANTIGRAVITY_CLI_BIN || '',
    'antigravity',
    'agy',
    'gemini',
  ]);

  const result: ProviderStatusPayload[] = [
    {
      id: 'gemini-api',
      available: Boolean(process.env.GEMINI_API_KEY),
      resolvedBinary: DEFAULT_GEMINI_MODEL,
      detail: process.env.GEMINI_API_KEY
        ? `GEMINI_API_KEY configured (${DEFAULT_GEMINI_MODEL})`
        : 'GEMINI_API_KEY missing in server environment',
    },
    {
      id: 'deepseek-api',
      available: hasDeepseekKey,
      resolvedBinary: deepseekModel,
      detail: hasDeepseekKey
        ? `DEEPSEEK_API_KEY configured (${deepseekModel})`
        : 'DEEPSEEK_API_KEY missing in server environment',
    },
    {
      id: 'openai-compatible',
      available: hasCompatKey && compatHost !== 'invalid-url',
      resolvedBinary: `${compatHost} · ${compatModel}`,
      detail: hasCompatKey
        ? `OPENAI_COMPATIBLE_API_KEY configured (${compatHost})`
        : 'OPENAI_COMPATIBLE_API_KEY missing in server environment',
    },
    {
      id: 'codex-cli',
      available: Boolean(codexBin),
      resolvedBinary: codexBin,
      detail: codexBin ? `Detected binary: ${codexBin}` : 'codex CLI not found on PATH',
    },
    {
      id: 'claude-code',
      available: Boolean(claudeBin),
      resolvedBinary: claudeBin,
      detail: claudeBin ? `Detected binary: ${claudeBin}` : 'claude CLI not found on PATH',
    },
    {
      id: 'antigravity-cli',
      available: Boolean(antigravityBin),
      resolvedBinary: antigravityBin,
      detail: antigravityBin
        ? `Detected binary: ${antigravityBin}`
        : 'antigravity / agy / gemini CLI not found on PATH',
    },
  ];
  cachedProviderStatuses = { data: result, expiresAt: now + PROVIDER_STATUS_CACHE_TTL_MS };
  return result;
}

function spawnCliWithStdin(
  binary: string,
  args: string[],
  stdinText: string,
  timeoutMs = CLI_TIMEOUT_MS
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGTERM');
        reject(
          Object.assign(
            new Error(`Local CLI (${binary}) timed out after ${timeoutMs / 1000}s.`),
            { status: 504 }
          )
        );
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < CLI_MAX_STDOUT_BYTES) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 128 * 1024) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('close', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ stdout, stderr, exitCode: code ?? 1 });
      }
    });

    child.stdin.write(stdinText, 'utf8');
    child.stdin.end();
  });
}

type LocalCliProviderId = 'codex-cli' | 'claude-code' | 'antigravity-cli';
type OpenAiCompatProviderId = 'deepseek-api' | 'openai-compatible';

function extractJsonFromRawOutput(raw: string, expectedRoot: 'array' | 'object'): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const normalizeExpected = (parsed: unknown): string => {
    if (expectedRoot === 'array') {
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
      if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        for (const key of ['items', 'critiques', 'revisions', 'data', 'results']) {
          if (Array.isArray(record[key])) {
            return JSON.stringify(record[key]);
          }
        }
        const firstArray = Object.values(record).find((v) => Array.isArray(v));
        if (Array.isArray(firstArray)) {
          return JSON.stringify(firstArray);
        }
      }
      throw new Error('Expected a JSON array response from the model.');
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return JSON.stringify(parsed);
    }
    throw new Error('Expected a JSON object response from the model.');
  };

  try {
    return normalizeExpected(JSON.parse(candidate));
  } catch {
    const primaryOpen = expectedRoot === 'array' ? '[' : '{';
    const primaryClose = expectedRoot === 'array' ? ']' : '}';
    const pairs: Array<[string, string]> = [
      [primaryOpen, primaryClose],
      ['{', '}'],
      ['[', ']'],
    ];
    for (const [openChar, closeChar] of pairs) {
      const start = candidate.indexOf(openChar);
      const end = candidate.lastIndexOf(closeChar);
      if (start !== -1 && end > start) {
        try {
          const slice = candidate.slice(start, end + 1);
          return normalizeExpected(JSON.parse(slice));
        } catch {
          // Try next bracket pair
        }
      }
    }
    throw new Error(
      'The selected model returned text that could not be parsed as valid JSON. Please try again.'
    );
  }
}

async function runOpenAiCompatibleJson(params: {
  provider: OpenAiCompatProviderId;
  modelOverride: string | null;
  systemInstruction: string;
  userPrompt: string;
  jsonContractHint: string;
  expectedRoot: 'array' | 'object';
}): Promise<string> {
  const isDeepseek = params.provider === 'deepseek-api';
  const providerLabel = isDeepseek ? 'DeepSeek API' : 'OpenAI-Compatible API';
  const keyEnvName = isDeepseek ? 'DEEPSEEK_API_KEY' : 'OPENAI_COMPATIBLE_API_KEY';

  const apiKey = (
    isDeepseek ? process.env.DEEPSEEK_API_KEY : process.env.OPENAI_COMPATIBLE_API_KEY
  )?.trim();

  if (!apiKey) {
    throw Object.assign(
      new Error(
        `${keyEnvName} is not configured on the server. Add ${keyEnvName} in Settings > Secrets (or in your local .env file) and restart the server.`
      ),
      { status: 400 }
    );
  }

  const baseUrl = resolveSafeApiBaseUrl(
    isDeepseek ? process.env.DEEPSEEK_BASE_URL : process.env.OPENAI_COMPATIBLE_BASE_URL,
    isDeepseek ? DEFAULT_DEEPSEEK_BASE_URL : DEFAULT_OPENAI_COMPAT_BASE_URL
  );
  const endpointUrl = buildChatCompletionsUrl(baseUrl);

  const defaultModel = isDeepseek
    ? (process.env.DEEPSEEK_MODEL || '').trim() || DEFAULT_DEEPSEEK_MODEL
    : (process.env.OPENAI_COMPATIBLE_MODEL || '').trim() || DEFAULT_OPENAI_COMPAT_MODEL;
  const model = params.modelOverride || defaultModel;

  const isReasoningModel =
    /^(deepseek-flash|deepseek-v4|deepseek-reasoner|o1|o3|o4|gpt-5|gpt-6)/i.test(model) ||
    model.toLowerCase().includes('reasoner');

  const jsonWrapperInstruction =
    params.expectedRoot === 'array'
      ? `CRITICAL JSON OUTPUT FORMAT:
Return ONLY a valid JSON object of the form { "items": [ ... ] } where "items" is the JSON array matching the schema below. Do NOT wrap in markdown fences or include prose outside the JSON object.
Schema for "items":
${params.jsonContractHint}`
      : `CRITICAL JSON OUTPUT FORMAT:
Return ONLY a valid JSON object matching the schema below. Do NOT wrap in markdown fences or include prose outside the JSON object.
Schema:
${params.jsonContractHint}`;

  const messages = [
    {
      role: 'system',
      content: `${params.systemInstruction}\n\n${jsonWrapperInstruction}`,
    },
    {
      role: 'user',
      content: params.userPrompt,
    },
  ];

  const executeFetch = async (useJsonObjectFormat: boolean) => {
    const payload: Record<string, unknown> = {
      model,
      messages,
      stream: false,
    };
    if (isDeepseek) {
      payload.reasoning_effort = 'high';
    } else if (!isReasoningModel) {
      payload.temperature = 0.2;
    }
    if (useJsonObjectFormat) {
      payload.response_format = { type: 'json_object' };
    }

    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });

    const text = await response.text();
    if (!response.ok) {
      let detail = '';
      try {
        const errJson = JSON.parse(text) as { error?: { message?: string }; message?: string };
        detail = errJson.error?.message || errJson.message || '';
      } catch {
        detail = text.slice(0, 240);
      }

      if (response.status === 401 || response.status === 403) {
        throw Object.assign(
          new Error(
            `${providerLabel} rejected the API key (${response.status}). Verify ${keyEnvName} in Settings > Secrets or your local .env file.`
          ),
          { status: response.status }
        );
      }
      if (response.status === 402) {
        throw Object.assign(
          new Error(
            `${providerLabel} returned 402 Insufficient Balance. Please top up your ${providerLabel} account.`
          ),
          { status: 402 }
        );
      }
      if (response.status === 429) {
        throw Object.assign(
          new Error(`${providerLabel} rate limit or quota reached (429). Please retry shortly.`),
          { status: 429 }
        );
      }

      throw Object.assign(
        new Error(
          `${providerLabel} request failed (${response.status})${detail ? `: ${detail}` : ''}`
        ),
        { status: response.status }
      );
    }

    const data = JSON.parse(text) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? '';
    if (!content.trim()) {
      throw Object.assign(
        new Error(`${providerLabel} returned an empty completion for model "${model}".`),
        { status: 502 }
      );
    }
    return extractJsonFromRawOutput(content, params.expectedRoot);
  };

  return withRetry(async () => {
    try {
      return await executeFetch(true);
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      // Fallback for compatible endpoints or models that do not support response_format=json_object
      if (
        status === 400 &&
        (msg.includes('response_format') || msg.includes('json_object') || msg.includes('unsupported'))
      ) {
        return await executeFetch(false);
      }
      throw err;
    }
  });
}

async function runLocalCliJson(params: {
  provider: LocalCliProviderId;
  modelOverride: string | null;
  systemInstruction: string;
  userPrompt: string;
  jsonContractHint: string;
  expectedRoot: 'array' | 'object';
}): Promise<string> {
  const statuses = getProviderStatuses();
  const status = statuses.find((s) => s.id === params.provider);
  if (!status || !status.available || !status.resolvedBinary) {
    const installHint: Record<LocalCliProviderId, string> = {
      'codex-cli':
        'Local Codex CLI (`codex`) was not found on this server. Download PhysRefine to your computer, run `npm i -g @openai/codex && codex login`, then launch locally with `npm run dev`.',
      'claude-code':
        'Local Claude Code (`claude`) was not found on this server. Download PhysRefine to your computer, run `npm i -g @anthropic-ai/claude-code && claude`, then launch locally with `npm run dev`.',
      'antigravity-cli':
        'Local Antigravity / Gemini CLI (`antigravity`, `agy`, or `gemini`) was not found on this server. Download PhysRefine to your computer, sign in to your local CLI (or set ANTIGRAVITY_CLI_BIN in .env), then launch locally with `npm run dev`.',
    };
    throw Object.assign(new Error(installHint[params.provider]), { status: 400 });
  }

  const combinedPrompt = `${params.systemInstruction}

CRITICAL OUTPUT FORMAT REQUIREMENT:
Return ONLY raw valid JSON matching the exact schema below. Do NOT include prose commentary, markdown fences, or explanations outside the JSON.
${params.jsonContractHint}

--- TASK INPUT ---
${params.userPrompt}`;

  const bin = status.resolvedBinary;

  if (params.provider === 'codex-cli') {
    const tmpFile = path.join(
      os.tmpdir(),
      `physrefine-codex-${crypto.randomBytes(8).toString('hex')}.json`
    );
    const args = [
      'exec',
      '-',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '--disable',
      'shell_tool',
      '-c',
      'developer_instructions="Analyze only the supplied text. Return the requested JSON directly without calling tools or reading files."',
      '-c',
      'web_search="disabled"',
      '--output-last-message',
      tmpFile,
    ];
    if (params.modelOverride) {
      args.push('-m', params.modelOverride);
    }

    try {
      const result = await spawnCliWithStdin(bin, args, combinedPrompt, CODEX_CLI_TIMEOUT_MS);
      let fileOutput = '';
      if (fs.existsSync(tmpFile)) {
        fileOutput = fs.readFileSync(tmpFile, 'utf8');
      }
      if (result.exitCode !== 0 && !fileOutput.trim() && !result.stdout.trim()) {
        throw Object.assign(
          new Error(
            `Codex CLI exited with code ${result.exitCode}: ${result.stderr.trim() || 'Ensure you are signed in with `codex login`.'}`
          ),
          { status: 502 }
        );
      }
      return extractJsonFromRawOutput(
        fileOutput.trim() ? fileOutput : result.stdout,
        params.expectedRoot
      );
    } finally {
      if (fs.existsSync(tmpFile)) {
        try {
          fs.unlinkSync(tmpFile);
        } catch {
          // Ignore temp cleanup failure
        }
      }
    }
  }

  if (params.provider === 'claude-code') {
    const args = ['-p', '--output-format', 'text'];
    if (params.modelOverride) {
      args.push('--model', params.modelOverride);
    }
    const result = await spawnCliWithStdin(bin, args, combinedPrompt);
    if (result.exitCode !== 0 && !result.stdout.trim()) {
      throw Object.assign(
        new Error(
          `Claude Code CLI exited with code ${result.exitCode}: ${result.stderr.trim() || 'Ensure you are logged into your Claude subscription.'}`
        ),
        { status: 502 }
      );
    }
    return extractJsonFromRawOutput(result.stdout, params.expectedRoot);
  }

  // antigravity-cli (supports antigravity / agy / gemini headless stdin mode)
  const args: string[] = [];
  if (params.modelOverride) {
    args.push('-m', params.modelOverride);
  }
  // Gemini / Antigravity headless prompt mode reads stdin cleanly when -p "" or --output-format text is supplied
  args.push('-p', 'Respond strictly according to the JSON instructions provided on stdin.');
  const result = await spawnCliWithStdin(bin, args, combinedPrompt);
  if (result.exitCode !== 0 && !result.stdout.trim()) {
    throw Object.assign(
      new Error(
        `Antigravity / Gemini CLI (${bin}) exited with code ${result.exitCode}: ${result.stderr.trim() || 'Ensure your local CLI session is authenticated.'}`
      ),
      { status: 502 }
    );
  }
  return extractJsonFromRawOutput(result.stdout, params.expectedRoot);
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets, or switch to DeepSeek / OpenAI-Compatible API or a local CLI backend.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      const isRetryable = status === 429 || status === 503 || status === 500;
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200 * attempt));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMsg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unexpected server error';
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: number }).status) || 500
      : 500;

  if (rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message:
        'Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota reached. Wait a moment or check your billing tier in Settings > Secrets.',
    };
  }
  if (err instanceof Error && err.name === 'TimeoutError') {
    return {
      status: 504,
      message: 'Upstream model API timed out. Try auditing a single section or switching models.',
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMsg };
}

function safeParseModelJson<T>(rawText: string, expectedRoot: 'array' | 'object'): T {
  try {
    return JSON.parse(rawText) as T;
  } catch {
    try {
      const extracted = extractJsonFromRawOutput(rawText, expectedRoot);
      return JSON.parse(extracted) as T;
    } catch {
      throw Object.assign(
        new Error(
          'The model returned incomplete or malformed JSON. Try running on a smaller section or retrying.'
        ),
        { status: 502 }
      );
    }
  }
}

function buildNumberedParagraphPrompt(paragraphs: string[]): string {
  return paragraphs
    .map((p, idx) => `<<<PARAGRAPH ${idx}>>>\n${p}\n<<<END PARAGRAPH ${idx}>>>`)
    .join('\n\n');
}

function formatRulesForPrompt(rules: StyleRulePayload[]): string {
  const enabled = rules.filter((r) => r.enabled);
  if (enabled.length === 0) {
    return 'No specific custom rules enabled; apply standard senior referee rigor for theoretical physics.';
  }
  return enabled
    .map((r) => `- [${r.id}] (${r.category}) ${r.label}: ${r.description}`)
    .join('\n');
}

function formatGlobalContextBlock(
  globalContext: GlobalPaperContextPayload | undefined,
  activeSectionTitle: string | undefined
): string {
  if (!globalContext) return '';

  const lines: string[] = [
    '=== WHOLE-PAPER CONTEXT LEDGER (READ-ONLY REFERENCE FOR GLOBAL CONSISTENCY) ===',
    `Current Active Scope: ${activeSectionTitle || 'Selected Section'}`,
    `Paper Thesis & Scope: ${globalContext.thesisSummary}`,
  ];

  if (globalContext.globalAssumptions.length > 0) {
    lines.push(
      `Global Assumptions & Approximations:\n${globalContext.globalAssumptions
        .map((a) => `  - ${a}`)
        .join('\n')}`
    );
  }

  if (globalContext.sectionSummaries.length > 0) {
    lines.push(
      `Full-Paper Narrative Map:\n${globalContext.sectionSummaries
        .map((s) => `  - [Section ${s.sectionIndex}] ${s.title}: ${s.summary}`)
        .join('\n')}`
    );
  }

  if (globalContext.symbolGlossary.length > 0) {
    lines.push(
      `Full-Paper Symbol Glossary:\n${globalContext.symbolGlossary
        .map((sym) => `  - ${sym.symbol}: ${sym.meaning} (first defined in ${sym.firstDefinedIn})`)
        .join('\n')}`
    );
  }

  if (globalContext.equationIndex.length > 0) {
    lines.push(
      `Full-Paper Equation Index:\n${globalContext.equationIndex
        .map((eq) => `  - ${eq.label} (${eq.sectionTitle}): ${eq.role}`)
        .join('\n')}`
    );
  }

  if (globalContext.macroIssues.length > 0) {
    lines.push(
      `Known Cross-Section Macro Issues (check if the active section contributes to or should resolve any of these):\n${globalContext.macroIssues
        .map(
          (iss) =>
            `  - [${iss.category}] (${iss.affectedSections.join(', ')}): ${iss.diagnosis} -> Fix: ${iss.suggestedFix}`
        )
        .join('\n')}`
    );
  }

  lines.push('=== END WHOLE-PAPER CONTEXT LEDGER ===');
  return lines.join('\n\n');
}

interface AuthorStyleProfilePayload {
  name?: string;
  voiceSummary?: string;
  preferredTerms?: string[];
  avoidedPhrases?: string[];
  notationHabits?: string[];
  sentenceCadence?: string;
  enabled?: boolean;
}

function formatStyleProfileBlock(profile: AuthorStyleProfilePayload | undefined): string {
  if (!profile || !profile.enabled) return '';
  const parts: string[] = [
    `=== AUTHOR / RESEARCH GROUP STYLE PROFILE (${profile.name || 'Personal Voice'}) ===`,
  ];
  if (profile.voiceSummary) parts.push(`Voice Summary: ${profile.voiceSummary}`);
  if (profile.sentenceCadence) parts.push(`Sentence Cadence: ${profile.sentenceCadence}`);
  if (Array.isArray(profile.preferredTerms) && profile.preferredTerms.length > 0) {
    parts.push(`Preferred Phrasing & Terminology: ${profile.preferredTerms.join('; ')}`);
  }
  if (Array.isArray(profile.avoidedPhrases) && profile.avoidedPhrases.length > 0) {
    parts.push(`Phrases to Avoid: ${profile.avoidedPhrases.join('; ')}`);
  }
  if (Array.isArray(profile.notationHabits) && profile.notationHabits.length > 0) {
    parts.push(`Notation & Convention Habits: ${profile.notationHabits.join('; ')}`);
  }
  parts.push(
    'Preserve this author/group voice and terminology habits when auditing and revising so the prose reads naturally like the author’s own published papers.'
  );
  parts.push('=== END AUTHOR STYLE PROFILE ===');
  return parts.join('\n');
}

async function generateStructuredJson(params: {
  providerConfig?: ProviderConfigPayload;
  systemInstruction: string;
  userPrompt: string;
  responseSchema: Record<string, unknown>;
  jsonContractHint: string;
  expectedRoot: 'array' | 'object';
}): Promise<string> {
  const { provider, modelOverride } = validateProviderConfig(params.providerConfig);

  if (provider === 'deepseek-api' || provider === 'openai-compatible') {
    return runOpenAiCompatibleJson({
      provider,
      modelOverride,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
      jsonContractHint: params.jsonContractHint,
      expectedRoot: params.expectedRoot,
    });
  }

  if (provider !== 'gemini-api') {
    return runLocalCliJson({
      provider,
      modelOverride,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
      jsonContractHint: params.jsonContractHint,
      expectedRoot: params.expectedRoot,
    });
  }

  const geminiModel = modelOverride || DEFAULT_GEMINI_MODEL;
  const usesThinkingLevel = /^gemini-[34]/i.test(geminiModel);
  const ai = createGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: geminiModel,
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemInstruction,
        ...(usesThinkingLevel ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } } : {}),
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      },
    })
  );

  return (response.text ?? (params.expectedRoot === 'array' ? '[]' : '{}')).trim();
}

const app = express();
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: DEFAULT_GEMINI_MODEL });
});

app.get('/api/providers', (req, res) => {
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  res.json({ providers: getProviderStatuses(forceRefresh) });
});

/**
 * Agent 0: Whole-Paper Context Extractor & Cross-Section Macro Referee
 */
app.post('/api/audit/global', async (req, res) => {
  try {
    const body = req.body as {
      sections?: SectionOutlinePayload[];
      conventionsNote?: string;
      targetJournal?: TargetJournal;
      uiLanguage?: 'zh' | 'en';
      providerConfig?: ProviderConfigPayload;
    };

    const sections = Array.isArray(body.sections)
      ? body.sections.filter((s) => typeof s.rawLatex === 'string' && s.rawLatex.trim().length > 0)
      : [];

    if (sections.length === 0) {
      res.status(400).json({ error: 'Manuscript is empty. Provide LaTeX content before analyzing.' });
      return;
    }

    const uiLanguage = body.uiLanguage === 'zh' ? 'zh' : 'en';
    const targetJournal: TargetJournal =
      body.targetJournal && body.targetJournal in JOURNAL_STYLE_GUIDES
        ? body.targetJournal
        : 'Physical Review D (PRD)';
    const conventionsNote = (body.conventionsNote ?? '').trim() || 'Not specified';

    const systemInstruction = `You are Agent 0 (Whole-Paper Structure Architect & Macro Referee) inside PhysRefine, analyzing a complete theoretical physics LaTeX paper (General Relativity, Cosmology, or AdS/CFT) targeted at ${targetJournal}.

Your mandate is to see the FOREST before local section editing begins:
1. Summarize the core physical thesis and exact scope of validity.
2. Provide a sharp 1-2 sentence summary for every section so downstream agents know what precedes and follows any chapter.
3. Extract a clean Symbol Glossary of the paper's key mathematical/physical symbols, their exact meaning, and which section first defines them.
4. Index every equation \\label{...} across the full paper and state its role in the derivation chain.
5. List the paper's Global Assumptions & Approximations (e.g., slow-roll, semiclassical G_N -> 0, probe limit, gauge choice, asymptotic falloffs).
6. Identify genuine Cross-Section Macro Issues across the full paper:
   - "Narrative Coherence": Abstract or Introduction overclaiming results that later sections only prove under restricted approximations, or Discussion contradicting earlier claims.
   - "Cross-Section Logic": Equations or hypotheses in Section A silently violated or forgotten in Section B.
   - "Symbol / Convention Drift": A symbol changing notation or normalization between sections (e.g., G_N in Sec. 2 vs bare G in Sec. 3, L_AdS = 1 vs explicit L_AdS, sign convention mismatch).
   - "Structure / Redundancy": Awkward section ordering, missing bridge transitions, or duplicated definitions.
${
  uiLanguage === 'zh'
    ? '7. OUTPUT LANGUAGE: Write `thesisSummary`, `sectionSummaries[].summary`, `symbolGlossary[].meaning`, `equationIndex[].role`, `globalAssumptions`, and `macroIssues` (`diagnosis`, `suggestedFix`) in concise, authoritative Simplified Chinese (keeping LaTeX symbols, \\label keys, and exact section titles intact).'
    : ''
}`;

    const fullPaperText = sections
      .map(
        (s) =>
          `<<<SECTION ${s.index} | kind=${s.kind} | title=${s.title}>>>\n${s.rawLatex}\n<<<END SECTION ${s.index}>>>`
      )
      .join('\n\n');

    const userPrompt = `Author's Stated Conventions Note:
${conventionsNote}

Target Journal:
${targetJournal}

Complete Manuscript Sections:
${fullPaperText}

Return a single JSON object matching the GlobalPaperContext response schema.`;

    const rawText = await generateStructuredJson({
      providerConfig: body.providerConfig,
      systemInstruction,
      userPrompt,
      expectedRoot: 'object',
      jsonContractHint:
        'JSON Object keys: { "thesisSummary": string, "sectionSummaries": [{ "sectionIndex": number, "title": string, "summary": string }], "symbolGlossary": [{ "symbol": string, "meaning": string, "firstDefinedIn": string }], "equationIndex": [{ "label": string, "sectionTitle": string, "role": string }], "globalAssumptions": string[], "macroIssues": [{ "id": string, "category": "Narrative Coherence" | "Cross-Section Logic" | "Symbol / Convention Drift" | "Structure / Redundancy", "affectedSections": string[], "diagnosis": string, "suggestedFix": string }] }',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          thesisSummary: { type: Type.STRING },
          sectionSummaries: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sectionIndex: { type: Type.INTEGER },
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: ['sectionIndex', 'title', 'summary'],
            },
          },
          symbolGlossary: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                symbol: { type: Type.STRING },
                meaning: { type: Type.STRING },
                firstDefinedIn: { type: Type.STRING },
              },
              required: ['symbol', 'meaning', 'firstDefinedIn'],
            },
          },
          equationIndex: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                sectionTitle: { type: Type.STRING },
                role: { type: Type.STRING },
              },
              required: ['label', 'sectionTitle', 'role'],
            },
          },
          globalAssumptions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          macroIssues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: [
                    'Narrative Coherence',
                    'Cross-Section Logic',
                    'Symbol / Convention Drift',
                    'Structure / Redundancy',
                  ],
                },
                affectedSections: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                diagnosis: { type: Type.STRING },
                suggestedFix: { type: Type.STRING },
              },
              required: ['id', 'category', 'affectedSections', 'diagnosis', 'suggestedFix'],
            },
          },
        },
        required: [
          'thesisSummary',
          'sectionSummaries',
          'symbolGlossary',
          'equationIndex',
          'globalAssumptions',
          'macroIssues',
        ],
      },
    });

    const parsed = safeParseModelJson<Omit<GlobalPaperContextPayload, 'analyzedAt'>>(
      rawText,
      'object'
    );

    const globalContext: GlobalPaperContextPayload = {
      thesisSummary: String(parsed.thesisSummary ?? '').trim(),
      sectionSummaries: Array.isArray(parsed.sectionSummaries) ? parsed.sectionSummaries : [],
      symbolGlossary: Array.isArray(parsed.symbolGlossary) ? parsed.symbolGlossary : [],
      equationIndex: Array.isArray(parsed.equationIndex) ? parsed.equationIndex : [],
      globalAssumptions: Array.isArray(parsed.globalAssumptions) ? parsed.globalAssumptions : [],
      macroIssues: Array.isArray(parsed.macroIssues)
        ? parsed.macroIssues.map((iss, idx) => ({
            id: iss.id || `macro-${idx + 1}`,
            category: iss.category,
            affectedSections: Array.isArray(iss.affectedSections) ? iss.affectedSections : [],
            diagnosis: String(iss.diagnosis ?? '').trim(),
            suggestedFix: String(iss.suggestedFix ?? '').trim(),
          }))
        : [],
      analyzedAt: new Date().toISOString(),
    };

    res.json({ globalContext });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/audit/global]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * Agent 1: Context-Aware Strict Theoretical Physics Referee
 */
app.post('/api/audit/referee', async (req, res) => {
  try {
    const body = req.body as {
      paragraphs?: string[];
      conventionsNote?: string;
      targetJournal?: TargetJournal;
      rules?: StyleRulePayload[];
      uiLanguage?: 'zh' | 'en';
      globalContext?: GlobalPaperContextPayload;
      styleProfile?: AuthorStyleProfilePayload;
      activeSectionTitle?: string;
      providerConfig?: ProviderConfigPayload;
    };

    const uiLanguage = body.uiLanguage === 'zh' ? 'zh' : 'en';

    const paragraphs = Array.isArray(body.paragraphs)
      ? body.paragraphs.filter((p) => typeof p === 'string' && p.trim().length > 0)
      : [];

    if (paragraphs.length === 0) {
      res.status(400).json({ error: 'Manuscript input is empty. Provide at least one paragraph of LaTeX.' });
      return;
    }

    const targetJournal: TargetJournal =
      body.targetJournal && body.targetJournal in JOURNAL_STYLE_GUIDES
        ? body.targetJournal
        : 'Physical Review D (PRD)';
    const conventionsNote = (body.conventionsNote ?? '').trim() || 'Not specified';
    const rules = Array.isArray(body.rules) ? body.rules : [];

    const systemInstruction = `You are Agent 1 (Strict Theoretical Physics Referee) inside PhysRefine, reviewing a draft LaTeX manuscript in General Relativity, Cosmology, or AdS/CFT for ${targetJournal}.

Your mandate:
1. Perform a surgical, paragraph-by-paragraph referee audit of the supplied target paragraphs.
2. When a Whole-Paper Context Ledger is provided, actively cross-check the current paragraphs against the ENTIRE paper: catch contradictions with Abstract/Discussion claims, symbols drifting from their earlier definitions, missing references to earlier equations, or unstated assumptions introduced in other sections.
3. Catch ALL instances of:
   - "Critical Logic": Logical leaps between prose and equations, unstated approximations (e.g., slow-roll, semiclassical, large-N, probe limit, neglect of backreaction), missing boundary/counterterm justifications (e.g., Gibbons-Hawking-York term, holographic renormalization), unstated coordinate or regularity conditions, dimensional mismatches, or claims unsupported by the displayed equation or contradicted by another section.
   - "Style / Fluff": Both lexical AND structural AI tells (Sepia / academic-humanizer / Wikipedia Signs of AI Writing standards): clichés ("delve into", "rich tapestry", "pivotal", "remarkable interplay", "sheds light on", "underscores", "testament to"), "not just X, but Y" negative parallelisms, dangling "-ing" participle tails ("...highlighting...", "...paving the way..."), copula avoidance ("serves as / acts as"), em-dash (---) overuse, synthetic rule-of-three lists, unnatural synonym cycling of physical terms, uniform sentence cadence, formulaic wrap-ups, stacked hedging ("might potentially suggest"), and violations of ${targetJournal} house style.
   - "Notation / Convention": Contradictions against the author's stated Conventions Note or the paper's Symbol Glossary (metric signature signs, 8\\pi G vs M_Pl, G vs G_N, L_AdS normalization, gauge choice, index positioning/contractions, undefined symbols, or inconsistent equation references).
4. Ground EVERY critique in an exact verbatim substring quote from the referenced paragraph.
5. Keep critiques concrete, physically accurate, and directly actionable by Agent 2 (the Rewriter). Avoid nitpicking valid LaTeX macros.
6. Produce between 2 and 14 high-signal critiques proportional to the section length, sorted by paragraphIndex.
${
  uiLanguage === 'zh'
    ? '7. OUTPUT LANGUAGE: Keep `quote` strictly verbatim from the manuscript, and write `diagnosis` and `suggestedFix` in concise, authoritative Simplified Chinese (using standard theoretical physics terminology and inline LaTeX notation where appropriate).'
    : ''
}

Target Journal Style Guide:
${JOURNAL_STYLE_GUIDES[targetJournal]}`;

    const globalBlock = formatGlobalContextBlock(body.globalContext, body.activeSectionTitle);
    const styleBlock = formatStyleProfileBlock(body.styleProfile);

    const userPrompt = `${globalBlock ? `${globalBlock}\n\n` : ''}${styleBlock ? `${styleBlock}\n\n` : ''}Author's Stated Conventions Note:
${conventionsNote}

Enabled Audit Rules:
${formatRulesForPrompt(rules)}

Target Paragraphs to Audit (0-indexed):
${buildNumberedParagraphPrompt(paragraphs)}

Return a JSON array of RefereeCritique objects matching the response schema.`;

    const rawText = await generateStructuredJson({
      providerConfig: body.providerConfig,
      systemInstruction,
      userPrompt,
      expectedRoot: 'array',
      jsonContractHint:
        'JSON Array of objects: [{ "id": string, "paragraphIndex": integer (0-based), "severity": "Critical Logic" | "Style / Fluff" | "Notation / Convention", "quote": string, "diagnosis": string, "suggestedFix": string }]',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            paragraphIndex: { type: Type.INTEGER },
            severity: {
              type: Type.STRING,
              enum: ['Critical Logic', 'Style / Fluff', 'Notation / Convention'],
            },
            quote: { type: Type.STRING },
            diagnosis: { type: Type.STRING },
            suggestedFix: { type: Type.STRING },
          },
          required: ['id', 'paragraphIndex', 'severity', 'quote', 'diagnosis', 'suggestedFix'],
        },
      },
    });

    const parsed = safeParseModelJson<RefereeCritiquePayload[]>(rawText, 'array');

    const critiques: RefereeCritiquePayload[] = (Array.isArray(parsed) ? parsed : [])
      .map((item, idx) => ({
        id: item.id && typeof item.id === 'string' ? item.id : `ref-${idx + 1}`,
        paragraphIndex: Math.max(
          0,
          Math.min(paragraphs.length - 1, Number.isFinite(item.paragraphIndex) ? item.paragraphIndex : 0)
        ),
        severity:
          item.severity === 'Critical Logic' ||
          item.severity === 'Style / Fluff' ||
          item.severity === 'Notation / Convention'
            ? item.severity
            : 'Style / Fluff',
        quote: String(item.quote ?? '').trim(),
        diagnosis: String(item.diagnosis ?? '').trim(),
        suggestedFix: String(item.suggestedFix ?? '').trim(),
      }))
      .sort((a, b) => a.paragraphIndex - b.paragraphIndex);

    res.json({ critiques });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/audit/referee]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * Agent 2: Context-Aware Precision Physics Manuscript Rewriter
 */
app.post('/api/audit/rewrite', async (req, res) => {
  try {
    const body = req.body as {
      paragraphs?: string[];
      critiques?: RefereeCritiquePayload[];
      conventionsNote?: string;
      targetJournal?: TargetJournal;
      rules?: StyleRulePayload[];
      lockedTokens?: string[];
      uiLanguage?: 'zh' | 'en';
      globalContext?: GlobalPaperContextPayload;
      styleProfile?: AuthorStyleProfilePayload;
      activeSectionTitle?: string;
      providerConfig?: ProviderConfigPayload;
    };

    const uiLanguage = body.uiLanguage === 'zh' ? 'zh' : 'en';

    const paragraphs = Array.isArray(body.paragraphs)
      ? body.paragraphs.filter((p) => typeof p === 'string' && p.trim().length > 0)
      : [];

    if (paragraphs.length === 0) {
      res.status(400).json({ error: 'No manuscript paragraphs supplied for rewriting.' });
      return;
    }

    const critiques = Array.isArray(body.critiques) ? body.critiques : [];
    const targetJournal: TargetJournal =
      body.targetJournal && body.targetJournal in JOURNAL_STYLE_GUIDES
        ? body.targetJournal
        : 'Physical Review D (PRD)';
    const conventionsNote = (body.conventionsNote ?? '').trim() || 'Not specified';
    const rules = Array.isArray(body.rules) ? body.rules : [];
    const enabledRuleIds = new Set(rules.filter((r) => r.enabled).map((r) => r.id));
    const lockedTokens = Array.isArray(body.lockedTokens) ? body.lockedTokens : [];

    const systemInstruction = `You are Agent 2 (Precision Theoretical Physics Manuscript Rewriter) inside PhysRefine, revising a LaTeX section for ${targetJournal}.

Non-negotiable engineering & physics constraints:
1. Return EXACTLY one RevisionBlock for every paragraph index 0..${paragraphs.length - 1}, in ascending order.
2. Address every active Referee Critique targeted at each paragraph while maintaining strict consistency with the Whole-Paper Context Ledger (if provided), the enabled Style Rules, and the author's Conventions Note.
3. LATEX MACRO & REFERENCE PRESERVATION (CRITICAL):
   - Preserve ALL existing LaTeX macros, custom commands, \\label{...}, \\eqref{...}, \\ref{...}, \\cite{...}, \\section{...}, \\begin{abstract}/\\end{abstract}, and equation environments (\\begin{equation}, \\begin{align}, etc.) verbatim unless an explicit "Notation / Convention" critique requires fixing a sign, prefactor, or symbol typo (like G -> G_N).
   - Never replace LaTeX math with Unicode math symbols.
   - Never invent new fake citations or change citation keys.
4. PROSE QUALITY, STRUCTURAL DE-AI & GLOBAL COHERENCE:
   - Write crisp, understated, publication-grade theoretical physics prose matching ${targetJournal} standards.
   - Refactor structure, not just vocabulary: eliminate AI clichés ("delve", "tapestry", "pivotal", "shed light", "interplay", "underscores", "crucial role", "notably", "testament to"), "not just X, but Y" negative parallelisms, dangling "-ing" participle tails, copula avoidance ("serves as / acts as"), em-dash (---) overuse, unnatural synonym cycling, formulaic summary wrap-ups, and monotonous sentence cadence.
   - Lock every claim strictly to its mathematical derivation scope and ensure alignment with the paper's assumptions, symbol glossary, and narrative arc.
5. In \`appliedRuleIds\`, list ONLY rule IDs from the enabled rules list that actually motivated edits in that paragraph.
6. If a paragraph is already clean and has no critiques, keep \`revisedLatex\` identical to \`originalLatex\` and explain briefly in \`rationale\`.
${
  uiLanguage === 'zh'
    ? '7. OUTPUT LANGUAGE: Keep `revisedLatex` in the manuscript\'s publication language (publication-grade English LaTeX matching ' +
      targetJournal +
      ' if the draft is in English), and write `rationale` in concise Simplified Chinese explaining the physics and editorial edits made.'
    : ''
}

Target Journal Style Guide:
${JOURNAL_STYLE_GUIDES[targetJournal]}`;

    const critiquesSummary =
      critiques.length > 0
        ? critiques
            .map(
              (c) =>
                `- [Paragraph ${c.paragraphIndex} | ${c.severity} | ${c.id}]\n  Quote: "${c.quote}"\n  Diagnosis: ${c.diagnosis}\n  Required Fix: ${c.suggestedFix}`
            )
            .join('\n')
        : 'No specific critiques were selected; perform a conservative copy-edit strictly adhering to the enabled rules and conventions.';

    const globalBlock = formatGlobalContextBlock(body.globalContext, body.activeSectionTitle);
    const styleBlock = formatStyleProfileBlock(body.styleProfile);

    const userPrompt = `${globalBlock ? `${globalBlock}\n\n` : ''}${styleBlock ? `${styleBlock}\n\n` : ''}Author's Stated Conventions Note:
${conventionsNote}

Locked LaTeX Labels, Citations & Macros detected in Active Scope (must be preserved):
${lockedTokens.length > 0 ? lockedTokens.join(', ') : 'None detected'}

Enabled Style Rules (use these exact IDs in appliedRuleIds):
${formatRulesForPrompt(rules)}

Active Referee Critiques to Resolve:
${critiquesSummary}

Original Target Paragraphs (0-indexed):
${buildNumberedParagraphPrompt(paragraphs)}

Return a JSON array of exactly ${paragraphs.length} RevisionBlock objects matching the response schema.`;

    const rawText = await generateStructuredJson({
      providerConfig: body.providerConfig,
      systemInstruction,
      userPrompt,
      expectedRoot: 'array',
      jsonContractHint: `JSON Array of exactly ${paragraphs.length} objects: [{ "paragraphIndex": integer (0..${paragraphs.length - 1}), "revisedLatex": string, "rationale": string, "appliedRuleIds": string[] }]`,
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            paragraphIndex: { type: Type.INTEGER },
            revisedLatex: { type: Type.STRING },
            rationale: { type: Type.STRING },
            appliedRuleIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['paragraphIndex', 'revisedLatex', 'rationale', 'appliedRuleIds'],
        },
      },
    });

    const parsed = safeParseModelJson<
      Array<{
        paragraphIndex: number;
        revisedLatex: string;
        rationale: string;
        appliedRuleIds?: string[];
      }>
    >(rawText, 'array');

    const byIndex = new Map<
      number,
      { revisedLatex: string; rationale: string; appliedRuleIds: string[] }
    >();
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (Number.isInteger(item.paragraphIndex)) {
          byIndex.set(item.paragraphIndex, {
            revisedLatex: String(item.revisedLatex ?? ''),
            rationale: String(item.rationale ?? ''),
            appliedRuleIds: Array.isArray(item.appliedRuleIds)
              ? item.appliedRuleIds.filter((id) => enabledRuleIds.has(id))
              : [],
          });
        }
      }
    }

    const revisions: RevisionBlockPayload[] = paragraphs.map((originalLatex, idx) => {
      const match = byIndex.get(idx);
      return {
        paragraphIndex: idx,
        originalLatex,
        revisedLatex: match && match.revisedLatex.trim().length > 0 ? match.revisedLatex : originalLatex,
        rationale:
          match && match.rationale.trim().length > 0
            ? match.rationale
            : 'No changes required; original LaTeX preserved verbatim.',
        appliedRuleIds: match ? match.appliedRuleIds : [],
      };
    });

    res.json({ revisions });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/audit/rewrite]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * Notion-Style Inline Paragraph / Selected-Snippet Micro-Edit
 */
app.post('/api/audit/micro-edit', async (req, res) => {
  try {
    const body = req.body as {
      paragraphLatex?: string;
      selectedSnippet?: string;
      selection?: { start: number; end: number };
      instruction?: string;
      conventionsNote?: string;
      targetJournal?: TargetJournal;
      lockedTokens?: string[];
      uiLanguage?: 'zh' | 'en';
      globalContext?: GlobalPaperContextPayload;
      styleProfile?: AuthorStyleProfilePayload;
      activeSectionTitle?: string;
      providerConfig?: ProviderConfigPayload;
    };

    const sourceLatex = typeof body.paragraphLatex === 'string' ? body.paragraphLatex : '';
    const paragraphLatex = sourceLatex.trim();
    const selection = body.selection;
    let selectedLatex: string | undefined;
    if (selection !== undefined) {
      if (
        !selection ||
        !Number.isInteger(selection.start) ||
        !Number.isInteger(selection.end) ||
        selection.start < 0 ||
        selection.start >= selection.end ||
        selection.end > sourceLatex.length ||
        !sourceLatex.slice(selection.start, selection.end).trim()
      ) {
        res.status(400).json({ error: 'The selected LaTeX range is invalid.' });
        return;
      }
      selectedLatex = sourceLatex.slice(selection.start, selection.end);
    }
    const outputField = selectedLatex === undefined ? 'revisedLatex' : 'replacementLatex';
    const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : '';
    const selectedSnippet =
      typeof body.selectedSnippet === 'string' ? body.selectedSnippet.trim() : '';

    if (!paragraphLatex) {
      res.status(400).json({ error: 'Paragraph LaTeX is required for inline micro-edit.' });
      return;
    }
    if (!instruction) {
      res.status(400).json({ error: 'Please provide an editing instruction.' });
      return;
    }

    const uiLanguage = body.uiLanguage === 'zh' ? 'zh' : 'en';
    const targetJournal: TargetJournal =
      body.targetJournal && body.targetJournal in JOURNAL_STYLE_GUIDES
        ? body.targetJournal
        : 'Physical Review D (PRD)';
    const conventionsNote = (body.conventionsNote ?? '').trim() || 'Not specified';
    const lockedTokens = Array.isArray(body.lockedTokens) ? body.lockedTokens : [];

    const systemInstruction = `You are a Precision Theoretical Physics LaTeX Editor inside PhysRefine executing a user's targeted inline instruction for ${targetJournal}.

Rules:
1. Execute the user's instruction faithfully and concisely without introducing AI fluff ("delve", "tapestry", "pivotal", "not just X, but Y", dangling "-ing" summary tails, or promotional adjectives).
2. ${
      selectedLatex !== undefined
        ? 'Rewrite only the selected LaTeX. The preceding and following text are read-only context. Return only the replacement for the selection, with no added surrounding context. Preserve math and LaTeX commands inside the selection verbatim. Match the boundary spacing and punctuation so the replacement fits in place.'
        : 'Revise a single paragraph. If a Selected Snippet is supplied, focus on that snippet and its immediate connection to the paragraph.'
    }
3. Preserve ALL existing LaTeX macros, \\label{...}, \\eqref{...}, \\ref{...}, \\cite{...}, custom commands, and equation environments verbatim unless the user explicitly asks to alter an equation or symbol.
4. Keep \`${outputField}\` in publication-grade academic English LaTeX matching ${targetJournal} conventions (or the paragraph's original language).
${
  uiLanguage === 'zh'
    ? '5. Write `rationale` in 1-2 concise sentences of Simplified Chinese explaining what changed.'
    : '5. Write `rationale` in 1-2 concise sentences explaining what changed.'
}

Target Journal Style Guide:
${JOURNAL_STYLE_GUIDES[targetJournal]}`;

    const globalBlock = formatGlobalContextBlock(body.globalContext, body.activeSectionTitle);
    const styleBlock = formatStyleProfileBlock(body.styleProfile);

    const editingTarget = selectedLatex !== undefined && selection
      ? JSON.stringify({
          precedingLatex: sourceLatex.slice(0, selection.start),
          selectedLatex,
          followingLatex: sourceLatex.slice(selection.end),
        })
      : `${selectedSnippet ? `User-Highlighted Snippet within the Paragraph:\n"${selectedSnippet}"\n\n` : ''}Original Paragraph LaTeX:
<<<PARAGRAPH>>>
${paragraphLatex}
<<<END PARAGRAPH>>>`;

    const userPrompt = `${globalBlock ? `${globalBlock}\n\n` : ''}${styleBlock ? `${styleBlock}\n\n` : ''}Author's Stated Conventions Note:
${conventionsNote}

Locked LaTeX Tokens in the editable text (preserve verbatim):
${lockedTokens.length > 0 ? lockedTokens.join(', ') : 'None detected'}

User's Custom Editing Instruction:
${instruction}

${editingTarget}

Return a single JSON object: { "${outputField}": string, "rationale": string }.`;

    const rawText = await generateStructuredJson({
      providerConfig: body.providerConfig,
      systemInstruction,
      userPrompt,
      expectedRoot: 'object',
      jsonContractHint: `JSON Object: { "${outputField}": string, "rationale": string }`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          [outputField]: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: [outputField, 'rationale'],
      },
    });

    const parsed = safeParseModelJson<{ revisedLatex?: string; replacementLatex?: string; rationale?: string }>(
      rawText,
      'object'
    );
    const rationale =
      typeof parsed.rationale === 'string' && parsed.rationale.trim().length > 0
        ? parsed.rationale.trim()
        : uiLanguage === 'zh'
        ? '已按指令微调。'
        : 'Revised according to the instruction.';

    if (selectedLatex !== undefined) {
      if (typeof parsed.replacementLatex !== 'string') {
        res.status(502).json({ error: 'The model did not return a replacement for the selection.' });
        return;
      }
      res.json({ replacementLatex: parsed.replacementLatex.trim(), rationale });
      return;
    }

    const revisedLatex =
      typeof parsed.revisedLatex === 'string' ? parsed.revisedLatex.trim() : '';
    res.json({ revisedLatex: revisedLatex || paragraphLatex, rationale });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/audit/micro-edit]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * Real Referee Report Parser & Point-by-Point Rebuttal Architect
 */
app.post('/api/rebuttal/parse', async (req, res) => {
  try {
    const body = req.body as {
      refereeReportText?: string;
      sections?: SectionOutlinePayload[];
      conventionsNote?: string;
      targetJournal?: TargetJournal;
      uiLanguage?: 'zh' | 'en';
      globalContext?: GlobalPaperContextPayload;
      providerConfig?: ProviderConfigPayload;
    };

    const refereeReportText =
      typeof body.refereeReportText === 'string' ? body.refereeReportText.trim() : '';
    if (!refereeReportText) {
      res.status(400).json({ error: 'Please paste a referee report before parsing.' });
      return;
    }

    const sections = Array.isArray(body.sections)
      ? body.sections.filter((s) => typeof s.rawLatex === 'string' && s.rawLatex.trim().length > 0)
      : [];
    const uiLanguage = body.uiLanguage === 'zh' ? 'zh' : 'en';
    const targetJournal: TargetJournal =
      body.targetJournal && body.targetJournal in JOURNAL_STYLE_GUIDES
        ? body.targetJournal
        : 'Physical Review D (PRD)';
    const conventionsNote = (body.conventionsNote ?? '').trim() || 'Not specified';

    const sectionListForPrompt =
      sections.length > 0
        ? sections
            .map(
              (s) =>
                `- [Section ${s.index}] title="${s.title}" (kind=${s.kind})\n  Snippet: ${s.rawLatex
                  .slice(0, 900)
                  .replace(/\s+/g, ' ')}`
            )
            .join('\n')
        : 'No manuscript sections loaded.';

    const systemInstruction = `You are a Senior Theoretical Physics Rebuttal Strategist inside PhysRefine helping authors respond to real peer-review reports from ${targetJournal}.

Your mandate:
1. Parse the pasted referee report into atomic, numbered point-by-point items (preserving Referee 1 / Referee 2 labels if multiple referees appear).
2. Classify each point as "Major" (substantive physics/derivation/assumption objection), "Minor" (clarification, reference, notation, or exposition request), or "Typo" (small wording/symbol typo).
3. Match each point to the EXACT title of the most relevant manuscript section from the supplied Section Outline (or "General" if it spans the entire paper).
4. Write a concise, actionable \`actionPlan\` explaining what physics/LaTeX change is needed in the manuscript${
      uiLanguage === 'zh' ? ' (in Simplified Chinese)' : ''
    }.
5. Draft a publication-grade English \`draftResponse\` for the Point-by-Point Response Letter:
   - Tone: calm, respectful, direct, technically concrete, and NEVER sycophantic (avoid "We sincerely apologize deeply" or "This is an extraordinarily insightful point").
   - Reference concrete equations, assumptions, or sections from the manuscript where applicable.
   - Explicitly note what clarification or revision is being added to the manuscript.
6. Write \`suggestedLatexDirective\`: a surgical instruction that Agent 2 (the LaTeX Rewriter) can execute directly on the matched section to resolve the referee's concern while preserving all existing LaTeX macros/labels.

Target Journal Style Guide:
${JOURNAL_STYLE_GUIDES[targetJournal]}`;

    const globalBlock = formatGlobalContextBlock(body.globalContext, 'Full Manuscript');

    const userPrompt = `${globalBlock ? `${globalBlock}\n\n` : ''}Author's Stated Conventions Note:
${conventionsNote}

Manuscript Section Outline & Excerpts:
${sectionListForPrompt}

Raw Referee Report to Decompose:
<<<REFEREE REPORT>>>
${refereeReportText}
<<<END REFEREE REPORT>>>

Return a JSON array of RebuttalItem objects matching the response schema.`;

    const rawText = await generateStructuredJson({
      providerConfig: body.providerConfig,
      systemInstruction,
      userPrompt,
      expectedRoot: 'array',
      jsonContractHint:
        'JSON Array of objects: [{ "id": string, "refereeLabel": string, "priority": "Major" | "Minor" | "Typo", "originalComment": string, "targetSectionTitle": string, "actionPlan": string, "draftResponse": string, "suggestedLatexDirective": string }]',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            refereeLabel: { type: Type.STRING },
            priority: {
              type: Type.STRING,
              enum: ['Major', 'Minor', 'Typo'],
            },
            originalComment: { type: Type.STRING },
            targetSectionTitle: { type: Type.STRING },
            actionPlan: { type: Type.STRING },
            draftResponse: { type: Type.STRING },
            suggestedLatexDirective: { type: Type.STRING },
          },
          required: [
            'id',
            'refereeLabel',
            'priority',
            'originalComment',
            'targetSectionTitle',
            'actionPlan',
            'draftResponse',
            'suggestedLatexDirective',
          ],
        },
      },
    });

    const parsed = safeParseModelJson<Array<Record<string, unknown>>>(rawText, 'array');
    const items = (Array.isArray(parsed) ? parsed : []).map((raw, idx) => ({
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `R1-${idx + 1}`,
      refereeLabel:
        typeof raw.refereeLabel === 'string' && raw.refereeLabel.trim()
          ? raw.refereeLabel.trim()
          : 'Referee 1',
      priority:
        raw.priority === 'Major' || raw.priority === 'Minor' || raw.priority === 'Typo'
          ? raw.priority
          : 'Minor',
      originalComment: String(raw.originalComment ?? '').trim(),
      targetSectionTitle: String(raw.targetSectionTitle ?? 'General').trim() || 'General',
      actionPlan: String(raw.actionPlan ?? '').trim(),
      draftResponse: String(raw.draftResponse ?? '').trim(),
      suggestedLatexDirective: String(raw.suggestedLatexDirective ?? '').trim(),
      status: 'open' as const,
    }));

    res.json({ items });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/rebuttal/parse]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * INSPIRE-HEP Literature & BibTeX Live Search Proxy
 */
app.get('/api/inspire/search', async (req, res) => {
  try {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery) {
      res.status(400).json({ error: 'Search query "q" is required.' });
      return;
    }
    if (rawQuery.length > 200) {
      res.status(400).json({ error: 'Search query is too long (max 200 characters).' });
      return;
    }

    const jsonParams = new URLSearchParams({
      q: rawQuery,
      size: '6',
      sort: 'mostcited',
      fields:
        'titles,authors.full_name,arxiv_eprints,publication_info,citation_count,texkeys,earliest_date',
    });
    const bibParams = new URLSearchParams({
      q: rawQuery,
      size: '6',
      sort: 'mostcited',
      format: 'bibtex',
    });

    const jsonUrl = `https://inspirehep.net/api/literature?${jsonParams.toString()}`;
    const bibUrl = `https://inspirehep.net/api/literature?${bibParams.toString()}`;

    const [jsonResp, bibResp] = await Promise.all([
      fetch(jsonUrl, {
        headers: { Accept: 'application/json', 'User-Agent': 'PhysRefine/1.0' },
        signal: AbortSignal.timeout(12_000),
      }),
      fetch(bibUrl, {
        headers: { Accept: 'application/x-bibtex', 'User-Agent': 'PhysRefine/1.0' },
        signal: AbortSignal.timeout(12_000),
      }),
    ]);

    if (!jsonResp.ok) {
      throw Object.assign(
        new Error(`INSPIRE-HEP API returned HTTP ${jsonResp.status}. Please refine your query.`),
        { status: 502 }
      );
    }

    const jsonData = (await jsonResp.json()) as {
      hits?: {
        hits?: Array<{
          id?: string;
          metadata?: {
            titles?: Array<{ title?: string }>;
            authors?: Array<{ full_name?: string }>;
            arxiv_eprints?: Array<{ value?: string }>;
            publication_info?: Array<{
              journal_title?: string;
              journal_volume?: string;
              year?: number;
              page_start?: string;
              artid?: string;
            }>;
            citation_count?: number;
            texkeys?: string[];
            earliest_date?: string;
          };
        }>;
      };
    };

    const rawBibtex = bibResp.ok ? await bibResp.text() : '';
    const bibByKey = new Map<string, string>();
    const bibHeaderRegex = /@[a-zA-Z]+\s*\{\s*([^,\s]+)\s*,/g;
    const bibStarts: Array<{ key: string; index: number }> = [];
    let bm: RegExpExecArray | null;
    while ((bm = bibHeaderRegex.exec(rawBibtex)) !== null) {
      bibStarts.push({ key: bm[1].trim(), index: bm.index });
    }
    for (let i = 0; i < bibStarts.length; i++) {
      const startIdx = bibStarts[i].index;
      const endIdx = i + 1 < bibStarts.length ? bibStarts[i + 1].index : rawBibtex.length;
      bibByKey.set(bibStarts[i].key, rawBibtex.slice(startIdx, endIdx).trim());
    }

    const hits = jsonData.hits?.hits ?? [];
    const results = hits.map((hit, idx) => {
      const m = hit.metadata ?? {};
      const title = m.titles?.[0]?.title?.trim() || 'Untitled record';
      const authors = (m.authors ?? [])
        .slice(0, 6)
        .map((a) => a.full_name || '')
        .filter(Boolean);
      const arxivId = m.arxiv_eprints?.[0]?.value ?? null;
      const pub = m.publication_info?.[0];
      const journal = pub?.journal_title
        ? [pub.journal_title, pub.journal_volume, pub.artid || pub.page_start]
            .filter(Boolean)
            .join(' ')
        : null;
      const year =
        (pub?.year ? String(pub.year) : '') ||
        (m.earliest_date ? m.earliest_date.slice(0, 4) : '') ||
        'n.d.';
      const citationKey = m.texkeys?.[0] || `inspire_${hit.id || idx + 1}`;

      let bibtex = bibByKey.get(citationKey) ?? '';
      if (!bibtex && m.texkeys) {
        for (const tk of m.texkeys) {
          const found = bibByKey.get(tk);
          if (found) {
            bibtex = found;
            break;
          }
        }
      }
      if (!bibtex) {
        const authorLine = authors.join(' and ') || 'Unknown Author';
        bibtex = `@article{${citationKey},\n  author = "${authorLine}",\n  title = "{${title}}",\n  year = "${year}"${
          arxivId ? `,\n  eprint = "${arxivId}",\n  archivePrefix = "arXiv"` : ''
        }${journal ? `,\n  journal = "${journal}"` : ''}\n}`;
      }

      return {
        inspireId: String(hit.id ?? idx + 1),
        citationKey,
        title,
        authors,
        year,
        arxivId,
        journal,
        citationCount: Number(m.citation_count ?? 0),
        bibtex,
      };
    });

    res.json({ results });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/inspire/search]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * Read-Only Equation Dimensional Analysis, Tensor Index & Metric Sign Auditor
 */
app.post('/api/audit/physics-check', async (req, res) => {
  try {
    const body = req.body as {
      paragraphs?: string[];
      conventionsNote?: string;
      targetJournal?: TargetJournal;
      uiLanguage?: 'zh' | 'en';
      globalContext?: GlobalPaperContextPayload;
      providerConfig?: ProviderConfigPayload;
    };

    const paragraphs = Array.isArray(body.paragraphs)
      ? body.paragraphs.filter((p) => typeof p === 'string' && p.trim().length > 0)
      : [];

    if (paragraphs.length === 0) {
      res.status(400).json({ error: 'Manuscript is empty. Provide LaTeX equations before auditing.' });
      return;
    }

    const uiLanguage = body.uiLanguage === 'zh' ? 'zh' : 'en';
    const conventionsNote = (body.conventionsNote ?? '').trim() || 'Not specified';

    const systemInstruction = `You are a Read-Only Mathematical Physics Equation Verifier inside PhysRefine specializing in General Relativity, Cosmology, Quantum Field Theory, and AdS/CFT.

Perform a strict READ-ONLY mathematical consistency check across the displayed and inline equations in the manuscript. Focus ONLY on concrete mathematical/physical defects across these four categories:
1. "Dimensional Analysis": Mismatched mass/length dimensions between LHS and RHS or between summed terms (taking natural units \\hbar=c=1 and stated G_N / M_Pl / L_AdS conventions into account).
2. "Tensor Index & Contraction": Einstein summation violations — unmatched free indices on LHS vs RHS, dummy indices appearing 3+ times, both indices up/down without metric contraction, covariant vs contravariant mismatch, or misplaced index symmetry.
3. "Metric Signature & Signs": Kinetic term signs, Einstein field equation signs, d'Alembertian / Laplacian signs, Christoffel / curvature signs, or perturbation equation signs that conflict with the author's stated Conventions Note (e.g., (-,+,+,+) vs (+,-,-,-)) or contradict another equation in the same manuscript.
4. "Units & Normalization": Missing, dropped, or inconsistent factors of 8\\pi G_N, 16\\pi G_N, M_{\\text{Pl}}^2, L_{\\text{AdS}}, c, or factors of 2 / \\pi between action, equations of motion, and entropy/thermodynamic formulas.

Rules:
- Do NOT report prose style, AI phrasing, or formatting nitpicks.
- Be mathematically accurate and conservative: only flag genuine inconsistencies or genuinely ambiguous omissions (mark genuine slips as "Error", likely inconsistencies/missing prefactor statements as "Warning", subtle convention verifications as "Info").
- Ground each finding with the exact \`equationLabel\` (e.g., \`eq:action\` or \`Inline / Unlabeled\`), verbatim \`equationSnippet\` (short LaTeX formula), and 0-based \`paragraphIndex\`.
${
  uiLanguage === 'zh'
    ? '- Write `diagnosis` and `suggestedFix` in concise, rigorous Simplified Chinese (preserving exact LaTeX symbols and equations).'
    : ''
}`;

    const globalBlock = formatGlobalContextBlock(body.globalContext, 'Full Manuscript Math Check');

    const userPrompt = `${globalBlock ? `${globalBlock}\n\n` : ''}Author's Stated Conventions Note:
${conventionsNote}

Manuscript Paragraphs (0-indexed):
${buildNumberedParagraphPrompt(paragraphs)}

Return a JSON array of PhysicsEquationIssue objects matching the response schema (return [] if all equations are fully consistent).`;

    const rawText = await generateStructuredJson({
      providerConfig: body.providerConfig,
      systemInstruction,
      userPrompt,
      expectedRoot: 'array',
      jsonContractHint:
        'JSON Array: [{ "id": string, "equationLabel": string, "equationSnippet": string, "category": "Dimensional Analysis" | "Tensor Index & Contraction" | "Metric Signature & Signs" | "Units & Normalization", "severity": "Error" | "Warning" | "Info", "diagnosis": string, "suggestedFix": string, "paragraphIndex": integer }]',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            equationLabel: { type: Type.STRING },
            equationSnippet: { type: Type.STRING },
            category: {
              type: Type.STRING,
              enum: [
                'Dimensional Analysis',
                'Tensor Index & Contraction',
                'Metric Signature & Signs',
                'Units & Normalization',
              ],
            },
            severity: {
              type: Type.STRING,
              enum: ['Error', 'Warning', 'Info'],
            },
            diagnosis: { type: Type.STRING },
            suggestedFix: { type: Type.STRING },
            paragraphIndex: { type: Type.INTEGER },
          },
          required: [
            'id',
            'equationLabel',
            'equationSnippet',
            'category',
            'severity',
            'diagnosis',
            'suggestedFix',
            'paragraphIndex',
          ],
        },
      },
    });

    const parsed = safeParseModelJson<Array<Record<string, unknown>>>(rawText, 'array');
    const validCategories = new Set([
      'Dimensional Analysis',
      'Tensor Index & Contraction',
      'Metric Signature & Signs',
      'Units & Normalization',
    ]);
    const validSeverities = new Set(['Error', 'Warning', 'Info']);

    const issues = (Array.isArray(parsed) ? parsed : []).map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `math-${idx + 1}`,
      equationLabel: String(item.equationLabel ?? 'Unlabeled').trim() || 'Unlabeled',
      equationSnippet: String(item.equationSnippet ?? '').trim(),
      category: validCategories.has(String(item.category))
        ? String(item.category)
        : 'Units & Normalization',
      severity: validSeverities.has(String(item.severity)) ? String(item.severity) : 'Warning',
      diagnosis: String(item.diagnosis ?? '').trim(),
      suggestedFix: String(item.suggestedFix ?? '').trim(),
      paragraphIndex: Math.max(
        0,
        Math.min(
          paragraphs.length - 1,
          Number.isFinite(Number(item.paragraphIndex)) ? Number(item.paragraphIndex) : 0
        )
      ),
    }));

    res.json({ issues });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/audit/physics-check]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

/**
 * Personal / Research Group Academic Style Profile Extractor
 */
app.post('/api/style-profile/extract', async (req, res) => {
  try {
    const body = req.body as {
      profileName?: string;
      sampleLatex?: string;
      uiLanguage?: 'zh' | 'en';
      providerConfig?: ProviderConfigPayload;
    };

    const sampleLatex = typeof body.sampleLatex === 'string' ? body.sampleLatex.trim() : '';
    if (sampleLatex.length < 150) {
      res.status(400).json({
        error: 'Please paste or upload at least 150 characters from 1–2 published .tex papers.',
      });
      return;
    }

    const uiLanguage = body.uiLanguage === 'zh' ? 'zh' : 'en';
    const profileName =
      typeof body.profileName === 'string' && body.profileName.trim()
        ? body.profileName.trim()
        : uiLanguage === 'zh'
        ? '个人 / 课题组学术风格'
        : 'Personal / Group Voice';

    const clippedSample = sampleLatex.slice(0, 28_000);

    const systemInstruction = `You are an Academic Stylometry Analyst inside PhysRefine. Given 1–2 representative published theoretical physics LaTeX excerpts written by an author or their research group, distill a concise, actionable Style Profile so future rewrites sound like THIS author rather than generic LLM prose.

Extract:
1. \`voiceSummary\`: 2–3 sentences characterizing their academic tone, directness, level of mathematical formality, and how they introduce derivations.
2. \`sentenceCadence\`: 1–2 sentences describing sentence length variation, clause structure, and how they bridge prose into equations.
3. \`preferredTerms\`: 4–8 concrete recurring phrases, transition idioms, or physics terminology preferences observed in the sample (verbatim English examples).
4. \`avoidedPhrases\`: 4–6 stylistic patterns or fluff expressions absent from this author's voice that should be suppressed.
5. \`notationHabits\`: 3–6 observed LaTeX/notation habits (e.g., equation referencing style "Eq. (X)" vs "eq. (X)", index conventions, macro habits, punctuation after displayed equations).
${
  uiLanguage === 'zh'
    ? 'Write `voiceSummary`, `sentenceCadence`, and `notationHabits` explanations in concise Simplified Chinese while preserving verbatim English phrases and LaTeX notation inside quotes.'
    : ''
}`;

    const userPrompt = `Reference Published Paper Excerpt(s):
<<<REFERENCE MANUSCRIPT>>>
${clippedSample}
<<<END REFERENCE MANUSCRIPT>>>

Return a single JSON object matching the AuthorStyleProfile response schema.`;

    const rawText = await generateStructuredJson({
      providerConfig: body.providerConfig,
      systemInstruction,
      userPrompt,
      expectedRoot: 'object',
      jsonContractHint:
        'JSON Object: { "voiceSummary": string, "sentenceCadence": string, "preferredTerms": string[], "avoidedPhrases": string[], "notationHabits": string[] }',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          voiceSummary: { type: Type.STRING },
          sentenceCadence: { type: Type.STRING },
          preferredTerms: { type: Type.ARRAY, items: { type: Type.STRING } },
          avoidedPhrases: { type: Type.ARRAY, items: { type: Type.STRING } },
          notationHabits: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'voiceSummary',
          'sentenceCadence',
          'preferredTerms',
          'avoidedPhrases',
          'notationHabits',
        ],
      },
    });

    const parsed = safeParseModelJson<Record<string, unknown>>(rawText, 'object');
    const profile = {
      id: `profile-${Date.now().toString(36)}`,
      name: profileName,
      sourceSummary: `${sampleLatex.split(/\s+/).length} words analyzed`,
      voiceSummary: String(parsed.voiceSummary ?? '').trim(),
      sentenceCadence: String(parsed.sentenceCadence ?? '').trim(),
      preferredTerms: Array.isArray(parsed.preferredTerms)
        ? parsed.preferredTerms.map((x) => String(x).trim()).filter(Boolean)
        : [],
      avoidedPhrases: Array.isArray(parsed.avoidedPhrases)
        ? parsed.avoidedPhrases.map((x) => String(x).trim()).filter(Boolean)
        : [],
      notationHabits: Array.isArray(parsed.notationHabits)
        ? parsed.notationHabits.map((x) => String(x).trim()).filter(Boolean)
        : [],
      enabled: true,
      updatedAt: new Date().toISOString(),
    };

    res.json({ profile });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    console.error('[PhysRefine /api/style-profile/extract]', formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PhysRefine server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PhysRefine server:', err);
  process.exit(1);
});
