export const resumeMediaTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const;

export type ResumeFormat = keyof typeof resumeMediaTypes;
export type ResumeMediaType = typeof resumeMediaTypes[ResumeFormat];

export function resumeFormatForKey(key: string): ResumeFormat {
  return key.endsWith('.docx') ? 'docx' : 'pdf';
}
