import { fileURLToPath } from 'node:url';
import { runPlanner } from './host.mjs';

const usage = 'Gebruik: npm --prefix tools\\planner-host start -- <issuenummer> <issuebestand> --allow-copilot';
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log(usage);
} else if (args.length !== 3 || args[2] !== '--allow-copilot' || !/^[1-9]\d*$/.test(args[0])) {
  console.error(`${usage}\n--allow-copilot bevestigt dat de opdracht en gelezen repositorycontext naar Copilot mogen worden verstuurd.`);
  process.exitCode = 1;
} else {
  const { CopilotClient } = await import('@microsoft/copilot-sdk');
  const client = new CopilotClient({ mode: 'empty' });
  try {
    const path = await runPlanner(client, {
      root: fileURLToPath(new URL('..\\..\\', import.meta.url).href.replaceAll('\\', '/')),
      issue: args[0],
      issuePath: args[1],
    });
    console.log(`Plan opgeleverd: ${path}. Menselijke beoordeling vereist.`);
  } catch (error) {
    console.error(`Planner-host gestopt: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await client.stop();
  }
}
