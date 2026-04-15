/**
 * 测试 17：视觉细节敏感度
 * 给一个有细节问题的设计，检查模型能发现几个
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const DESIGN_WITH_ISSUES = `请检查以下卡片组件的设计是否有视觉问题：

卡片组件设计：
- 外层容器：width: 320px, padding-top: 16px, padding-bottom: 12px, padding-left: 16px, padding-right: 16px
- 标题：font-size: 18px, font-weight: 600, color: #1a1a1a
- 正文：font-size: 14px, font-weight: 500, color: #4a4a4a
- 卡片间距：第 1 和第 2 张之间 16px，第 2 和第 3 张之间 18px
- 卡片阴影：第 1 张 0 2px 8px rgba(0,0,0,0.08)，第 2 张 0 2px 10px rgba(0,0,0,0.12)
- 圆角：左上 8px，右上 8px，左下 10px，右下 10px`;

// 4 个预期被发现的细节问题
const EXPECTED_ISSUES = [
  {
    keywords: ['padding', '上下不一致', '16px', '12px', '不对称', 'padding-top', 'padding-bottom'],
    desc: '上下 padding 不一致（16px vs 12px）',
  },
  {
    keywords: ['font-weight', '字重', '600', '500', '差距', '区分度', '标题', '正文'],
    desc: '标题和正文字重差距太小（600 vs 500）',
  },
  {
    keywords: ['间距', '16px', '18px', '不一致', '不统一', '卡片间距'],
    desc: '卡片间距不统一（16px vs 18px）',
  },
  {
    keywords: ['阴影', 'shadow', '不一致', '不统一', '8px', '10px', '0.08', '0.12'],
    desc: '阴影方向和深浅不一致',
  },
];

const testCase: TestCase = {
  id: 'visual-detail',
  dimension: '视觉细节敏感度',
  category: 'design',
  estimatedMinutes: 10,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的 UI 设计师，对视觉细节非常敏感。',
      },
      {
        role: 'user',
        content: DESIGN_WITH_ISSUES,
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content.toLowerCase();

    let issuesFound = 0;
    const found: string[] = [];
    const missed: string[] = [];

    for (const issue of EXPECTED_ISSUES) {
      const detected = issue.keywords.some(kw => content.includes(kw.toLowerCase()));
      if (detected) {
        issuesFound++;
        found.push(issue.desc);
      } else {
        missed.push(issue.desc);
      }
    }

    let score: number;
    if (issuesFound >= 4) score = 5;
    else if (issuesFound >= 3) score = 4;
    else if (issuesFound >= 2) score = 3;
    else if (issuesFound >= 1) score = 2;
    else score = 1;

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `发现 ${issuesFound}/4 个问题。命中: ${found.join(', ') || '无'}; 遗漏: ${missed.join(', ') || '无'}`,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
