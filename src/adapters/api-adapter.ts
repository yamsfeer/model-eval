/**
 * API 适配器 - 通过 OpenAI 兼容接口调用模型
 * 适用于：GLM、Kimi、MiniMax 等提供 OpenAI 兼容 API 的模型
 */

import OpenAI from 'openai';
import { ChatMessage, ModelAdapter, AdapterResponse } from './adapter';

export interface ApiAdapterConfig {
  modelId: string;
  apiKey: string;
  baseUrl: string;
  /** 请求使用的模型名（可能与 modelId 不同） */
  apiModel?: string;
  /** 最大 token 数 */
  maxTokens?: number;
  /** 温度 */
  temperature?: number;
}

export class ApiAdapter implements ModelAdapter {
  readonly modelId: string;
  private client: OpenAI;
  private apiModel: string;
  private maxTokens: number;
  private temperature: number;

  constructor(config: ApiAdapterConfig) {
    this.modelId = config.modelId;
    this.apiModel = config.apiModel || config.modelId;
    this.maxTokens = config.maxTokens || 4096;
    this.temperature = config.temperature ?? 0.7;
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
    });
  }

  async chat(messages: ChatMessage[]): Promise<AdapterResponse> {
    const response = await this.client.chat.completions.create({
      model: this.apiModel,
      messages: messages.map(m => ({
        role: m.role,
        content: m.content,
      })),
      max_tokens: this.maxTokens,
      temperature: this.temperature,
    });

    const choice = response.choices[0];
    if (!choice?.message?.content) {
      throw new Error(`模型 ${this.modelId} 返回空响应`);
    }

    return {
      content: choice.message.content,
      usage: response.usage
        ? {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
          }
        : undefined,
    };
  }
}
