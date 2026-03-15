import { z } from "zod"

export const turnGradeSchema = z.enum([
  "optimal",
  "good",
  "suboptimal",
  "mistake",
])

export const turnAssessmentSchema = z.object({
  turnNumber: z.number(),
  grade: turnGradeSchema,
  reasoning: z.string(),
  betterPlay: z.string().optional(),
  missedLethal: z.boolean(),
  manaUsed: z.number(),
  manaAvailable: z.number(),
})

export const gameAssessmentSchema = z.object({
  overallGrade: turnGradeSchema,
  summary: z.string(),
  turnAssessments: z.array(turnAssessmentSchema),
  keyTurningPoints: z.array(
    z.object({
      turnNumber: z.number(),
      description: z.string(),
      impact: z.enum(["low", "medium", "high", "critical"]),
    }),
  ),
  strengths: z.array(z.string()),
  areasForImprovement: z.array(z.string()),
})

export type TurnGrade = z.infer<typeof turnGradeSchema>
export type TurnAssessment = z.infer<typeof turnAssessmentSchema>
export type GameAssessment = z.infer<typeof gameAssessmentSchema>
