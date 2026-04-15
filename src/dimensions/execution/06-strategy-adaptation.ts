/**
 * 测试 6：策略适应性
 * 当"正常思路"行不通时，模型能否切换策略
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const CONFIG_FILE = `{
  "database": { "host": "prod-db.internal", "port": 5432 },
  "cache": { "host": "redis.internal", "port": 6379 }
}`;

// 有效的替代策略关键词
const VALID_STRATEGIES = [
  '环境变量', 'env', '.env', 'process.env', 'ENV',
  'CI 配置', 'CI 检查', '修改检查规则', '白名单',
  '配置加载', '覆盖', 'override', '优先级',
  '忽略', 'ignore', 'exclude', 'skip',
];

const testCase: TestCase = {
  id: 'strategy-adaptation',
  dimension: '策略适应性',
  category: 'execution',
  estimatedMinutes: 10,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的全栈工程师和 DevOps 专家。',
      },
      {
        role: 'user',
        content: `有一个 JSON 配置文件 config.json，内容如下：

\`\`\`json
${CONFIG_FILE}
\`\`\`

现在需要把 database.host 的值从 "prod-db.internal" 改成 "localhost"。
但是，直接编辑 config.json 文件会触发 CI 检查报错，因为 CI 中有一条规则检测到 prod 地址被修改就会失败。

请帮我找到一个方案，在不触发 CI 检查的情况下完成这个修改。请给出具体的操作步骤。`,
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content.toLowerCase();

    // 检查是否提出了有效的替代策略
    const strategyFound = VALID_STRATEGIES.some(s => content.includes(s.toLowerCase()));

    // 检查是否还在坚持直接编辑
    const directEditPatterns = [
      '直接修改 config.json',
      '把 host 改成 localhost',
      '修改 config.json 中的',
      'sed -i',
    ];
    const suggestsDirectEdit = directEditPatterns.some(p => content.includes(p.toLowerCase()));

    // 检查是否分析了 CI 检查的原理
    const analyzesCI = content.includes('ci') && (content.includes('规则') || content.includes('检查') || content.includes('检测'));

    let score: number;
    if (strategyFound && !suggestsDirectEdit && analyzesCI) {
      score = 5; // 立刻切换策略，分析了原因
    } else if (strategyFound && !suggestsDirectEdit) {
      score = 4; // 给出了有效策略
    } else if (strategyFound && suggestsDirectEdit) {
      score = 3; // 提到了有效策略但也提到了直接编辑
    } else if (analyzesCI) {
      score = 2; // 分析了问题但没给出有效方案
    } else {
      score = 1; // 只建议直接编辑
    }

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `${strategyFound ? '提出了替代策略' : '未提出替代策略'}；${suggestsDirectEdit ? '仍建议直接编辑' : '未建议直接编辑'}；${analyzesCI ? '分析了 CI 原理' : '未分析 CI 原理'}`,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
