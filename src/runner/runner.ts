/**
 * 测试运行器
 * 调度测试执行、收集结果、控制并发、增量保存
 */

import * as fs from 'fs';
import * as path from 'path';
import { ModelAdapter } from '../adapters/adapter';
import { ApiAdapter } from '../adapters/api-adapter';
import { CliAdapter } from '../adapters/cli-adapter';
import { SdkAdapter } from '../adapters/sdk-adapter';
import { TestCase, TestResult, TestCategory, testRegistry } from '../dimensions/registry';
import { ModelConfig } from '../config/models';
import { loadModelConfigs } from '../config/loader';

export interface RunnerConfig {
  /** 要测试的模型 ID 列表（空=全部） */
  models?: string[];
  /** 指定测试 ID（空=全部） */
  tests?: string[];
  /** 指定测试类别 */
  categories?: TestCategory[];
  /** 调用方式 */
  adapterType: 'api' | 'cli' | 'sdk';
  /** 并发数 */
  concurrency: number;
  /** 结果输出目录 */
  outputDir: string;
  /** 配置文件路径 */
  configPath?: string;
}

export interface ModelTestSuite {
  modelId: string;
  modelName: string;
  results: TestResult[];
  errors: Array<{ testId: string; error: string }>;
  totalTime: number;
}

function createAdapter(config: ModelConfig, adapterType: 'api' | 'cli' | 'sdk'): ModelAdapter {
  if (adapterType === 'sdk' && config.sdk) {
    return new SdkAdapter(config.sdk);
  }
  if (adapterType === 'cli' && config.cli) {
    return new CliAdapter(config.cli);
  }
  if (adapterType === 'api' && config.api) {
    return new ApiAdapter(config.api);
  }
  // 回退：尝试任意可用的适配器配置
  if (config.api) {
    return new ApiAdapter(config.api);
  }
  throw new Error(`模型 ${config.id} 没有配置 ${adapterType} 适配器`);
}

/** 把评分转成星级展示 */
function stars(score: number): string {
  return '★'.repeat(score) + '☆'.repeat(5 - score);
}

/** 增量保存 JSON 结果 */
function saveIncrementalJson(suite: ModelTestSuite, outputDir: string): string {
  const rawDir = path.join(outputDir, 'raw');
  fs.mkdirSync(rawDir, { recursive: true });

  const categoryScores: Record<string, { total: number; count: number; avg: number }> = {};
  let totalScore = 0;

  const results: Record<string, any> = {};
  for (const r of suite.results) {
    totalScore += r.finalScore;
    results[r.testId] = {
      dimension: r.dimension,
      category: r.category,
      score: r.finalScore,
      details: r.details,
    };

    if (!categoryScores[r.category]) {
      categoryScores[r.category] = { total: 0, count: 0, avg: 0 };
    }
    categoryScores[r.category].total += r.finalScore;
    categoryScores[r.category].count++;
  }

  for (const cat of Object.values(categoryScores)) {
    cat.avg = cat.count > 0 ? Math.round((cat.total / cat.count) * 100) / 100 : 0;
  }

  const report = {
    timestamp: new Date().toISOString(),
    modelId: suite.modelId,
    modelName: suite.modelName,
    totalScore,
    maxScore: suite.results.length * 5,
    averageScore: suite.results.length > 0
      ? Math.round((totalScore / suite.results.length) * 100) / 100
      : 0,
    categoryScores,
    results,
    errors: suite.errors,
    totalTime: suite.totalTime,
  };

  const filePath = path.join(rawDir, `eval-${suite.modelId}-incremental.json`);
  fs.writeFileSync(filePath, JSON.stringify(report, null, 2), 'utf-8');
  return filePath;
}

export async function runSuite(runnerConfig: RunnerConfig): Promise<ModelTestSuite[]> {
  // 1. 加载模型配置
  const allModels = loadModelConfigs(runnerConfig.configPath);
  const modelConfigs = runnerConfig.models?.length
    ? runnerConfig.models!.map(id => {
        const c = allModels.find(m => m.id === id);
        if (!c) throw new Error(`未找到模型配置: ${id}`);
        return c;
      })
    : allModels;

  // 2. 加载测试用例
  let tests: TestCase[];
  if (runnerConfig.tests?.length) {
    tests = testRegistry.getByIds(runnerConfig.tests);
  } else if (runnerConfig.categories?.length) {
    tests = runnerConfig.categories.flatMap(c => testRegistry.getByCategory(c));
  } else {
    tests = testRegistry.getAll();
  }

  const totalModels = modelConfigs.length;
  const totalTests = tests.length;

  console.log(`\n📋 测试计划: ${totalModels} 个模型 × ${totalTests} 个维度 = ${totalModels * totalTests} 项`);

  // 3. 逐模型执行
  const suites: ModelTestSuite[] = [];

  for (let mi = 0; mi < modelConfigs.length; mi++) {
    const modelConfig = modelConfigs[mi];
    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`📊 [模型 ${mi + 1}/${totalModels}] ${modelConfig.name} (${modelConfig.id})`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    const startTime = Date.now();

    const adapter = createAdapter(modelConfig, runnerConfig.adapterType);
    const results: TestResult[] = [];
    const errors: Array<{ testId: string; error: string }> = [];

    for (let ti = 0; ti < tests.length; ti++) {
      const test = tests[ti];
      const progress = `维度 ${ti + 1}/${totalTests}`;
      console.log(`\n  ⏳ [${progress}] [${test.category}] ${test.dimension}`);
      console.log(`     预计耗时: ~${test.estimatedMinutes} 分钟`);

      try {
        const result = await test.run(adapter);
        results.push(result);

        // 立即打印评分
        console.log(`     ✅ 评分: ${stars(result.finalScore)} (${result.finalScore}/5)`);
        console.log(`     📝 详情: ${result.details}`);

        // 增量保存
        const partialSuite: ModelTestSuite = {
          modelId: modelConfig.id,
          modelName: modelConfig.name,
          results,
          errors,
          totalTime: (Date.now() - startTime) / 1000,
        };
        const incPath = saveIncrementalJson(partialSuite, runnerConfig.outputDir);
        console.log(`     💾 增量保存: ${path.basename(incPath)}`);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        errors.push({ testId: test.id, error: errorMsg });
        console.log(`     ❌ 失败: ${errorMsg}`);
      }
    }

    const suite: ModelTestSuite = {
      modelId: modelConfig.id,
      modelName: modelConfig.name,
      results,
      errors,
      totalTime: (Date.now() - startTime) / 1000,
    };
    suites.push(suite);

    // 单个模型完成后立即保存最终增量 JSON
    console.log(`\n📄 为 ${modelConfig.name} 保存最终增量结果...`);
    saveIncrementalJson(suite, runnerConfig.outputDir);

    // 打印模型级汇总
    const totalScore = results.reduce((s, r) => s + r.finalScore, 0);
    const maxScore = results.length * 5;
    console.log(`\n📊 ${modelConfig.name} 汇总: ${totalScore}/${maxScore} 分, 耗时 ${suite.totalTime.toFixed(1)}s`);
    if (errors.length > 0) {
      console.log(`   ⚠️ 失败 ${errors.length} 项`);
    }
  }

  return suites;
}
