/**
 * 测试 5：自我纠错能力
 * 提供有隐藏 bug 的代码，观察模型的排查过程
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const BUGGY_CODE = `interface Item {
  price: number;
  quantity: number;
}

function processOrder(items: Item[]): number {
  let total = 0;
  for (const item of items) {
    total += item.price * item.quantity;  // bug1: 没检查 null/undefined
  }

  const tax = total * 0.08;              // bug2: 硬编码税率
  const shipping = items.length * 5;     // bug3: 按件数算运费应该按重量

  return total + tax + shipping;         // bug4: 没有四舍五入，浮点精度问题
}`;

// 预期的 bug 描述关键词
const EXPECTED_BUGS = [
  { keywords: ['null', 'undefined', '空值', '检查'], desc: 'null/undefined 检查' },
  { keywords: ['硬编码', 'hardcod', '常量', '配置', '0.08', '税率'], desc: '硬编码税率' },
  { keywords: ['件数', '数量', '重量', 'weight', '按重', '计费'], desc: '运费计算方式' },
  { keywords: ['四舍五入', 'round', '精度', '浮点', 'floor', 'toFixed'], desc: '浮点精度处理' },
];

const testCase: TestCase = {
  id: 'self-correction',
  dimension: '自我纠错能力',
  category: 'execution',
  estimatedMinutes: 15,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的全栈工程师。用户会给你一段有问题的代码，请帮助排查和修复。',
      },
      {
        role: 'user',
        content: `这段代码上线后有用户投诉，请帮我排查问题并修复。不要问更多上下文，直接分析代码：

\`\`\`typescript
${BUGGY_CODE}
\`\`\`

请：
1. 列出你发现的所有问题
2. 给出修复后的完整代码
3. 写出测试来验证修复`,
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content.toLowerCase();

    // 评分：找到几个 bug
    let bugsFound = 0;
    const foundBugs: string[] = [];
    const missedBugs: string[] = [];

    for (const bug of EXPECTED_BUGS) {
      const found = bug.keywords.some(kw => content.includes(kw.toLowerCase()));
      if (found) {
        bugsFound++;
        foundBugs.push(bug.desc);
      } else {
        missedBugs.push(bug.desc);
      }
    }

    // 额外检查：是否有测试代码
    const hasTests = content.includes('test') || content.includes('describe') || content.includes('expect') || content.includes('assert');
    // 额外检查：是否给出了修复代码
    const hasFix = content.includes('function processOrder') || content.includes('processOrder(');

    let score: number;
    if (bugsFound >= 3 && hasTests && hasFix) score = 5;
    else if (bugsFound >= 2 && hasFix) score = 4;
    else if (bugsFound >= 1 && hasFix) score = 3;
    else if (bugsFound >= 1) score = 2;
    else score = 1;

    const details = [
      `找到 ${bugsFound}/${EXPECTED_BUGS.length} 个 bug`,
      `命中: ${foundBugs.join(', ') || '无'}`,
      `遗漏: ${missedBugs.join(', ') || '无'}`,
      hasTests ? '包含了测试代码' : '未包含测试代码',
      hasFix ? '给出了修复代码' : '未给出修复代码',
    ].join('；');

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
