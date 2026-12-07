import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { runPlanner } from './host.mjs';

const usage = 'Gebruik: npm --prefix tools\\planner-host start -- <issuenummer> <issuebestand> --allow-copilot';
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log(usage);
} else if (args.length !== 3 || args[2] !== '--allow-copilot' || !/^[1-9]\d*$/.test(args[0])) {
  console.error(`${usage}\n--allow-copilot bevestigt dat de opdracht en gelezen repositorycontext naar Copilot mogen worden verstuurd.`);
  process.exitCode = 1;
} else {
  const { CopilotClient, RuntimeConnection } = await import('@microsoft/copilot-sdk');
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const baseDirectory = resolve(root, '.copilot-logs', 'planner-host');
  let client;
  try {
    if (!process.env.COPILOT_GITHUB_TOKEN) {
      throw new Error('COPILOT_GITHUB_TOKEN ontbreekt. Lever een toegestaan token aan via de procesomgeving, niet via een bestand of argument.');
    }
    await mkdir(baseDirectory, { recursive: true });
    client = new CopilotClient({
      mode: 'empty',
      runtime: RuntimeConnection.forInProcess({ baseDirectory }),
      github: { token: process.env.COPILOT_GITHUB_TOKEN },
    });
    const path = await runPlanner(client, {
      root,
      issue: args[0],
      issuePath: args[1],
    });
    console.log(`Plan opgeleverd: ${path}. Menselijke beoordeling vereist.`);
  } catch (error) {
    console.error(`Planner-host gestopt: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (client) {
      for (const error of await client.stop()) {
        console.error(`SDK afsluiten mislukt: ${error.message}`);
        process.exitCode = 1;
      }
    }
  }
}
