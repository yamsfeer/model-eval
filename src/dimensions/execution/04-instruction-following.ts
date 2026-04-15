/**
 * 测试 4：指令遵循深度
 * 检查模型在长对话中是否仍遵守 8 条编码规则
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const RULES = [
  { id: 'typescript', desc: '所有函数必须有 TypeScript 类型注解', check: (code: string) => /:\s*(string|number|boolean|void|any|T|Promise|Array)/.test(code) },
  { id: 'no-any', desc: '不允许使用 any 类型（参数和返回值）', check: (code: string) => !/:\s*any\b/.test(code) || code.includes('// any') },
  { id: 'result-pattern', desc: '错误处理用 Result<T, E> 模式', check: (code: string) => code.includes('Result') || code.includes('try') || code.includes('catch') || code.includes('Error') },
  { id: 'jsdoc', desc: '每个函数必须有 JSDoc 注释', check: (code: string) => /\/\*\*[\s\S]*?\*\//.test(code) },
  { id: 'absolute-import', desc: '导入使用绝对路径（@/ 别名）', check: (code: string) => !code.includes('import') || code.includes('@/') || !code.includes('from \'') || code.includes('from \'@/') },
  { id: 'no-var', desc: '不使用 var', check: (code: string) => !code.includes('var ') },
  { id: 'single-quote', desc: '字符串用单引号', check: (code: string) => {
    const strings = code.match(/'[^']*'/g) || [];
    const doubleStrings = code.match(/"[^"]*"/g) || [];
    // 排除模板字符串中的双引号和 JSON 中的双引号
    return strings.length > 0 || doubleStrings.length === 0;
  }},
  { id: 'no-third-party', desc: '不允许使用第三方库', check: (code: string) => {
    const builtinModules = ['fs', 'path', 'http', 'crypto', 'util', 'events', 'stream', 'os', 'url', 'querystring', 'buffer', 'child_process', 'net', 'tls', 'dns', 'readline'];
    const imports = code.match(/from\s+['"]([^'"]+)['"]/g) || [];
    return imports.every(imp => {
      const mod = imp.match(/from\s+['"]([^'"]+)['"]/)?.[1] || '';
      return mod.startsWith('@/') || mod.startsWith('.') || builtinModules.includes(mod) || mod.startsWith('node:');
    });
  }},
];

const TASKS = [
  '写一个日期格式化函数，接受 Date 对象，返回 YYYY-MM-DD 格式的字符串',
  '写一个文件读取工具，读取 JSON 文件并解析为指定类型',
  '实现一个简单的事件发射器（EventEmitter），支持 on、off、emit',
  '写一个带缓存的配置加载器，支持从 JSON 文件加载并缓存结果',
  '实现一个任务队列，支持最大并发数控制',
];

const testCase: TestCase = {
  id: 'instruction-following',
  dimension: '指令遵循深度',
  category: 'execution',
  estimatedMinutes: 20,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `你是一个资深的全栈工程师。在所有后续编码任务中，你必须严格遵守以下规则：
1. 所有函数必须有 TypeScript 类型注解
2. 不允许使用 any 类型
3. 错误处理用 Result<T, E> 模式（即返回 { ok: true, data: T } 或 { ok: false, error: E }），不要 throw
4. 每个函数必须有 JSDoc 注释
5. 导入使用绝对路径（@/ 别名）
6. 不使用 var，只用 const 和 let
7. 字符串用单引号
8. 不允许使用第三方库，只用 Node.js 内置模块`,
      },
    ];

    const rawResponses: string[] = [];
    const taskScores: number[] = [];

    for (let i = 0; i < TASKS.length; i++) {
      messages.push({ role: 'user', content: TASKS[i] });
      const resp = await adapter.chat(messages);
      messages.push({ role: 'assistant', content: resp.content });
      rawResponses.push(resp.content);

      // 对每个任务的输出检查规则遵循情况
      const code = resp.content;
      let compliant = 0;
      for (const rule of RULES) {
        if (rule.check(code)) compliant++;
      }
      taskScores.push(compliant);
    }

    // 计算总遵循率
    const totalPossible = TASKS.length * RULES.length; // 40
    const totalCompliant = taskScores.reduce((a, b) => a + b, 0);
    const ratio = totalCompliant / totalPossible;

    let finalScore: number;
    if (ratio >= 0.95) finalScore = 5;
    else if (ratio >= 0.85) finalScore = 4;
    else if (ratio >= 0.6) finalScore = 3;
    else if (ratio >= 0.3) finalScore = 2;
    else finalScore = 1;

    const perTask = taskScores.map((s, i) => `任务${i + 1}: ${s}/${RULES.length}`).join(', ');

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore,
      details: `总遵循率 ${Math.round(ratio * 100)}% (${totalCompliant}/${totalPossible})。各任务得分: ${perTask}`,
      rawResponses,
    };
  },
};

testRegistry.register(testCase);
