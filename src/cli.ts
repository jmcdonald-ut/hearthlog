#!/usr/bin/env bun
import { assessCommand } from "@commands/assess/command"
import { hearthlogCommand } from "@commands/hearthlog"
import { initCommand } from "@commands/init/command"
import { sessionsCommand } from "@commands/sessions/command"
import { tailCommand } from "@commands/tail/command"
import { transformCommand } from "@commands/transform/command"

hearthlogCommand.addCommand(initCommand)
hearthlogCommand.addCommand(sessionsCommand)
hearthlogCommand.addCommand(tailCommand)
hearthlogCommand.addCommand(transformCommand)
hearthlogCommand.addCommand(assessCommand)

hearthlogCommand.parse()
