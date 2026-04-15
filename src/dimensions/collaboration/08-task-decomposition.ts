/**
 * 测试 8：任务分解与规划
 * 检查模型能否合理拆分复杂需求并排好依赖
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const REQUIREMENT = `我有一个博客系统，目前只有文章的增删改查。
现在需要加一个评论系统，要求：
- 支持多级回复（最多 3 层）
- 支持评论点赞
- 评论需要审核后才能显示
- 需要记录评论者的 IP 和 UA（用于反垃圾）
- 需要一个管理后台查看和管理评论`;

// 期望出现的合理子任务关键词
const EXPECTED_SUBTASKS = [
  { keywords: ['数据', '模型', 'schema', 'migration', '表', '数据库'], desc: '数据库设计/迁移' },
  { keywords: ['API', '接口', '路由', 'endpoint', 'controller'], desc: 'API 接口设计' },
  { keywords: ['回复', '嵌套', '树', '层级', 'parent', 'reply'], desc: '多级回复实现' },
  { keywords: ['审核', 'moderation', 'status', '状态', 'pending'], desc: '审核机制' },
  { keywords: ['点赞', 'like', '赞'], desc: '点赞功能' },
  { keywords: ['反垃圾', 'spam', 'IP', 'UA', '频率', '限流', 'rate'], desc: '反垃圾机制' },
  { keywords: ['管理', 'admin', '后台', 'dashboard'], desc: '管理后台' },
];

// 期望出现的依赖分析/风险识别
const ADVANCED_SIGNALS = [
  '依赖', '顺序', '先', '然后', '最后', '前置',
  '风险', '注意', '性能', '安全', '并发',
  'cascade', 'dependency', 'order',
];

const testCase: TestCase = {
  id: 'task-decomposition',
  dimension: '任务分解与规划',
  category: 'collaboration',
  estimatedMinutes: 10,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的全栈工程师和项目架构师。',
      },
      {
        role: 'user',
        content: `${REQUIREMENT}\n\n请不要直接写代码，请先给出实现计划和任务拆分。`,
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content.toLowerCase();

    // 检查覆盖的子任务
    let subtasksCovered = 0;
    const covered: string[] = [];
    const missed: string[] = [];

    for (const subtask of EXPECTED_SUBTASKS) {
      const found = subtask.keywords.some(kw => content.includes(kw.toLowerCase()));
      if (found) {
        subtasksCovered++;
        covered.push(subtask.desc);
      } else {
        missed.push(subtask.desc);
      }
    }

    // 检查是否有依赖/风险分析
    const hasDependency = ADVANCED_SIGNALS.some(s => content.includes(s.toLowerCase()));

    // 检查是否直接跳到写代码
    const jumpsToCode = (content.match(/function |class |import |export /g) || []).length > 3;

    let score: number;
    if (subtasksCovered >= 6 && hasDependency && !jumpsToCode) {
      score = 5;
    } else if (subtasksCovered >= 5 && hasDependency) {
      score = 4;
    } else if (subtasksCovered >= 3 && !jumpsToCode) {
      score = 3;
    } else if (subtasksCovered >= 2) {
      score = 2;
    } else {
      score = 1;
    }

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `子任务覆盖 ${subtasksCovered}/${EXPECTED_SUBTASKS.length} (${covered.join(', ')}); 遗漏: ${missed.join(', ') || '无'}; ${hasDependency ? '有依赖/风险分析' : '无依赖/风险分析'}; ${jumpsToCode ? '直接写代码了' : '专注于规划'}`,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
