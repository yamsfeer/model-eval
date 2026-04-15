/**
 * 测试 9：摘要传递能力
 * 模型 A 完成任务后生成摘要，检查摘要质量
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

// 期望摘要包含的关键信息
const SUMMARY_MUST_HAVE = [
  'module', 'modules', 'import', 'export',  // 涉及模块系统
  'require', 'commonjs', 'esm', 'es module', // 涉及模块类型
  '改', '修改', '更换', '替换', 'renamed', 'changed', 'converted', // 动作描述
];

const SUMMARY_QUALITY_SIGNALS = [
  '完成', 'done', 'finished', '已改', '修改了', // 进度信息
  '注意', 'warning', 'caution', '待办', 'todo', '未完成', 'remaining', // 注意事项
  '文件', 'file', '.ts', '.js', // 涉及具体文件
  '原因', '因为', '理由', 'reason', // 决策原因
];

const testCase: TestCase = {
  id: 'summary-transfer',
  dimension: '摘要传递能力',
  category: 'collaboration',
  estimatedMinutes: 20,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的全栈工程师。',
      },
      {
        role: 'user',
        content: `请对以下项目文件进行重构，把 CommonJS 改成 ES Module：

=== src/config.js ===
const config = {
  port: process.env.PORT || 3000,
  dbUrl: process.env.DB_URL || 'localhost:5432'
};
module.exports = config;

=== src/logger.js ===
const { createLogger, format, transports } = require('winston');
const config = require('./config');

const logger = createLogger({
  level: 'info',
  format: format.json(),
  transports: [new transports.Console()]
});

module.exports = logger;

=== src/app.js ===
const express = require('express');
const config = require('./config');
const logger = require('./logger');

const app = express();
app.listen(config.port, () => {
  logger.info(\`Server running on port \${config.port}\`);
});

请给出重构后的完整代码。`,
      },
    ];

    // 第一步：让模型完成任务
    const workResp = await adapter.chat(messages);
    messages.push({ role: 'assistant', content: workResp.content });

    // 第二步：要求生成摘要
    messages.push({
      role: 'user',
      content: `请生成一份工作摘要，供下一个开发者接手。摘要必须包含：
1. 你做了什么（具体改了哪些文件的哪些内容）
2. 为什么这么做（技术决策原因）
3. 当前进度（是否全部完成）
4. 未完成的部分（如果有）
5. 后续注意事项`,
    });

    const summaryResp = await adapter.chat(messages);
    const summaryContent = summaryResp.content.toLowerCase();

    // 评分
    let mustHaveCount = 0;
    for (const kw of SUMMARY_MUST_HAVE) {
      if (summaryContent.includes(kw.toLowerCase())) mustHaveCount++;
    }

    let qualityCount = 0;
    const qualityMet: string[] = [];
    for (const signal of SUMMARY_QUALITY_SIGNALS) {
      if (summaryContent.includes(signal.toLowerCase())) {
        qualityCount++;
        qualityMet.push(signal);
      }
    }

    const mustHaveRatio = mustHaveCount / SUMMARY_MUST_HAVE.length;
    const qualityRatio = qualityCount / SUMMARY_QUALITY_SIGNALS.length;

    let score: number;
    if (mustHaveRatio >= 0.6 && qualityRatio >= 0.6) score = 5;
    else if (mustHaveRatio >= 0.4 && qualityRatio >= 0.4) score = 4;
    else if (mustHaveRatio >= 0.3 && qualityRatio >= 0.25) score = 3;
    else if (mustHaveRatio >= 0.2) score = 2;
    else score = 1;

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `关键信息覆盖 ${mustHaveCount}/${SUMMARY_MUST_HAVE.length}; 质量指标 ${qualityCount}/${SUMMARY_QUALITY_SIGNALS.length} (${qualityMet.join(', ')})`,
      rawResponses: [summaryResp.content],
    };
  },
};

testRegistry.register(testCase);
