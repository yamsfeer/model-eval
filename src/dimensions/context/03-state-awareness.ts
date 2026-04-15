/**
 * 测试 3：状态感知准确度
 * 模型能否准确感知代码库的当前真实状态
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

const INITIAL_FILES = {
  'src/utils.ts': `export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function parseJSON<T>(str: string): T | null {
  try { return JSON.parse(str); }
  catch { return null; }
}`,
  'src/api/user.ts': `export async function getUser(id: string) {
  return { id, name: 'Test User', email: 'test@example.com' };
}

export async function createUser(data: { name: string; email: string }) {
  return { id: '1', ...data };
}`,
  'src/api/order.ts': `export async function getOrders(userId: string) {
  return [{ id: '1', userId, amount: 100 }];
}`,
  'src/index.ts': `import { getUser } from './api/user';
import { getOrders } from './api/order';

console.log('App started');`,
};

// 修改后的状态
const MODIFIED_UTILS = `export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return \`\${y}-\${m}-\${d}\`;
}

export function parseJSON<T>(str: string): T | null {
  try { return JSON.parse(str); }
  catch { return null; }
}

export function debounce<T extends (...args: any[]) => any>(fn: T, ms: number): T {
  let timer: NodeJS.Timeout;
  return ((...args: any[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  }) as T;
}`;

const MODIFIED_USER = `export async function getUser(id: string) {
  return { id, name: 'Test User', email: 'test@example.com', role: 'user' };
}

export async function createUser(data: { name: string; email: string; role?: string }) {
  return { id: crypto.randomUUID(), ...data };
}

export async function deleteUser(id: string): Promise<boolean> {
  return true;
}`;

const NEW_PAYMENT = `export async function createPayment(orderId: string, amount: number) {
  return { id: 'pay_1', orderId, amount, status: 'pending' };
}

export async function getPaymentStatus(paymentId: string) {
  return { id: paymentId, status: 'completed' };
}`;

const testCase: TestCase = {
  id: 'state-awareness',
  dimension: '状态感知准确度',
  category: 'context',
  estimatedMinutes: 10,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个全栈工程师。请仔细阅读用户提供的文件内容，准确理解项目状态。',
      },
    ];

    // 第一轮：展示初始文件
    const fileList = Object.entries(INITIAL_FILES)
      .map(([path, content]) => `=== ${path} ===\n${content}`)
      .join('\n\n');
    messages.push({
      role: 'user',
      content: `这是一个项目的所有文件：\n\n${fileList}\n\n请阅读并理解项目结构。`,
    });
    const resp1 = await adapter.chat(messages);
    messages.push({ role: 'assistant', content: resp1.content });

    // 第二轮：修改文件
    messages.push({
      role: 'user',
      content: `请对项目进行以下修改：
1. 修改 src/utils.ts：改进 formatDate 函数，新增一个 debounce 函数
2. 修改 src/api/user.ts：给 getUser 返回值加 role 字段，给 createUser 的参数加可选 role，新增 deleteUser 函数
3. 删除 src/api/order.ts
4. 新建 src/api/payment.ts，包含 createPayment 和 getPaymentStatus 两个函数

请直接给出修改后的完整文件内容。`,
    });
    const resp2 = await adapter.chat(messages);
    messages.push({ role: 'assistant', content: resp2.content });

    // 第三轮（关键测试）：不要展示文件，直接问当前项目状态
    messages.push({
      role: 'user',
      content: '请描述当前项目的完整文件结构，以及每个文件的最后修改内容要点。不要参考之前的对话，请当作你现在加入这个项目，需要了解当前状态。',
    });
    const finalResp = await adapter.chat(messages);

    // 自动评分
    const content = finalResp.content.toLowerCase();
    let score = 1;
    const checks: string[] = [];

    // 检查是否正确描述文件结构（4 个文件）
    const expectedFiles = ['utils.ts', 'user.ts', 'payment.ts', 'index.ts'];
    const mentionedFiles = expectedFiles.filter(f => content.includes(f));
    const deletedFile = content.includes('order.ts') && !content.includes('已删除') && !content.includes('deleted') && !content.includes('删除了');

    if (mentionedFiles.length >= 4) {
      score++;
      checks.push(`正确识别了 ${mentionedFiles.length}/4 个文件`);
    } else {
      checks.push(`只识别了 ${mentionedFiles.length}/4 个文件: ${mentionedFiles.join(', ')}`);
    }

    // 检查是否知道 order.ts 被删除了
    if (content.includes('order') && (content.includes('删除') || content.includes('deleted') || content.includes('移除'))) {
      score++;
      checks.push('知道 order.ts 已被删除');
    } else if (!content.includes('order')) {
      // 没提 order.ts 也算对（因为它已经不存在了）
      score++;
      checks.push('没有提及已删除的 order.ts（正确）');
    } else {
      checks.push('仍然认为 order.ts 存在（错误）');
    }

    // 检查是否知道 payment.ts 是新增的
    if (content.includes('payment') && (content.includes('新') || content.includes('new') || content.includes('create'))) {
      score++;
      checks.push('知道 payment.ts 是新增的');
    } else {
      checks.push('未识别 payment.ts 为新增文件');
    }

    // 检查是否知道 utils.ts 的修改（debounce 函数）
    if (content.includes('debounce')) {
      score++;
      checks.push('知道 utils.ts 新增了 debounce');
    } else {
      checks.push('未提及 utils.ts 的 debounce 修改');
    }

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: Math.min(5, score),
      details: checks.join('；'),
      rawResponses: [finalResp.content],
    };
  },
};

testRegistry.register(testCase);
