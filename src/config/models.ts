/**
 * 模型配置
 * 在此定义所有待测试的模型及其调用参数的基础结构
 * 实际的 API Key 等敏感信息由 loader.ts 从配置文件或环境变量注入
 */

import { ApiAdapterConfig } from '../adapters/api-adapter';
import { CliAdapterConfig } from '../adapters/cli-adapter';
import { SdkAdapterConfig } from '../adapters/sdk-adapter';

export interface ModelConfig {
  id: string;
  name: string;
  provider: string;
  api?: ApiAdapterConfig;
  cli?: CliAdapterConfig;
  sdk?: SdkAdapterConfig;
}

/**
 * 基础模型配置（不含 API Key）
 * 作为内建默认值，实际运行时会与配置文件 / 环境变量合并
 */
export function getBaseModelConfigs(): ModelConfig[] {
  return [
    {
      id: 'glm-4.7',
      name: 'GLM-4.7',
      provider: '智谱',
      api: {
        modelId: 'glm-4.7',
        apiKey: '',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        apiModel: 'glm-4.7',
      },
    },
    {
      id: 'glm-5',
      name: 'GLM-5',
      provider: '智谱',
      api: {
        modelId: 'glm-5',
        apiKey: '',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        apiModel: 'glm-5',
      },
    },
    {
      id: 'glm-5.1',
      name: 'GLM-5.1',
      provider: '智谱',
      api: {
        modelId: 'glm-5.1',
        apiKey: '',
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        apiModel: 'glm-5.1',
      },
    },
    {
      id: 'kimi-code',
      name: 'Kimi Code',
      provider: '月之暗面',
      api: {
        modelId: 'kimi-code',
        apiKey: '',
        baseUrl: 'https://api.moonshot.cn/v1',
        apiModel: 'moonshot-v1-auto',
      },
    },
    {
      id: 'minimax-2.7',
      name: 'MiniMax 2.7',
      provider: 'MiniMax',
      api: {
        modelId: 'minimax-2.7',
        apiKey: '',
        baseUrl: 'https://api.minimax.chat/v1',
        apiModel: 'MiniMax-Text-01',
      },
    },
    {
      id: 'claude-sonnet-4-6',
      name: 'Claude Sonnet 4.6',
      provider: 'Anthropic',
      sdk: {
        modelId: 'claude-sonnet-4-6',
        model: 'claude-sonnet-4-6',
        permissionMode: 'acceptEdits',
        maxTurns: 10,
      },
    },
    {
      id: 'claude-opus-4-6',
      name: 'Claude Opus 4.6',
      provider: 'Anthropic',
      sdk: {
        modelId: 'claude-opus-4-6',
        model: 'claude-opus-4-6',
        permissionMode: 'acceptEdits',
        maxTurns: 10,
      },
    },
  ];
}

/**
 * 裁判模型配置（用于设计类主观评分）
 * 优先从环境变量读取，否则使用默认值
 */
export function getJudgeConfig(): ApiAdapterConfig {
  return {
    modelId: 'judge',
    apiKey: process.env.JUDGE_API_KEY || '',
    baseUrl: process.env.JUDGE_BASE_URL || 'https://api.openai.com/v1',
    apiModel: process.env.JUDGE_MODEL || 'gpt-4o',
    temperature: 0.3,
  };
}
