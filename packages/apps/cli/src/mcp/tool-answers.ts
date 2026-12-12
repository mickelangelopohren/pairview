import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export function answer(text: string): CallToolResult {
  return { content: [{ type: 'text', text }] };
}

export function answerError(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true };
}
