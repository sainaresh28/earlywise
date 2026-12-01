import { z } from 'zod';
import raw from './care-rules.json';

const schema = z.object({
  result_turnaround_hours: z.record(z.string(), z.number()),
  delayed_result: z.object({ due_soon_at: z.number(), supervisor_at: z.number(), patient_update_at: z.number() }),
  patient_action_stages: z.array(z.string()),
  stall_stages: z.array(z.string()),
  clock_rules: z.object({ warning_at: z.number(), breach_at: z.number(), urgent_call_at: z.number(), unreachable_review_at: z.number() }),
  appointment: z.object({ day_before_hours: z.number(), same_day_hours: z.number(), missed_after_hours: z.number() }),
  basis: z.string(),
  note: z.string()
});

export const careRules = schema.parse(raw);
export const turnaroundHours = (resultTypeKey: string): number => careRules.result_turnaround_hours[resultTypeKey] ?? careRules.result_turnaround_hours.default ?? 96;
