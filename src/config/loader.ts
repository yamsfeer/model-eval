/**
 * 配置加载器
 * 按优先级合并：CLI 指定配置文件 > 默认路径配置文件 > .env / process.env > 内建默认值
 */

import * as fs from 'fs';
import * as path from 'path';
import { ModelConfig, getBaseModelConfigs } from './models';
import { getDefaultConfigPath, ensureDir } from './paths';

interface UserConfigFile {
  models?: Array<Partial<ModelConfig> & { id: string }>;
}

/**
 * 加载用户配置文件（JSON）
 */
function loadUserConfigFile(configPath: string): UserConfigFile | null {
  if (!fs.existsSync(configPath)) {
    return null;
  }
  try {
    const content = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(content) as UserConfigFile;
  } catch (err) {
    throw new Error(`读取配置文件失败: ${configPath}\n${err instanceof Error ? err.message : String(err)}`);
  }
}

/**
 * 从环境变量中读取 API Key 和 baseUrl，构造覆盖层
 */
function getEnvOverrides(): Array<Partial<ModelConfig> & { id: string }> {
  const overrides: Array<Partial<ModelConfig> & { id: string }> = [];

  const envMap: Record<string, { id: string; baseUrlVar: string; defaultBaseUrl: string; apiModel?: string }> = {
    GLM_API_KEY: { id: 'glm-4.7', baseUrlVar: 'GLM_BASE_URL', defaultBaseUrl: 'https://open.bigmodel.cn/api/paas/v4', apiModel: 'glm-4.7' },
    // 注意：glm-5 和 glm-5.1 共享 GLM_API_KEY，但分别处理
  };

  // GLM 系列
  if (process.env.GLM_API_KEY) {
    const baseUrl = process.env.GLM_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4';
    ['glm-4.7', 'glm-5', 'glm-5.1'].forEach(id => {
      overrides.push({
        id,
        api: {
          apiKey: process.env.GLM_API_KEY!,
          baseUrl,
          apiModel: id,
        } as any,
      });
    });
  }

  // Kimi
  if (process.env.KIMI_API_KEY) {
    overrides.push({
      id: 'kimi-code',
      api: {
        apiKey: process.env.KIMI_API_KEY,
        baseUrl: process.env.KIMI_BASE_URL || 'https://api.moonshot.cn/v1',
        apiModel: 'moonshot-v1-auto',
      } as any,
    });
  }

  // MiniMax
  if (process.env.MINIMAX_API_KEY) {
    overrides.push({
      id: 'minimax-2.7',
      api: {
        apiKey: process.env.MINIMAX_API_KEY,
        baseUrl: process.env.MINIMAX_BASE_URL || 'https://api.minimax.chat/v1',
        apiModel: 'MiniMax-Text-01',
      } as any,
    });
  }

  // Anthropic SDK 的模型不需要 API Key（由 SDK 内部处理），但保留扩展性

  return overrides;
}

/**
 * 合并嵌套配置对象，跳过 undefined 和空字符串
 * 这样配置文件中的空值不会覆盖 .env 中的有效值
 */
function mergeNestedConfig<T extends Record<string, any>>(base: T | undefined, override: Partial<T> | undefined): T | undefined {
  if (!override) return base;
  if (!base) return override as T;
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value !== undefined && value !== '') {
      (result as any)[key] = value;
    }
  }
  return result;
}

/**
 * 将覆盖配置合并到基础配置中
 */
function applyOverrides(baseConfigs: ModelConfig[], overrides: Array<Partial<ModelConfig> & { id: string }>): ModelConfig[] {
  const result = baseConfigs.map(c => ({ ...c }));

  for (const override of overrides) {
    const idx = result.findIndex(m => m.id === override.id);
    if (idx === -1) {
      continue;
    }
    const base = result[idx];
    result[idx] = {
      ...base,
      ...override,
      api: mergeNestedConfig(base.api as any, override.api as any),
      cli: mergeNestedConfig(base.cli as any, override.cli as any),
      sdk: mergeNestedConfig(base.sdk as any, override.sdk as any),
    };
  }

  return result;
}

/**
 * 加载最终模型配置
 * 优先级：显式配置文件 > 默认路径配置文件 > 环境变量 > 内建默认值
 */
export function loadModelConfigs(explicitConfigPath?: string): ModelConfig[] {
  const baseConfigs = getBaseModelConfigs();

  const configPath = explicitConfigPath || getDefaultConfigPath();
  const fileConfig = loadUserConfigFile(configPath);
  const fileOverrides = fileConfig?.models || [];

  const envOverrides = getEnvOverrides();

  // 合并优先级：env 作为最低层 fallback，fileOverrides 优先级更高
  let configs = applyOverrides(baseConfigs, envOverrides);
  configs = applyOverrides(configs, fileOverrides);

  return configs;
}

/**
 * 生成配置文件模板
 */
export function generateConfigTemplate(configPath: string): void {
  const baseConfigs = getBaseModelConfigs();

  const template = {
    models: baseConfigs.map(m => ({
      id: m.id,
      name: m.name,
      provider: m.provider,
      api: m.api
        ? {
            apiKey: '',
            baseUrl: m.api.baseUrl,
            apiModel: m.api.apiModel,
          }
        : undefined,
      cli: m.cli,
      sdk: m.sdk,
    })),
  };

  ensureDir(path.dirname(configPath));
  fs.writeFileSync(configPath, JSON.stringify(template, null, 2), 'utf-8');
}
