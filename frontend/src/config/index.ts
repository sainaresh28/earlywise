import { z } from 'zod';
import raw from './content.json';

const contentSchema = z.object({
  brand: z.object({ name: z.string(), byline: z.string(), tagline: z.string() }),
  hero: z.object({ headline: z.string(), subhead: z.string() }),
  stages: z.array(z.object({ key: z.string(), label: z.string(), owner: z.string(), clock: z.string() })),
  capabilities: z.array(z.object({ title: z.string(), eyebrow: z.string(), description: z.string(), outcomes: z.array(z.string()) })),
  principles: z.array(z.string()),
  challengeRequirements: z.array(z.string())
});

export const content = contentSchema.parse(raw);
export type Content = z.infer<typeof contentSchema>;
