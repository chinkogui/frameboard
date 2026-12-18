#!/usr/bin/env node
import { resolveConfig, parseCliArgs, printHelp } from '../server/config.mjs';
import { startServer } from '../server/server.mjs';
import { runSubcommand } from '../server/cliCommands.mjs';

const rawArgv = process.argv.slice(2);
const SUBCOMMANDS = new Set(['summary', 'note', 'card', 'arrow', 'thread', 'listen']);
const first = rawArgv[0];

if (first && SUBCOMMANDS.has(first)) {
  const rest = rawArgv.slice(1);
  const args = parseCliArgs(rest);
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  const config = await resolveConfig(args);
  try {
    await runSubcommand(first, rest, config);
    process.exit(0);
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: String(err.message || err) }, null, 2));
    process.exit(1);
  }
}

const args = parseCliArgs(rawArgv);

if (args.help) {
  printHelp();
  process.exit(0);
}

const config = await resolveConfig(args);
startServer(config);
