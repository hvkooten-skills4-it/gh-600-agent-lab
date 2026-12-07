import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const headings = ['Doel', 'Analyse', 'Stappen', 'Tests', 'Buiten scope', "Risico's en open vragen"];
const roleTools = {
  planner: ['list_files', 'read_file', 'delegate_plan'],
  'plan-schrijver': ['list_files', 'read_file', 'write_plan'],
};
const roots = ['src', 'test', 'docs', '.github/agents'];
const rootFiles = ['README.md', 'package.json', 'AGENTS.md', '.github/copilot-instructions.md'];
const maxBytes = 64 * 1024;

class PolicyError extends Error {}

export function createIdentityGuard({ sessionId, role }) {
  return (input, invocation) => {
    if (!sessionId || invocation?.sessionId !== sessionId ||
        input.sessionId !== sessionId || input.agentId ||
        !roleTools[role]?.includes(input.toolName)) {
      return {
        permissionDecision: 'deny',
        permissionDecisionReason: 'Aanroep geweigerd: onbekende identiteit of tool niet toegestaan voor deze hostagent.',
      };
    }
    return {};
  };
}

function validatePlan(content) {
  if (typeof content !== 'string' || Buffer.byteLength(content) > maxBytes) {
    throw new Error('Plan ontbreekt of is groter dan 64 KiB.');
  }
  const sections = [...content.matchAll(/^## (.+)\r?$/gm)];
  if (sections.length !== headings.length ||
      sections.some((section, index) => section[1].trim() !== headings[index] ||
        !content.slice(section.index + section[0].length, sections[index + 1]?.index).trim())) {
    throw new Error(`Plan vereist gevulde kopjes in deze volgorde: ${headings.join(', ')}.`);
  }
}

async function exists(path) {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

export async function runPlanner(client, { root, issue, issuePath }) {
  if (typeof issue !== 'string' || !/^[1-9]\d*$/.test(issue)) {
    throw new Error('Geef een positief issue-nummer op.');
  }
  root = await realpath(root);
  const output = `docs/plannen/${issue}-plan.md`;
  let fatalError;
  let attempts = 0;
  let delivered = false;

  async function safePath(path) {
    if (typeof path !== 'string' || !path || isAbsolute(path)) {
      throw new PolicyError('Geen toegang: verwacht een relatief repositorypad.');
    }
    const full = resolve(root, path);
    const rel = relative(root, full);
    const normalized = rel.split(sep).join('/');
    if (rel.startsWith(`..${sep}`) || rel === '..' || isAbsolute(rel) ||
        !(rootFiles.includes(normalized) || roots.some(dir => normalized.startsWith(`${dir}/`)))) {
      throw new PolicyError('Geen toegang tot dit pad.');
    }
    let current = root;
    for (const part of rel.split(sep)) {
      current = join(current, part);
      if (await exists(current) && (await lstat(current)).isSymbolicLink()) {
        throw new PolicyError('Geen toegang via een symlink of junction.');
      }
    }
    return full;
  }

  async function read(path) {
    const full = await safePath(path);
    const info = await lstat(full);
    if (!info.isFile() || info.size > maxBytes) throw new Error('Verwacht een tekstbestand van maximaal 64 KiB.');
    return readFile(full, 'utf8');
  }

  async function listFiles() {
    const files = [];
    async function walk(path) {
      const full = join(root, path);
      if (!await exists(full)) return;
      const info = await lstat(full);
      if (info.isSymbolicLink()) return;
      if (info.isDirectory()) {
        for (const entry of await readdir(full)) await walk(`${path}/${entry}`);
      } else if (info.isFile() && /\.(md|js|mjs|json)$/.test(path)) {
        files.push(path);
        if (files.length > 2000) throw new Error('Te veel contextbestanden; beperk de repositorycontext.');
      }
    }
    for (const path of [...roots, ...rootFiles]) await walk(path);
    return [...new Set(files)].sort().join('\n');
  }

  await safePath(output);
  if (await exists(join(root, output))) throw new Error(`Plan bestaat al: ${output}. Beoordeel dit eerst; de host overschrijft het niet.`);
  const issueContent = await read(issuePath);
  const instructions = {};
  for (const role of Object.keys(roleTools)) {
    const markdown = await read(`.github/agents/${role}.agent.md`);
    if (!/^---\r?\n[\s\S]*?\r?\n---\r?\n/.test(markdown)) throw new Error(`Ongeldig agentbestand: ${role}.`);
    instructions[role] = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  }
  const sharedInstructions = [];
  for (const path of ['AGENTS.md', '.github/copilot-instructions.md']) {
    if (await exists(join(root, path))) sharedInstructions.push(await read(path));
  }
  const task = `Issue #${issue}\nUitvoer: ${output}\n\n${issueContent}`;

  async function checkDelivery() {
    const full = await safePath(output);
    if (!await exists(full)) return `Planbestand ontbreekt: ${output}.`;
    validatePlan(await read(output));
    delivered = true;
    return `Plan gecontroleerd: ${output}. Menselijke beoordeling is nog nodig.`;
  }

  async function runAgent(role, prompt) {
    const identity = Object.freeze({ sessionId: randomUUID(), role });
    const guard = createIdentityGuard(identity);
    const handlers = {
      list_files: { properties: {}, run: listFiles },
      read_file: { properties: { path: { type: 'string' } }, run: args => read(args.path) },
      write_plan: {
        properties: { content: { type: 'string' } },
        async run(args) {
          validatePlan(args.content);
          const full = await safePath(output);
          await mkdir(join(root, 'docs', 'plannen'), { recursive: true });
          await safePath(output);
          await writeFile(full, args.content, { encoding: 'utf8', flag: 'wx' });
          return checkDelivery();
        },
      },
      delegate_plan: {
        properties: { feedback: { type: 'string' } },
        async run(args) {
          if (delivered) throw new Error('Er is al een gecontroleerd plan opgeleverd.');
          if (attempts >= 3) throw new Error(`Na drie aanroepen geen geldig plan: ${output}.`);
          attempts++;
          await runAgent('plan-schrijver', `${task}\n\nFeedback van planner:\n${args.feedback}`);
          return checkDelivery();
        },
      },
    };
    const definitions = roleTools[role].map(name => ({
      name,
      description: {
        list_files: 'Toon de beschikbare repositorybestanden om gericht context te zoeken.',
        read_file: 'Lees een toegestaan repositorybestand; het pad is relatief aan de repository.',
        write_plan: `Schrijf uitsluitend ${output}, met alle vereiste gevulde kopjes.`,
        delegate_plan: 'Roep plan-schrijver aan. De host bepaalt de identiteit en controleert het bestand na afloop.',
      }[name],
      parameters: {
        type: 'object',
        properties: handlers[name].properties,
        required: Object.keys(handlers[name].properties),
        additionalProperties: false,
      },
      skipPermission: true,
      defer: 'never',
      async handler(args, invocation) {
        if (fatalError) throw fatalError;
        const decision = guard({ sessionId: invocation.sessionId, agentId: invocation.agentId, toolName: name }, invocation);
        if (decision.permissionDecision === 'deny') {
          fatalError = new PolicyError(decision.permissionDecisionReason);
          throw fatalError;
        }
        try {
          return await handlers[name].run(args);
        } catch (error) {
          if (error instanceof PolicyError || ['EACCES', 'EPERM'].includes(error.code)) fatalError = error;
          throw error;
        }
      },
    }));
    const session = await client.createSession({
      sessionId: identity.sessionId,
      workingDirectory: root,
      enableConfigDiscovery: false,
      instructions: { skipCustomInstructions: true },
      agents: { definitions: [], includedBuiltinAgents: [] },
      skills: { enabled: false },
      tools: { definitions, availableTools: definitions.map(tool => `custom:${tool.name}`) },
      permissions: {
        onRequest() {
          fatalError = new PolicyError('Onverwacht toestemmingsverzoek: host weigert de operatie.');
          return { kind: 'denied-by-permission-request-hook' };
        },
      },
      hooks: {
        enableRepositoryHooks: false,
        enableHostHooks: false,
        handlers: {
          onPreToolUse(input, invocation) {
            if (fatalError) return { permissionDecision: 'deny', permissionDecisionReason: fatalError.message };
            const decision = guard(input, invocation);
            if (decision.permissionDecision === 'deny') fatalError = new PolicyError(decision.permissionDecisionReason);
            return decision;
          },
        },
      },
      systemMessage: {
        mode: 'replace',
        content: [
          ...sharedInstructions,
          instructions[role],
          `Vertrouwde hostcontext: jouw rol is ${role}. De SDK-hostidentiteitscontrole is actief.`,
          'Gebruik alleen de aangeboden hosttools; native delegatie, shell en algemene schrijftools zijn niet beschikbaar.',
          'list_files en read_file vervangen zoek- en leestools; delegate_plan vervangt de agent-tool; write_plan vervangt edit.',
          'Bij geweigerde toegang of een privacy-, beveiligings- of beleidsblokkade: stop direct.',
        ].join('\n\n'),
      },
    });
    try {
      if (session.sessionId !== identity.sessionId) throw new PolicyError('SDK-sessie komt niet overeen met de geregistreerde identiteit.');
      await session.sendAndWait({ prompt }, 300_000);
      if (fatalError) throw fatalError;
    } finally {
      await session.disconnect();
    }
  }

  await runAgent('planner', task);
  if (fatalError) throw fatalError;
  if (!delivered) throw new Error(`Na ${attempts} van maximaal drie aanroepen geen geldig plan: ${output}.`);
  await checkDelivery();
  return output;
}
