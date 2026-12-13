import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().min(1).max(max).optional();

export const enquiryNotice = {
  version: 'employer-enquiry-v1',
  text: 'ProStaffino uses your business contact details and hiring requirements to review your enquiry and follow up. Share business requirements only. Leave out candidate names, résumés, and other personal information about applicants.',
} as const;

export const hiringBrief = z.strictObject({
  objective: z.string().trim().min(5).max(300),
  industry: z.string().trim().min(1).max(80),
  location: z.string().trim().min(1).max(160),
  workMode: z.enum(['remote', 'hybrid', 'on-site']).optional(),
  targetDate: z.iso.date().optional(),
  roles: z.array(z.strictObject({
    title: z.string().trim().min(1).max(120),
    headcount: z.number().int().min(1).max(10000),
    skills: optionalText(180),
    experience: optionalText(120),
  })).min(1).max(5),
  budget: z.strictObject({
    currency: z.enum(['INR', 'USD', 'GBP', 'EUR']),
    minimumMinor: z.number().int().min(0).max(100_000_000_000),
    maximumMinor: z.number().int().min(1).max(100_000_000_000),
  }).refine(value => value.maximumMinor >= value.minimumMinor).optional(),
  capabilities: optionalText(200),
  engagement: optionalText(120),
  challenges: optionalText(200),
  details: optionalText(500),
}).refine(value => value.roles.reduce((total, role) => total + role.headcount, 0) <= 10000);

export type HiringBrief = z.infer<typeof hiringBrief>;

export function summarizeBrief(brief: HiringBrief) {
  return [
    ...brief.roles.map(role => `Role: ${role.title} (${role.headcount})`),
    `Objective: ${brief.objective}`, `Industry: ${brief.industry}`, `Location: ${brief.location}`,
    brief.workMode && `Work mode: ${brief.workMode}`,
    brief.targetDate && `Target date: ${brief.targetDate}`,
    brief.details,
  ].filter(Boolean).join('\n');
}
