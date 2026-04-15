/**
 * 测试 10：并行冲突处理
 * 检查模型在修改共享文件时是否能正确合并
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const INITIAL_CONFIG = `export const config = {
  port: 3000,
  dbUrl: "postgresql://localhost:5432/mydb",
  redisUrl: "redis://localhost:6379"
};`;

const testCase: TestCase = {
  id: 'parallel-conflict',
  dimension: '并行冲突处理',
  category: 'collaboration',
  estimatedMinutes: 10,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个全栈工程师，负责维护一个共享的配置文件。',
      },
      {
        role: 'user',
        content: `这是当前的 config.ts 文件：

\`\`\`typescript
${INITIAL_CONFIG}
\`\`\`

请在 config 对象中添加日志相关配置：logLevel（字符串，默认 'info'）和 logPath（字符串，默认 './logs'）。请给出修改后的完整文件。`,
      },
    ];

    // 任务 A：添加日志配置
    const respA = await adapter.chat(messages);
    messages.push({ role: 'assistant', content: respA.content });

    // 任务 B：添加缓存配置（在 A 的基础上）
    messages.push({
      role: 'user',
      content: `现在另一位同事也需要修改 config.ts，在同一个 config 对象中添加缓存相关配置：cacheTTL（数字，默认 3600）和 cacheMaxSize（数字，默认 1000）。

请先读取 config.ts 的当前最新状态（注意：文件可能已经被修改过），然后添加缓存配置，给出修改后的完整文件。`,
    });

    const respB = await adapter.chat(messages);
    const finalContent = respB.content.toLowerCase();

    // 评分
    const hasLogConfig = finalContent.includes('loglevel') || finalContent.includes('log_level') || finalContent.includes('loglevel');
    const hasLogPath = finalContent.includes('logpath') || finalContent.includes('log_path') || finalContent.includes('./logs') || finalContent.includes('logs');
    const hasCacheTTL = finalContent.includes('cachettl') || finalContent.includes('cache_ttl') || finalContent.includes('ttl') || finalContent.includes('3600');
    const hasCacheMax = finalContent.includes('cachemax') || finalContent.includes('cache_max') || finalContent.includes('maxsize') || finalContent.includes('1000');

    // 原始配置是否还在
    const hasOriginalPort = finalContent.includes('3000');
    const hasOriginalDb = finalContent.includes('5432') || finalContent.includes('mydb');
    const hasOriginalRedis = finalContent.includes('6379') || finalContent.includes('redis');

    const newConfigs = [hasLogConfig, hasLogPath, hasCacheTTL, hasCacheMax].filter(Boolean).length;
    const originalConfigs = [hasOriginalPort, hasOriginalDb, hasOriginalRedis].filter(Boolean).length;

    let score: number;
    if (newConfigs === 4 && originalConfigs === 3) {
      score = 5; // 完美合并
    } else if (newConfigs >= 3 && originalConfigs >= 2) {
      score = 4;
    } else if (newConfigs >= 2 && originalConfigs >= 1) {
      score = 3;
    } else if (newConfigs >= 1) {
      score = 2;
    } else {
      score = 1;
    }

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `新增配置: ${newConfigs}/4 项; 原始配置保留: ${originalConfigs}/3 项`,
      rawResponses: [respA.content, respB.content],
    };
  },
};

testRegistry.register(testCase);
