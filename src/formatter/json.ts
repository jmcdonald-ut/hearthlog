import type { Game } from "@/types"

export function formatGameJson(game: Game): object {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { entities, localPlayer, turnOptions, ...rest } = game
  return rest
}
