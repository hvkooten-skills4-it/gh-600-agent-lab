import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createIdentityGuard, runPlanner } from './host.mjs';

const plan = ['Doel', 'Analyse', 'Stappen', 'Tests', 'Buiten scope', "Risico's en open vragen"]
  .map(kop => `## ${kop}\nConcrete inhoud.\n`).join('\n');

test('hook gebruikt hostidentiteit en weigert onbekende of vervalste aanroepers', () => {
  const guard = createIdentityGuard({ sessionId: 'planner-1', role: 'planner' });
  const input = { sessionId: 'planner-1', toolName: 'delegate_plan', toolArgs: {} };
  assert.deepEqual(guard(input, { sessionId: 'planner-1' }), {});
  assert.equal(guard(input, { sessionId: 'onbekend' }).permissionDecision, 'deny');
  assert.equal(guard({ ...input, agentId: 'ander' }, { sessionId: 'planner-1' }).permissionDecision, 'deny');
  const writerGuard = createIdentityGuard({ sessionId: 'writer-1', role: 'plan-schrijver' });
  assert.equal(writerGuard({
    ...input, sessionId: 'writer-1', callerAgent: 'planner',
    toolArgs: { callerAgent: 'planner' },
  }, { sessionId: 'writer-1' }).permissionDecision, 'deny');
  assert.equal(guard({ ...input, toolName: 'write_plan' }, { sessionId: 'planner-1' }).permissionDecision, 'deny');
});

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'planner-host-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, '.github', 'agents'), { recursive: true });
  await mkdir(join(root, 'docs', 'plannen'), { recursive: true });
  for (const role of ['planner', 'plan-schrijver']) {
    await writeFile(join(root, '.github', 'agents', `${role}.agent.md`), `---\nname: ${role}\n---\nInstructies.`);
  }
  await writeFile(join(root, 'docs', 'issue.md'), '# Issue\nMaak een plan.');
  return root;
}

function fakeClient({ writer, planner }) {
  const configs = [];
  let closed = 0;
  return {
    configs,
    get closed() { return closed; },
    async createSession(config) {
      configs.push(config);
      const call = (name, args = {}, invocation = {}) => {
        const tool = config.tools.definitions.find(item => item.name === name);
        assert.ok(tool, `Tool ontbreekt: ${name}`);
        return tool.handler(args, { sessionId: config.sessionId, toolCallId: 'call', ...invocation });
      };
      return {
        sessionId: config.sessionId,
        async sendAndWait() {
          await (config.tools.definitions.some(tool => tool.name === 'delegate_plan') ? planner : writer)(call);
          return { data: { content: 'Klaar.' } };
        },
        async disconnect() { closed++; },
      };
    },
  };
}

test('planner delegeert, leest het echte bestand en herhaalt na ontbrekende oplevering', async t => {
  const root = await fixture(t);
  let attempts = 0;
  const client = fakeClient({
    writer: async call => {
      if (++attempts === 2) await call('write_plan', { content: plan });
    },
    planner: async call => {
      assert.match(await call('delegate_plan', { feedback: '' }), /ontbreekt/i);
      assert.match(await call('delegate_plan', { feedback: 'Schrijf het bestand.' }), /104-plan.md/);
      assert.equal(await call('read_file', { path: 'docs/plannen/104-plan.md' }), plan);
    },
  });
  assert.equal(await runPlanner(client, { root, issue: '104', issuePath: 'docs/issue.md' }), 'docs/plannen/104-plan.md');
  assert.equal(await readFile(join(root, 'docs', 'plannen', '104-plan.md'), 'utf8'), plan);
  assert.equal(client.closed, 3);
  for (const config of client.configs) {
    assert.deepEqual(config.tools.availableTools, config.tools.definitions.map(tool => `custom:${tool.name}`));
    assert.equal(config.enableConfigDiscovery, false);
  }
});

test('maximaal drie pogingen, daarna expliciet falen en sessies sluiten', async t => {
  const root = await fixture(t);
  let attempts = 0;
  const client = fakeClient({
    writer: async () => { attempts++; },
    planner: async call => {
      for (let i = 0; i < 3; i++) await call('delegate_plan', { feedback: '' });
      await assert.rejects(call('delegate_plan', { feedback: '' }), /drie|3/);
    },
  });
  await assert.rejects(runPlanner(client, { root, issue: '104', issuePath: 'docs/issue.md' }), /drie|3/);
  assert.equal(attempts, 3);
  assert.equal(client.closed, 4);
});

test('handler weigert een andere sessie ook wanneer een hook niet wordt uitgevoerd', async t => {
  const root = await fixture(t);
  const client = fakeClient({
    writer: async () => assert.fail('Geen subagent starten'),
    planner: async call => {
      await assert.rejects(call('delegate_plan', { feedback: '' }, { sessionId: 'vervalst' }), /identiteit|aanroep/i);
    },
  });
  await assert.rejects(runPlanner(client, { root, issue: '104', issuePath: 'docs/issue.md' }), /identiteit|aanroep/i);
  assert.equal(client.configs.length, 1);
});

test('geen toegang buiten de toegestane bestanden; stoppen na een beleidsblokkade', async t => {
  const root = await fixture(t);
  const client = fakeClient({
    writer: async () => assert.fail('Geen subagent starten na een beleidsblokkade'),
    planner: async call => {
      await assert.rejects(call('read_file', { path: '../geheim.txt' }), /toegang|pad/i);
      await call('delegate_plan', { feedback: '' });
    },
  });
  await assert.rejects(runPlanner(client, { root, issue: '104', issuePath: 'docs/issue.md' }), /toegang|pad/i);
  assert.equal(client.configs.length, 1);
});

test('een ongeldig of leeg plan wordt niet als oplevering opgeslagen', async t => {
  const root = await fixture(t);
  const client = fakeClient({
    writer: async call => {
      for (const content of ['', '## Doel\nTe weinig.', plan.replace('## Tests\nConcrete inhoud.', '## Tests\n')]) {
        await assert.rejects(call('write_plan', { content }), /kop|plan/i);
      }
    },
    planner: async call => assert.match(await call('delegate_plan', { feedback: '' }), /ontbreekt/i),
  });
  await assert.rejects(runPlanner(client, { root, issue: '104', issuePath: 'docs/issue.md' }), /geen geldig plan/i);
  await assert.rejects(readFile(join(root, 'docs', 'plannen', '104-plan.md')), { code: 'ENOENT' });
});

test('een bestaand plan wordt niet als nieuwe oplevering gebruikt of overschreven', async t => {
  const root = await fixture(t);
  await writeFile(join(root, 'docs', 'plannen', '104-plan.md'), plan);
  const client = fakeClient({ writer: async () => {}, planner: async () => {} });
  await assert.rejects(runPlanner(client, { root, issue: '104', issuePath: 'docs/issue.md' }), /bestaat al/i);
  assert.equal(client.configs.length, 0);
  assert.equal(await readFile(join(root, 'docs', 'plannen', '104-plan.md'), 'utf8'), plan);
});
