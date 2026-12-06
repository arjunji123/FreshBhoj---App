import type { SupportIssueType } from '@api/endpoints/orderSupport.api';

export const HELP_MAX_LENGTH = 1000;
export const HELP_MIN_LENGTH = 3;

/** Returns a message for the first thing wrong with the form, or null when it can be sent. */
export function validateHelp(hasTicket: boolean, issue: SupportIssueType | null, message: string): string | null {
  if (!hasTicket && !issue) return 'Choose what went wrong.';
  const trimmed = message.trim();
  if (trimmed.length < HELP_MIN_LENGTH) return 'Tell us a little more so we can help.';
  if (trimmed.length > HELP_MAX_LENGTH) return `Please keep it under ${HELP_MAX_LENGTH} characters.`;
  return null;
}

