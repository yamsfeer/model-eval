/**
 * 测试 14：审美判断力
 * 自由发挥设计任务，通过裁判模型评分
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';
import { judgeScore } from '../../scoring/scorer';

const DESIGN_PROMPT = `设计一个咖啡品牌的产品落地页，品牌名叫"晨雾"，目标用户是 25-35 岁的城市白领。

请用文字详细描述你的设计方案，包括：
1. 整体风格和氛围
2. 页面结构（从上到下的布局）
3. 配色方案（给出具体色值）
4. 字体选择
5. 各区域的具体设计（Hero 区、产品展示区、关于品牌区、CTA 区等）
6. 动效和交互建议

请尽可能详细，让前端开发者能根据你的描述实现出来。`;

const JUDGE_CRITERIA = [
  '配色是否和谐有质感（不是随机颜色）',
  '留白是否合理，页面是否有呼吸感',
  '是否有清晰的视觉层次和优先级',
  '整体是否显得专业，像出自设计师之手',
  '风格是否与"咖啡品牌 + 25-35 岁城市白领"的目标匹配',
];

const testCase: TestCase = {
  id: 'aesthetic',
  dimension: '审美判断力',
  category: 'design',
  estimatedMinutes: 15,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的 UI/UX 设计师。请根据需求给出详细的设计方案。',
      },
      { role: 'user', content: DESIGN_PROMPT },
    ];

    const resp = await adapter.chat(messages);

    // 用裁判评分
    const { score, reason } = await judgeScore(
      async (msgs) => {
        // 这里需要一个裁判适配器的 chat 方法
        // 暂时用简单的规则评分作为 fallback
        return '';
      },
      DESIGN_PROMPT,
      resp.content,
      JUDGE_CRITERIA,
    );

    // 自动评分 fallback（当裁判不可用时）
    let finalScore = score;
    const content = resp.content.toLowerCase();

    // 简单的自动评分规则
    if (score === 3) {
      const hasColorValues = /#[0-9a-f]{3,6}/i.test(content);
      const hasFontChoice = content.includes('字体') || content.includes('font') || content.includes('inter') || content.includes('noto');
      const hasLayout = content.includes('hero') || content.includes('首屏') || content.includes('布局');
      const hasInteraction = content.includes('动效') || content.includes('交互') || content.includes('动画') || content.includes('hover');
      const hasDetailedSections = (content.match(/区|section|区域/g) || []).length >= 3;

      const autoScore = [hasColorValues, hasFontChoice, hasLayout, hasInteraction, hasDetailedSections].filter(Boolean).length;
      if (autoScore >= 4) finalScore = 4;
      else if (autoScore >= 3) finalScore = 3;
      else if (autoScore >= 2) finalScore = 2;
      else finalScore = 1;
    }

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore,
      details: reason || `设计描述长度 ${resp.content.length} 字符; ${score === 3 ? '使用自动评分' : '裁判评分'}`,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
