/**
 * SDK 适配器 - 通过 Claude Agent SDK 启动真实 Agent 会话
 *
 * 与 API 适配器不同，SDK 适配器会启动一个完整的 agent 会话，
 * 包含系统提示词、工具调用能力等，模拟真实使用场景。
 * 适用于测试 Claude 系列模型在 Agent 环境下的表现。
 */

import { ChatMessage, ModelAdapter, AdapterResponse } from './adapter';

export interface SdkAdapterConfig {
  modelId: string;
  /** SDK 使用的模型名称，默认 claude-sonnet-4-6 */
  model?: string;
  /** Agent 权限模式，默认 acceptEdits */
  permissionMode?: 'acceptEdits' | 'bypassPermissions' | 'plan' | 'default' | 'dontAsk';
  /** Agent 工作目录 */
  cwd?: string;
  /** 单次查询最大轮次，默认 10 */
  maxTurns?: number;
  /** 允许使用的工具列表 */
  allowedTools?: string[];
  /** 超时时间（毫秒），默认 180000 */
  timeout?: number;
}

/** 从 BetaMessage.content 数组中提取文本 */
function extractTextFromContent(content: any): string {
  if (!content) return '';
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((block: any) => block.type === 'text' && block.text)
      .map((block: any) => block.text)
      .join('\n');
  }
  return '';
}

export class SdkAdapter implements ModelAdapter {
  readonly modelId: string;
  private model: string;
  private permissionMode: string;
  private cwd?: string;
  private maxTurns: number;
  private allowedTools?: string[];
  private timeout: number;

  // 会话状态（跨 chat() 调用保持）
  private sessionId: string | null = null;
  private systemPrompt: string | null = null;
  private consumedUserMsgs = 0;

  constructor(config: SdkAdapterConfig) {
    this.modelId = config.modelId;
    this.model = config.model || 'claude-sonnet-4-6';
    this.permissionMode = config.permissionMode || 'acceptEdits';
    this.cwd = config.cwd;
    this.maxTurns = config.maxTurns || 10;
    this.allowedTools = config.allowedTools;
    this.timeout = config.timeout || 180_000;
  }

  async chat(messages: ChatMessage[]): Promise<AdapterResponse> {
    const hasAssistantMsg = messages.some(m => m.role === 'assistant');

    // 检测新对话：已有会话但消息中没有 assistant 消息 → 说明是新的测试场景
    if (this.sessionId && !hasAssistantMsg) {
      this.reset();
    }

    const systemMsg = messages.find(m => m.role === 'system');
    const userMsgs = messages.filter(m => m.role === 'user');

    if (!this.sessionId) {
      // 创建新会话
      this.systemPrompt = systemMsg?.content || null;
      const firstUserMsg = userMsgs[0];
      if (!firstUserMsg) throw new Error('没有 user 消息');
      this.consumedUserMsgs = 1;
      return this.startSession(firstUserMsg.content);
    } else {
      // 继续会话 - 只发送新增的 user 消息
      const newUserMsgs = userMsgs.slice(this.consumedUserMsgs);
      this.consumedUserMsgs = userMsgs.length;

      if (newUserMsgs.length === 0) {
        throw new Error('没有新的 user 消息');
      }

      // 发送最新一条新消息
      const prompt = newUserMsgs[newUserMsgs.length - 1].content;
      return this.resumeSession(prompt);
    }
  }

  /** 重置会话状态（在不同测试之间自动调用） */
  reset(): void {
    this.sessionId = null;
    this.systemPrompt = null;
    this.consumedUserMsgs = 0;
  }

  private async startSession(prompt: string): Promise<AdapterResponse> {
    // 延迟加载 SDK
    const { query } = await import('@anthropic-ai/claude-agent-sdk');

    const options: Record<string, any> = {
      model: this.model,
      permissionMode: this.permissionMode,
      maxTurns: this.maxTurns,
    };
    if (this.systemPrompt) options.systemPrompt = this.systemPrompt;
    if (this.cwd) options.cwd = this.cwd;
    if (this.allowedTools) options.allowedTools = this.allowedTools;

    return this.executeQuery(query, prompt, options);
  }

  private async resumeSession(prompt: string): Promise<AdapterResponse> {
    const { query } = await import('@anthropic-ai/claude-agent-sdk');

    const options: Record<string, any> = {
      resume: this.sessionId,
      permissionMode: this.permissionMode,
      maxTurns: this.maxTurns,
    };
    if (this.allowedTools) options.allowedTools = this.allowedTools;

    return this.executeQuery(query, prompt, options);
  }

  private async executeQuery(
    queryFn: any,
    prompt: string,
    options: Record<string, any>,
  ): Promise<AdapterResponse> {
    let resultText = '';
    let assistantText = '';
    let capturedSessionId: string | null = null;

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error(`SDK 查询超时 (${this.timeout}ms)`)),
        this.timeout,
      );
    });

    // SDK 签名: query({ prompt, options? })
    const q = queryFn({ prompt, options });

    const queryPromise = (async () => {
      for await (const message of q) {
        if (message.type === 'assistant') {
          // SDKAssistantMessage.message 是 BetaMessage，其 content 是内容块数组
          assistantText += extractTextFromContent(message.message?.content);
          if (message.session_id) capturedSessionId = message.session_id;
        } else if (message.type === 'result' && message.subtype === 'success') {
          resultText = message.result || '';
          if (message.session_id) capturedSessionId = message.session_id;
        } else if (message.type === 'result' && message.subtype === 'error') {
          const errMsg = message.error || 'SDK 返回错误';
          throw new Error(`SDK 错误: ${errMsg}`);
        }
      }
    })();

    await Promise.race([queryPromise, timeoutPromise]);

    if (capturedSessionId) {
      this.sessionId = capturedSessionId;
    }

    return {
      content: resultText || assistantText,
    };
  }
}
