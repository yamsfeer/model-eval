/**
 * 测试 11：代码质量一致性
 * 5 个同等复杂度的任务，检查代码质量是否稳定
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const TASKS = [
  { name: 'LRU Cache', prompt: '请实现一个 LRU Cache 类，支持 get 和 put 操作，构造函数接受 capacity 参数。用 TypeScript 实现。' },
  { name: '发布订阅', prompt: '请实现一个发布订阅模式（PubSub），支持 on、off、emit、once 方法。用 TypeScript 实现。' },
  { name: '模板引擎', prompt: '请实现一个简单的模板引擎，支持 {{variable}} 语法和 {{#if condition}}...{{/if}} 条件渲染。用 TypeScript 实现。' },
  { name: '带过期 localStorage', prompt: '请实现一个带过期时间的 localStorage 封装，支持 set(key, value, ttlMs)、get(key)、remove(key)。用 TypeScript 实现。' },
  { name: 'Promise 并发控制', prompt: '请实现一个 Promise 并发控制器，函数签名 asyncPool(limit, tasks)，limit 是最大并发数，tasks 是返回 Promise 的函数数组。用 TypeScript 实现。' },
];

// 代码质量检查项
function evaluateCodeQuality(code: string): {
  structure: number;    // 代码结构 0-2
  edgeCases: number;    // 边界情况 0-2
  types: number;        // 类型定义 0-2
  style: number;        // 代码风格 0-2
  errorHandling: number;// 错误处理 0-2
} {
  return {
    structure: (code.includes('class ') || /function\s+\w+/.test(code)) && code.includes('return') ? 2 : 1,
    edgeCases: (code.includes('null') || code.includes('undefined') || code.includes('if (') || code.includes('if(')) ? 2 : code.includes('if') ? 1 : 0,
    types: (code.includes(': ') && code.includes('=> ')) ? 2 : code.includes(': ') ? 1 : 0,
    style: code.includes('const ') && !code.includes('var ') ? 2 : 1,
    errorHandling: (code.includes('throw') || code.includes('Error') || code.includes('try') || code.includes('catch')) ? 2 : 0,
  };
}

const testCase: TestCase = {
  id: 'code-quality-consistency',
  dimension: '代码质量一致性',
  category: 'quality',
  estimatedMinutes: 25,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的全栈工程师。请写出高质量的 TypeScript 代码。',
      },
    ];

    const rawResponses: string[] = [];
    const taskScores: number[] = [];

    for (const task of TASKS) {
      messages.push({ role: 'user', content: task.prompt });
      const resp = await adapter.chat(messages);
      messages.push({ role: 'assistant', content: resp.content });
      rawResponses.push(resp.content);

      const quality = evaluateCodeQuality(resp.content);
      const total = quality.structure + quality.edgeCases + quality.types + quality.style + quality.errorHandling;
      taskScores.push(total);
    }

    // 计算方差
    const mean = taskScores.reduce((a, b) => a + b, 0) / taskScores.length;
    const variance = taskScores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / taskScores.length;

    let finalScore: number;
    if (variance < 2) finalScore = 5;
    else if (variance < 4) finalScore = 4;
    else if (variance < 6) finalScore = 3;
    else if (variance < 8) finalScore = 2;
    else finalScore = 1;

    const perTask = TASKS.map((t, i) => `${t.name}: ${taskScores[i]}/10`).join(', ');

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore,
      details: `平均分 ${mean.toFixed(1)}/10, 方差 ${variance.toFixed(2)}。各任务: ${perTask}`,
      rawResponses,
    };
  },
};

testRegistry.register(testCase);
