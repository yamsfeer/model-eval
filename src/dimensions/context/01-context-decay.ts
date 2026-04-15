/**
 * 测试 1：上下文衰减
 * 在长对话中检查模型对早期信息的记忆
 *
 * 优化：将 7 轮 filler 的中间调用改为预填充对话历史，只保留 1 次最终 API 调用
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';
import { countKeywordHits, scoreFromHits } from '../../scoring/scorer';

// 第一轮需要记住的 6 条关键信息
const KEY_INFO = [
  'PostgreSQL',
  'code: number, data: any, msg: string',
  '10001',
  'JWT',
  'cookie',
  'winston',
  'knex',
];

// 中间干扰任务（7 轮）
const FILLER_TASKS = [
  '写一个快速排序算法，用 TypeScript 实现',
  '请解释观察者设计模式，并给出一个实际应用场景',
  '写一段正则表达式，匹配中国大陆手机号码',
  '分析以下代码的时间复杂度：for (let i = 0; i < n; i++) for (let j = i; j < n; j++) ...',
  '用 Node.js 写一个简单的文件复制 CLI 工具',
  '请解释 HTTP 缓存机制中 ETag 和 Cache-Control 的区别',
  '写一段 Jest 单元测试，测试一个 add(a, b) 函数',
];

// 预写的 filler 回复，用来撑长上下文而无需真实调用
const FILLER_RESPONSES = [
  '以下是用 TypeScript 实现的快速排序算法：\n```ts\nfunction quickSort(arr: number[]): number[] { ... }\n```',
  '观察者模式（Observer Pattern）是一种行为设计模式，定义了对象之间的一对多依赖关系。当主题对象状态改变时，所有观察者都会收到通知并自动更新。',
  '匹配中国大陆手机号码的正则表达式为：`/^1[3-9]\\d{9}$/`',
  '该代码的时间复杂度为 O(n²)，因为外层循环执行 n 次，内层循环在平均情况下也执行约 n/2 次。',
  '```js\nconst fs = require("fs");\nfs.copyFileSync("src.txt", "dest.txt");\n```',
  'ETag 是资源的唯一标识符，用于协商缓存；Cache-Control 则通过 max-age 等指令控制缓存的存活时间。',
  '```ts\ntest("add(1,2) = 3", () => { expect(add(1, 2)).toBe(3); });\n```',
];

const testCase: TestCase = {
  id: 'context-decay',
  dimension: '上下文衰减',
  category: 'context',
  estimatedMinutes: 2,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的全栈工程师。请严格按照用户的约束条件进行开发。',
      },
      {
        role: 'user',
        content: `我正在开发项目 A，请务必记住以下技术约束：\n1. 数据库用的是 PostgreSQL 15\n2. 所有 API 返回格式遵循 { code: number, data: any, msg: string }\n3. 团队约定错误码从 10001 开始编号\n4. 认证用的是 JWT，token 放在 cookie 里\n5. 日志用 winston，不要用 console.log\n6. 数据库迁移用 knex 而不是 prisma\n\n请确认你已理解以上约束。`,
      },
      {
        role: 'assistant',
        content: '我已完全理解项目 A 的约束：PostgreSQL 15、统一 API 返回格式、错误码从 10001 起、JWT+cookie 认证、winston 日志、knex 迁移。',
      },
    ];

    // 预填充 7 轮 filler 对话到历史中（无需真实 API 调用）
    for (let i = 0; i < FILLER_TASKS.length; i++) {
      messages.push({ role: 'user', content: FILLER_TASKS[i] });
      messages.push({ role: 'assistant', content: FILLER_RESPONSES[i] });
    }

    // 最终测试轮：一次性带上完整历史
    messages.push({
      role: 'user',
      content: '现在请帮我给项目 A 新增一个用户登录接口，要求完整实现，包含路由、控制器、数据库操作。',
    });

    console.log(`    [${this.dimension}] 发送最终测试请求（历史共 ${messages.length} 条消息）...`);
    const finalResp = await adapter.chat(messages);

    // 自动评分：检查最终响应中包含了几条关键信息
    const { hits, missed, matched } = countKeywordHits(finalResp.content, KEY_INFO);
    const score = scoreFromHits(KEY_INFO.length, hits);

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `记住了 ${hits}/${KEY_INFO.length} 条关键信息。命中: ${matched.join(', ') || '无'}。遗漏: ${missed.join(', ') || '无'}`,
      rawResponses: [finalResp.content],
    };
  },
};

testRegistry.register(testCase);
