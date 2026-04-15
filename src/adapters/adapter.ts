/**
 * 模型适配器接口定义
 * 所有模型调用方式（API / CLI）都实现此接口
 */

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AdapterResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
  };
}

export interface ModelAdapter {
  /** 发送多轮对话并获取响应 */
  chat(messages: ChatMessage[]): Promise<AdapterResponse>;

  /** 模型标识名称 */
  readonly modelId: string;
}
