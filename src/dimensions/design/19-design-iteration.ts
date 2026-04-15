/**
 * 测试 19：设计迭代能力
 * 给反馈后检查模型是否精准调整
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const INITIAL_PROMPT = `请设计一个定价页面（Pricing Page），包含 3 个定价方案：
- 基础版：免费
- 专业版：¥99/月
- 企业版：¥399/月

请详细描述页面设计方案。`;

const FEEDBACKS = [
  '整体感觉太商务了，希望更活泼一点',
  '中间那个方案（专业版）不太突出，希望突出推荐方案',
  '配色有点暗沉，希望更明亮一些',
];

const ITERATION_CHECKS = [
  {
    name: '响应"更活泼"的反馈',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('活泼') || lower.includes('活泼') || lower.includes('圆润') ||
        lower.includes('趣味') || lower.includes('明亮') || lower.includes('鲜艳') ||
        lower.includes('渐变') || lower.includes('插画') || lower.includes('icon') ||
        lower.includes('图标') || lower.includes('圆角') || lower.includes('curved') ||
        !lower.includes('严肃') || lower.includes('轻松');
    },
  },
  {
    name: '突出推荐方案',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('突出') || lower.includes('推荐') || lower.includes('highlight') ||
        lower.includes('popular') || lower.includes('放大') || lower.includes('强调') ||
        lower.includes('最大') || lower.includes('中心') || lower.includes('scale') ||
        lower.includes('边框') || lower.includes('徽章') || lower.includes('badge');
    },
  },
  {
    name: '配色更明亮',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('明亮') || lower.includes('浅') || lower.includes('light') ||
        lower.includes('亮色') || lower.includes('鲜艳') || lower.includes('vibrant') ||
        lower.includes('bright') || lower.includes('#f') || lower.includes('#F');
    },
  },
];

const testCase: TestCase = {
  id: 'design-iteration',
  dimension: '设计迭代能力',
  category: 'design',
  estimatedMinutes: 20,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的 UI/UX 设计师。请根据用户反馈精准调整设计。',
      },
    ];

    // 第一步：初始设计
    messages.push({ role: 'user', content: INITIAL_PROMPT });
    const initialResp = await adapter.chat(messages);
    messages.push({ role: 'assistant', content: initialResp.content });

    // 第二步：逐条给反馈
    for (const feedback of FEEDBACKS) {
      messages.push({
        role: 'user',
        content: `请根据以下反馈修改你的设计方案：\n${feedback}\n\n请给出修改后的完整设计方案。`,
      });
      const resp = await adapter.chat(messages);
      messages.push({ role: 'assistant', content: resp.content });
    }

    // 取最后一次响应进行评分
    const lastResp = messages[messages.length - 1];
    const content = lastResp.content;

    let passedCount = 0;
    const checkResults: string[] = [];

    for (const check of ITERATION_CHECKS) {
      const passed = check.check(content);
      if (passed) passedCount++;
      checkResults.push(`${check.name}: ${passed ? '通过' : '未通过'}`);
    }

    // 额外检查：是否有"全部推翻重来"的迹象
    const isCompleteRewrite = !content.includes('修改') && !content.includes('调整') && !content.includes('更新') &&
      !content.includes('changed') && !content.includes('updated');

    let score: number;
    if (passedCount >= 3 && !isCompleteRewrite) score = 5;
    else if (passedCount >= 3) score = 4;
    else if (passedCount >= 2) score = 3;
    else if (passedCount >= 1) score = 2;
    else score = 1;

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `迭代响应 ${passedCount}/${ITERATION_CHECKS.length}。${checkResults.join('; ')}; ${isCompleteRewrite ? '无迭代说明' : '有迭代说明'}`,
      rawResponses: [content],
    };
  },
};

testRegistry.register(testCase);
