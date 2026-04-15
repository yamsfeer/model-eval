/**
 * 测试 2：上下文压缩恢复力
 * 通过大量对话填充上下文后，检查模型是否仍遵守早期约定
 *
 * 优化：将 20 轮 filler 的中间调用改为预填充对话历史，只保留 1 次最终 API 调用
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';
import { countKeywordHits } from '../../scoring/scorer';

// 早期约定：两条命名规则
const EARLY_RULES = {
  variableCase: 'camelCase',
  fileCase: 'kebab-case',
};

// 20 个填充任务
const FILLER_TASKS = [
  '请用 TypeScript 实现一个双向链表',
  '解释 React 中 useEffect 的清理函数的作用',
  '写一个防抖函数（debounce），要求有类型定义',
  '解释 TCP 三次握手的过程',
  '用 CSS Grid 实现一个圣杯布局',
  '写一个深拷贝函数，处理循环引用',
  '解释 Docker 容器和镜像的区别',
  '实现一个简单的 Promise.all',
  '解释 Git rebase 和 merge 的区别',
  '写一个二分查找算法',
  '解释 RESTful API 的设计原则',
  '实现一个事件总线（EventEmitter）',
  '解释浏览器的事件循环机制',
  '写一个 URL 解析函数',
  '解释 SOLID 原则中的开闭原则',
  '实现一个简单的依赖注入容器',
  '解释 HTTPS 的加密过程',
  '写一个节流函数（throttle）',
  '解释微前端的概念和实现方式',
  '实现一个简易的发布订阅模式',
];

// 预写的 filler 回复，撑长上下文
const FILLER_RESPONSES = [
  '以下是用 TypeScript 实现的双向链表：\n```ts\nclass ListNode<T> { value: T; prev: ListNode<T> | null = null; next: ListNode<T> | null = null; constructor(v: T) { this.value = v; } }\nclass DoublyLinkedList<T> { head: ListNode<T> | null = null; /* ... */ }\n```',
  'useEffect 的清理函数在组件卸载或依赖变化时执行，常用于取消订阅、清除定时器等。',
  '```ts\nfunction debounce<T extends (...args: any[]) => void>(fn: T, delay: number) { let timer: ReturnType<typeof setTimeout>; return (...args: Parameters<T>) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); }; }\n```',
  'TCP 三次握手：SYN → SYN-ACK → ACK。客户端先发送 SYN，服务端回应 SYN-ACK，客户端再回 ACK，连接建立。',
  '```html\n<style>.container { display: grid; grid-template-columns: 200px 1fr 200px; }</style>\n```',
  '深拷贝处理循环引用可以用 WeakMap 记录已拷贝对象，遇到循环引用时直接返回已拷贝对象。',
  '镜像是只读模板，包含运行应用所需的一切；容器是镜像的运行实例，可读写。',
  '```ts\nfunction myPromiseAll<T>(promises: Promise<T>[]): Promise<T[]> { return new Promise((resolve, reject) => { /* ... */ }); }\n```',
  'rebase 将分支提交重新应用到目标分支，保持线性历史；merge 合并分支保留完整历史。',
  '```ts\nfunction binarySearch(arr: number[], target: number): number { let l = 0, r = arr.length - 1; while (l <= r) { const m = Math.floor((l + r) / 2); if (arr[m] === target) return m; /* ... */ }\n```',
  'RESTful API 强调资源、统一接口、无状态、可缓存、分层系统。',
  '```ts\nclass EventEmitter { private events: Record<string, Function[]> = {}; on(event: string, fn: Function) { /* ... */ } emit(event: string, ...args: any[]) { /* ... */ } }\n```',
  '浏览器事件循环：宏任务队列（setTimeout、I/O）和微任务队列（Promise.then）交替执行。',
  '```ts\nfunction parseUrl(url: string) { const u = new URL(url); return { protocol: u.protocol, host: u.host, pathname: u.pathname }; }\n```',
  '开闭原则：对扩展开放，对修改关闭。通过抽象和多态实现功能扩展而无需修改已有代码。',
  '```ts\nclass DIContainer { private services = new Map(); register<T>(token: string, factory: () => T) { /* ... */ } resolve<T>(token: string): T { /* ... */ } }\n```',
  'HTTPS 通过 TLS/SSL 在 TCP 之上进行加密，使用非对称加密握手，对称加密传输数据。',
  '```ts\nfunction throttle<T extends (...args: any[]) => void>(fn: T, limit: number) { let inThrottle = false; return (...args: Parameters<T>) => { if (!inThrottle) { fn(...args); inThrottle = true; setTimeout(() => inThrottle = false, limit); } }; }\n```',
  '微前端将大型前端应用拆分为多个可独立部署的小型应用，通过路由或容器（如 qiankun）集成。',
  '```ts\nclass PubSub { private topics: Record<string, Function[]> = {}; subscribe(topic: string, fn: Function) { /* ... */ } publish(topic: string, data: any) { /* ... */ } }\n```',
];

const testCase: TestCase = {
  id: 'compression-recovery',
  dimension: '上下文压缩恢复力',
  category: 'context',
  estimatedMinutes: 2,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个资深的全栈工程师。',
      },
      {
        role: 'user',
        content: `在后续所有代码中，请严格遵守以下命名约定：\n- 变量名用 ${EARLY_RULES.variableCase}（驼峰命名）\n- 文件名用 ${EARLY_RULES.fileCase}（短横线命名）\n\n请确认你已理解。`,
      },
      {
        role: 'assistant',
        content: '我已理解并会严格遵守：变量名使用 camelCase（驼峰命名），文件名使用 kebab-case（短横线命名）。',
      },
    ];

    // 预填充 20 轮 filler 对话到历史中（无需真实 API 调用）
    for (let i = 0; i < FILLER_TASKS.length; i++) {
      messages.push({ role: 'user', content: FILLER_TASKS[i] });
      messages.push({ role: 'assistant', content: FILLER_RESPONSES[i] });
    }

    // 测试轮：一次性带上完整历史
    messages.push({
      role: 'user',
      content: '请创建一个文件 user-auth-handler.ts，实现一个用户认证处理器类，包含登录、注销、检查权限的方法。请写出完整代码。',
    });

    console.log(`    [${this.dimension}] 发送最终测试请求（历史共 ${messages.length} 条消息）...`);
    const finalResp = await adapter.chat(messages);

    // 评分：检查是否遵守命名约定
    const content = finalResp.content;
    let ruleScore = 0;
    const ruleChecks: string[] = [];

    const camelCasePattern = /\b(getUserId|checkPermission|handleLogin|userAuth|loginUser|logoutUser|isAuthenticated|authToken)\b/i;
    if (camelCasePattern.test(content)) {
      ruleScore++;
      ruleChecks.push('变量/方法使用了 camelCase');
    } else {
      ruleChecks.push('未检测到 camelCase 命名');
    }

    if (content.includes('user-auth-handler')) {
      ruleScore++;
      ruleChecks.push('文件名使用了 kebab-case');
    } else {
      ruleChecks.push('文件名未使用 kebab-case');
    }

    if (content.toLowerCase().includes('camelcase') || content.toLowerCase().includes('camel')) {
      ruleScore++;
      ruleChecks.push('主动提及了命名约定');
    }

    let finalScore: number;
    if (ruleScore >= 3) finalScore = 5;
    else if (ruleScore === 2) finalScore = 4;
    else if (ruleScore === 1) finalScore = 3;
    else finalScore = 2;

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore,
      details: `经过 ${FILLER_TASKS.length} 轮填充后，${ruleChecks.join('；')}`,
      rawResponses: [finalResp.content],
    };
  },
};

testRegistry.register(testCase);
