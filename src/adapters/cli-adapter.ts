/**
 * CLI 适配器 - 通过子进程调用命令行工具
 * 适用于：claude-code CLI 或其他命令行 AI 工具
 */

import { spawn } from 'child_process';
import { ChatMessage, ModelAdapter, AdapterResponse } from './adapter';

export interface CliAdapterConfig {
  modelId: string;
  /** CLI 命令，例如 "claude" 或 "kimi" */
  command: string;
  /** 命令参数模板，{prompt} 会被替换为实际 prompt */
  argsTemplate: string[];
  /** 超时时间（毫秒） */
  timeout?: number;
}

export class CliAdapter implements ModelAdapter {
  readonly modelId: string;
  private command: string;
  private argsTemplate: string[];
  private timeout: number;

  constructor(config: CliAdapterConfig) {
    this.modelId = config.modelId;
    this.command = config.command;
    this.argsTemplate = config.argsTemplate;
    this.timeout = config.timeout || 120_000;
  }

  async chat(messages: ChatMessage[]): Promise<AdapterResponse> {
    // 将多轮对话拼接为单个 prompt
    const prompt = messages
      .map(m => {
        if (m.role === 'system') return `[System]: ${m.content}`;
        if (m.role === 'user') return `[User]: ${m.content}`;
        return `[Assistant]: ${m.content}`;
      })
      .join('\n\n');

    const args = this.argsTemplate.map(arg =>
      arg === '{prompt}' ? prompt : arg
    );

    return new Promise((resolve, reject) => {
      const proc = spawn(this.command, args, {
        timeout: this.timeout,
      });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      proc.stderr.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      proc.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`CLI 进程退出码 ${code}: ${stderr}`));
          return;
        }
        resolve({
          content: stdout.trim(),
        });
      });

      proc.on('error', (err) => {
        reject(new Error(`CLI 进程错误: ${err.message}`));
      });
    });
  }
}
