export interface LogLine {
  timestamp: string
  source: "GameState" | "PowerTaskList"
  method: string
  indent: number
  payload: string
}

export type ParsedEntityRef =
  | { kind: "id"; id: number }
  | { kind: "name"; name: string }
  | {
      kind: "complex"
      id: number
      name: string
      zone: string
      cardId: string
      player: number
    }

export interface BlockNode {
  blockType: string
  entity: ParsedEntityRef | null
  target: ParsedEntityRef | null
  triggerKeyword: string
  timestamp: string
  children: BlockChild[]
}

export type BlockChild =
  | { kind: "block"; block: BlockNode }
  | {
      kind: "tag_change"
      entity: ParsedEntityRef
      tag: string
      value: string
      timestamp: string
    }
  | {
      kind: "full_entity"
      id: number
      cardId: string
      tags: Record<string, string>
      timestamp: string
    }
  | {
      kind: "show_entity"
      entity: ParsedEntityRef
      cardId: string
      tags: Record<string, string>
      timestamp: string
    }
  | { kind: "meta_data"; meta: string; data: number; timestamp: string }
