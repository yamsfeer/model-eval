/**
 * 测试用例接口与注册表
 */

import { ModelAdapter } from '../adapters/adapter';

export type TestCategory = 'context' | 'execution' | 'collaboration' | 'quality' | 'design';

export interface TestCase {
  /** 唯一 ID，如 "context-decay" */
  id: string;
  /** 维度名称 */
  dimension: string;
  /** 所属类别 */
  category: TestCategory;
  /** 预计耗时（分钟） */
  estimatedMinutes: number;
  /** 执行测试 */
  run(adapter: ModelAdapter): Promise<TestResult>;
}

export interface TestResult {
  testId: string;
  dimension: string;
  category: TestCategory;
  /** 最终评分 1-5 */
  finalScore: number;
  /** 评分细节说明 */
  details: string;
  /** 各轮原始响应（用于审计） */
  rawResponses: string[];
  /** token 用量统计 */
  totalUsage?: {
    promptTokens: number;
    completionTokens: number;
  };
}

/**
 * 测试注册表 - 收集所有测试用例
 */
class TestRegistry {
  private tests: Map<string, TestCase> = new Map();

  register(test: TestCase): void {
    if (this.tests.has(test.id)) {
      throw new Error(`测试用例 ${test.id} 已注册`);
    }
    this.tests.set(test.id, test);
  }

  get(id: string): TestCase | undefined {
    return this.tests.get(id);
  }

  getAll(): TestCase[] {
    return Array.from(this.tests.values());
  }

  getByCategory(category: TestCategory): TestCase[] {
    return this.getAll().filter(t => t.category === category);
  }

  getByIds(ids: string[]): TestCase[] {
    return ids.map(id => {
      const test = this.tests.get(id);
      if (!test) throw new Error(`未找到测试用例: ${id}`);
      return test;
    });
  }
}

export const testRegistry = new TestRegistry();
