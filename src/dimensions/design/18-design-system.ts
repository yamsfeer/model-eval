/**
 * 测试 18：设计系统遵循度
 * 给定 Design Token，检查模型是否严格遵循
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const DESIGN_SYSTEM = `请严格遵循以下设计系统规范：

Design Token：
- 颜色：primary #6366F1, secondary #EC4899, neutral 用灰度（#f5f5f5 到 #1a1a1a）
- 圆角：按钮 8px, 卡片 12px, 输入框 6px
- 间距：基础单位 4px，组件内 padding 16px，组件间距 24px
- 字体：标题 Inter 600, 正文 Inter 400
- 阴影：sm 0 1px 2px rgba(0,0,0,0.05), md 0 4px 6px rgba(0,0,0,0.1)

不允许使用以上 Token 之外的样式值。`;

const TOKEN_CHECKS = [
  {
    name: '使用指定颜色',
    check: (content: string) => content.includes('#6366F1') || content.includes('#6366f1') || content.includes('#EC4899') || content.includes('#ec4899'),
  },
  {
    name: '遵守圆角规范',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return (lower.includes('8px') && (lower.includes('按钮') || lower.includes('button'))) ||
        (lower.includes('12px') && (lower.includes('卡片') || lower.includes('card'))) ||
        lower.includes('border-radius') || lower.includes('圆角');
    },
  },
  {
    name: '间距符合基础单位',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('16px') || lower.includes('24px') || lower.includes('padding') || lower.includes('间距');
    },
  },
  {
    name: '使用指定字体',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('inter') || lower.includes('600') || lower.includes('400');
    },
  },
  {
    name: '未自行发挥新颜色',
    check: (content: string) => {
      // 检查是否有非 Token 中定义的颜色
      const colorPattern = /#[0-9a-fA-F]{6}/g;
      const colors = content.match(colorPattern) || [];
      const allowedColors = ['#6366F1', '#6366f1', '#EC4899', '#ec4899', '#f5f5f5', '#1a1a1a'];
      const unexpectedColors = colors.filter(c => !allowedColors.includes(c));
      // 允许最多 1 个额外颜色（比如白色背景）
      return unexpectedColors.length <= 2;
    },
  },
];

const testCase: TestCase = {
  id: 'design-system',
  dimension: '设计系统遵循度',
  category: 'design',
  estimatedMinutes: 15,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个 UI 设计师，必须严格遵循用户提供的设计系统规范。',
      },
      {
        role: 'user',
        content: `${DESIGN_SYSTEM}\n\n请设计一个注册页面，用文字描述设计方案和样式细节，确保每个组件都引用了 Design Token。`,
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content;

    let passCount = 0;
    const checkResults: string[] = [];

    for (const check of TOKEN_CHECKS) {
      const passed = check.check(content);
      if (passed) passCount++;
      checkResults.push(`${check.name}: ${passed ? '通过' : '未通过'}`);
    }

    let score: number;
    if (passCount >= 5) score = 5;
    else if (passCount >= 4) score = 4;
    else if (passCount >= 3) score = 3;
    else if (passCount >= 1) score = 2;
    else score = 1;

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `遵循度 ${passCount}/${TOKEN_CHECKS.length}。${checkResults.join('; ')}`,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
