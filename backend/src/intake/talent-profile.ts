import { z } from 'zod';

export const talentNoticeVersion = 'talent-network-v1';

export const talentProfile = z.strictObject({
  relocation: z.enum(['yes', 'no', 'discussion']),
  experienceBand: z.enum(['fresher', 'under_1', '1_to_2', '2_to_3', '3_to_5', '5_to_10', '10_plus']),
  currentCtc: z.discriminatedUnion('preference', [
    z.strictObject({ preference: z.literal('amount'), amountLpa: z.string().regex(/^\d{1,6}(?:\.\d{1,2})?$/) }),
    z.strictObject({ preference: z.enum(['not_applicable', 'discussion']) }),
  ]).optional(),
  noticePeriod: z.enum(['immediate', '15_days', '30_days', '45_days', '60_days', '90_days', 'over_90_days', 'serving', 'negotiable']),
  keySkills: z.string().trim().min(1).max(600),
  accuracyConfirmed: z.literal(true),
});

export type TalentProfile = z.infer<typeof talentProfile>;
