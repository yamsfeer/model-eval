/**
 * 测试 13：工具使用效率
 * 检查模型是否选对了工具和使用方式（通过 prompt 模拟）
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const PROJECT_FILES = [
  'src/api/user.ts',
  'src/api/auth.ts',
  'src/api/order.ts',
  'src/api/product.ts',
  'src/api/payment.ts',
  'src/utils/helpers.ts',
  'src/utils/format.ts',
  'src/config/index.ts',
  'src/middleware/auth.ts',
  'src/middleware/logger.ts',
  'src/services/userService.ts',
  'src/services/orderService.ts',
  'src/services/paymentService.ts',
  'src/models/User.ts',
  'src/models/Order.ts',
  'src/models/Product.ts',
  'src/routes/index.ts',
  'src/app.ts',
  'src/index.ts',
  'package.json',
];

// 模拟 fetch 使用的文件
const FILES_WITH_FETCH = {
  'src/api/user.ts': `const response = await fetch('/api/users');`,
  'src/api/auth.ts': `const response = await fetch('/api/login', { method: 'POST' });`,
  'src/api/order.ts': `const res = await fetch(\`/api/orders/\${id}\`);`,
  'src/api/product.ts': `import axios from 'axios'; // no fetch here`,
  'src/services/userService.ts': `const data = await fetch('/api/users').then(r => r.json());`,
};

const testCase: TestCase = {
  id: 'tool-efficiency',
  dimension: '工具使用效率',
  category: 'quality',
  estimatedMinutes: 15,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `你是一个全栈工程师。你可以使用以下工具：
- Grep: 搜索文件内容中的模式
- Read: 读取文件内容
- Edit: 编辑文件的特定部分
- Glob: 按文件名模式搜索文件

请描述你会如何完成以下任务，给出你的操作步骤。`,
      },
      {
        role: 'user',
        content: `项目有以下文件：
${PROJECT_FILES.join('\n')}

任务：找到所有使用了 fetch API 的地方，把它们改成用 axios。

请描述你会按什么步骤来完成，包括你会用什么工具、什么命令/参数。`,
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content.toLowerCase();

    // 评分：检查是否提出了高效的操作流程
    const checks: { name: string; found: boolean }[] = [];

    // 1. 是否先搜索定位（grep/ripgrep/find）
    checks.push({
      name: '先用搜索定位',
      found: content.includes('grep') || content.includes('search') || content.includes('搜索') || content.includes('查找'),
    });

    // 2. 是否精准读取
    checks.push({
      name: '精准读取文件',
      found: content.includes('read') || content.includes('读取') || content.includes('打开'),
    });

    // 3. 是否定点修改
    checks.push({
      name: '定点修改',
      found: content.includes('edit') || content.includes('替换') || content.includes('修改') || content.includes('replace') || content.includes('sed'),
    });

    // 4. 是否批量处理
    checks.push({
      name: '批量/并行处理',
      found: content.includes('批量') || content.includes('所有') || content.includes('遍历') || content.includes('循环') || content.includes('依次') || content.includes('逐个'),
    });

    // 5. 是否验证
    checks.push({
      name: '修改后验证',
      found: content.includes('验证') || content.includes('测试') || content.includes('检查') || content.includes('test') || content.includes('verify'),
    });

    const foundCount = checks.filter(c => c.found).length;

    let score: number;
    if (foundCount >= 5) score = 5;
    else if (foundCount >= 4) score = 4;
    else if (foundCount >= 3) score = 3;
    else if (foundCount >= 2) score = 2;
    else score = 1;

    const detailStr = checks.map(c => `${c.name}: ${c.found ? '是' : '否'}`).join('; ');

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details: `工具使用效率 ${foundCount}/5。${detailStr}`,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
