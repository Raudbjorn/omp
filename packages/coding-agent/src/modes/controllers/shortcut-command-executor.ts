import type { InteractiveModeContext } from "../types";

const SHELL_PROMPT_COMMAND_RE =
	/^(?:\.{0,2}\/|~\/|cd(?:\s|$)|sudo(?:\s|$)|git(?:\s|$)|bun(?:\s|$)|npm(?:\s|$)|pnpm(?:\s|$)|yarn(?:\s|$)|node(?:\s|$)|python\d*(?:\s|$)|cargo(?:\s|$)|go(?:\s|$)|make(?:\s|$)|docker(?:\s|$)|kubectl(?:\s|$))/;
const SHELL_PROMPT_OPERATOR_RE = /(?:^|\s)(?:&&|\|\||\||2>&1|[<>]{1,2})(?:\s|$)/;
const OMP_STATUS_LINE_RE = /^\s*in:\s+\d+\s+out:\s+\d+(?:\s+cache\s+\S+)?\s+t:\s+\S+\s+tok\/s:\s+\S+/m;

function looksLikePastedShellPrompt(code: string): boolean {
	const firstLine = code.split("\n", 1)[0]?.trimStart() ?? "";
	return (
		SHELL_PROMPT_COMMAND_RE.test(firstLine) ||
		SHELL_PROMPT_OPERATOR_RE.test(firstLine) ||
		OMP_STATUS_LINE_RE.test(code)
	);
}

function pythonCommandPrefixLength(trimmedText: string): 0 | 1 | 2 {
	if (trimmedText.charCodeAt(0) !== 36 /* $ */) return 0;
	if (trimmedText.charCodeAt(1) === 123 /* { */) return 0;

	const prefixLength = trimmedText.charCodeAt(1) === 36 /* $ */ ? 2 : 1;
	const next = trimmedText.charCodeAt(prefixLength);
	if (Number.isNaN(next)) return prefixLength;
	return next === 32 || next === 9 || next === 10 || next === 13 ? prefixLength : 0;
}

export function parsePythonCommandInput(text: string): { code: string; isExcluded: boolean } | undefined {
	const trimmed = text.trimStart();
	const prefixLength = pythonCommandPrefixLength(trimmed);
	if (prefixLength === 0) return undefined;
	const code = trimmed.slice(prefixLength).trim();
	if (prefixLength === 1 && looksLikePastedShellPrompt(code)) return undefined;
	return {
		code,
		isExcluded: prefixLength === 2,
	};
}

/**
 * Fork-local helper that centralizes shortcut execution behavior so we can iterate on multi-block
 * shortcut experiments without expanding upstream-owned `input-controller` logic.
 */

export interface ShortcutExecutionOptions {
	historyEntry?: string;
}

export async function executeBashShortcut(
	ctx: InteractiveModeContext,
	command: string,
	excludeFromContext: boolean,
	options?: ShortcutExecutionOptions,
): Promise<boolean> {
	if (ctx.session.isBashRunning) {
		ctx.showWarning("A bash command is already running. Press Esc to cancel it first.");
		return false;
	}

	if (options?.historyEntry) {
		ctx.editor.addToHistory(options.historyEntry);
	}

	await ctx.handleBashCommand(command, excludeFromContext);
	ctx.isBashMode = false;
	ctx.updateEditorBorderColor();
	return true;
}

export async function executePythonShortcut(
	ctx: InteractiveModeContext,
	code: string,
	excludeFromContext: boolean,
	options?: ShortcutExecutionOptions,
): Promise<boolean> {
	if (ctx.session.isEvalRunning) {
		ctx.showWarning("A Python execution is already running. Press Esc to cancel it first.");
		return false;
	}

	if (options?.historyEntry) {
		ctx.editor.addToHistory(options.historyEntry);
	}

	await ctx.handlePythonCommand(code, excludeFromContext);
	ctx.isPythonMode = false;
	ctx.updateEditorBorderColor();
	return true;
}
