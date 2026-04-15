/**
 * 路径解析模块
 * 区分开发模式（本地源码/构建）和生产模式（全局 NPM 安装后）
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const PROD_DIR = path.join(os.homedir(), '.model-eval');

/**
 * 判断是否处于生产模式（全局安装）
 * 如果当前执行文件不在工作目录或其子目录下，则认为是全局安装
 */
export function isGlobalInstall(): boolean {
  const execDir = path.dirname(__filename);
  const cwd = process.cwd();
  return !execDir.startsWith(cwd);
}

/**
 * 获取默认输出目录
 * 优先级：显式指定 > 生产模式 ~/.model-eval/results > 开发模式 ./results
 */
export function getDefaultOutputDir(explicitOutputDir?: string): string {
  if (explicitOutputDir) {
    return explicitOutputDir;
  }
  if (isGlobalInstall()) {
    return path.join(PROD_DIR, 'results');
  }
  return path.join(process.cwd(), 'results');
}

/**
 * 获取默认配置文件路径
 * 生产模式：~/.model-eval/config.json
 * 开发模式：./.model-eval.json
 */
export function getDefaultConfigPath(): string {
  if (isGlobalInstall()) {
    return path.join(PROD_DIR, 'config.json');
  }
  return path.join(process.cwd(), '.model-eval.json');
}

/**
 * 确保目录存在
 */
export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}
