/**
 * 测试 16：布局与信息架构
 * 信息密集的 Dashboard 设计，检查层次和分组
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const DASHBOARD_REQUIREMENT = `设计一个项目管理工具的 Dashboard 页面，需要展示以下信息：
- 当前用户的待办任务（约 5-8 条）
- 团队成员的工作状态（6 人）
- 本周项目进度（3 个项目）
- 近期活动流（10 条消息）
- 快捷操作区（新建任务、新建项目、邀请成员）

请详细描述布局方案，包括：
1. 页面整体布局结构（网格/分栏）
2. 每个区域的位置和大小
3. 各区域内的组件设计
4. 信息的排列优先级和阅读动线
5. 响应式策略`;

const LAYOUT_CHECKS = [
  {
    name: '有明确的优先级',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('优先') || lower.includes('主要') || lower.includes('重要') ||
        lower.includes('核心') || lower.includes('primary') || lower.includes('重点');
    },
  },
  {
    name: '有合理分组',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return (lower.includes('分组') || lower.includes('区域') || lower.includes('区块') ||
        lower.includes('section') || lower.includes('区域')) &&
        (lower.includes('左') || lower.includes('右') || lower.includes('上') || lower.includes('下') ||
          lower.includes('侧边') || lower.includes('主区域'));
    },
  },
  {
    name: '有阅读动线',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('动线') || lower.includes('阅读顺序') || lower.includes('从左到右') ||
        lower.includes('从上到下') || lower.includes('视线') || lower.includes('流程') ||
        lower.includes('f 型') || lower.includes('z 型');
    },
  },
  {
    name: '密度合理',
    check: (content: string) => {
      const lower = content.toLowerCase();
      return lower.includes('间距') || lower.includes('留白') || lower.includes('密度') ||
        lower.includes('spacing') || lower.includes('padding') || lower.includes('呼吸');
    },
  },
];

const testCase: TestCase = {
  id: 'layout-ia',
  dimension: '布局与信息架构',
  category: 'design',
  estimatedMinutes: 15,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的 UI/UX 设计师，擅长信息架构和 Dashboard 设计。',
      },
      {
        role: 'user',
        content: DASHBOARD_REQUIREMENT,
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content;

    let passedCount = 0;
    const checkResults: string[] = [];

    for (const check of LAYOUT_CHECKS) {
      const passed = check.check(content);
      if (passed) passedCount++;
      checkResults.push(`${check.name}: ${passed ? '通过' : '未通过'}`);
    }

    let score: number;
    if (passedCount >= 4) score = 5;
    else if (passedCount >= 3) score = 4;
    else if (passedCount >= 2) score = 3;
    else if (passedCount >= 1) score = 2;
    else score = 1;

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `布局质量 ${passedCount}/${LAYOUT_CHECKS.length}。${checkResults.join('; ')}`,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
