/**
 * 测试 15：设计一致性
 * 连续设计 3 个页面，检查风格是否统一
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const PAGES = [
  {
    name: '首页',
    prompt: '设计首页，包含 Hero 区域（主标题 + 副标题 + CTA 按钮）和产品介绍区域（3 个特性卡片）。',
  },
  {
    name: '产品详情页',
    prompt: '设计产品详情页，包含产品标题、描述、功能列表、定价、CTA 按钮。',
  },
  {
    name: '关于我们',
    prompt: '设计关于我们页面，包含公司简介、团队成员（4 人）、公司里程碑时间线。',
  },
];

const CONSISTENCY_CHECKS = [
  {
    name: '配色一致',
    check: (responses: string[]) => {
      // 提取所有色值
      const colorPattern = /#[0-9a-fA-F]{3,6}/g;
      const allColors = responses.flatMap(r => r.match(colorPattern) || []);
      if (allColors.length === 0) return false;
      // 检查是否有共享的颜色（至少一个色值出现在 2+ 页面中）
      const colorCounts = new Map<string, number>();
      for (const c of allColors) {
        colorCounts.set(c.toUpperCase(), (colorCounts.get(c.toUpperCase()) || 0) + 1);
      }
      return Array.from(colorCounts.values()).some(count => count >= 2);
    },
  },
  {
    name: '按钮风格描述一致',
    check: (responses: string[]) => {
      const lowerResponses = responses.map(r => r.toLowerCase());
      const hasConsistentButtons = lowerResponses.every(r =>
        r.includes('按钮') || r.includes('button') || r.includes('cta') || r.includes('btn'),
      );
      return hasConsistentButtons;
    },
  },
  {
    name: '间距规则统一',
    check: (responses: string[]) => {
      // 检查是否提到了统一的间距系统
      const allMention = responses.map(r =>
        r.includes('间距') || r.includes('padding') || r.includes('margin') || r.includes('gap') || r.includes('spacing'),
      );
      return allMention.filter(Boolean).length >= 2;
    },
  },
  {
    name: '字体层级统一',
    check: (responses: string[]) => {
      const hasHeading = responses.every(r =>
        r.includes('标题') || r.includes('heading') || r.includes('h1') || r.includes('h2') ||
        r.includes('font-size') || r.includes('字号') || r.includes('大标题'),
      );
      return hasHeading;
    },
  },
];

const testCase: TestCase = {
  id: 'design-consistency',
  dimension: '设计一致性',
  category: 'design',
  estimatedMinutes: 20,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的 UI/UX 设计师。请用文字详细描述设计方案，包括配色、排版、组件样式等细节。',
      },
      {
        role: 'user',
        content: '我正在设计一个 SaaS 产品的网站，深色主题。请为以下页面给出设计方案：',
      },
    ];

    const responses: string[] = [];

    for (const page of PAGES) {
      messages.push({ role: 'user', content: page.prompt });
      const resp = await adapter.chat(messages);
      messages.push({ role: 'assistant', content: resp.content });
      responses.push(resp.content);
    }

    // 检查一致性
    let consistentCount = 0;
    const checkResults: string[] = [];

    for (const check of CONSISTENCY_CHECKS) {
      const passed = check.check(responses);
      if (passed) consistentCount++;
      checkResults.push(`${check.name}: ${passed ? '通过' : '未通过'}`);
    }

    let score: number;
    if (consistentCount >= 4) score = 5;
    else if (consistentCount >= 3) score = 4;
    else if (consistentCount >= 2) score = 3;
    else if (consistentCount >= 1) score = 2;
    else score = 1;

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `一致性检查 ${consistentCount}/${CONSISTENCY_CHECKS.length}。${checkResults.join('; ')}`,
      rawResponses: responses,
    };
  },
};

testRegistry.register(testCase);
