/**
 * JSON 报告生成器
 */

import * as fs from 'fs';
import * as path from 'path';
import { ModelTestSuite } from '../runner/runner';

export function generateJsonReport(suites: ModelTestSuite[], outputDir: string): void {
  const rawDir = path.join(outputDir, 'raw');
  fs.mkdirSync(rawDir, { recursive: true });

  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      modelCount: suites.length,
      totalTests: suites[0]?.results.length || 0,
    },
    models: {} as Record<string, {
      name: string;
      totalScore: number;
      maxScore: number;
      averageScore: number;
      categoryScores: Record<string, { total: number; count: number; avg: number }>;
      results: Record<string, {
        dimension: string;
        category: string;
        score: number;
        details: string;
      }>;
      errors: Array<{ testId: string; error: string }>;
      totalTime: number;
    }>,
  };

  for (const suite of suites) {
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

    // 计算分类平均分
    for (const cat of Object.values(categoryScores)) {
      cat.avg = cat.count > 0 ? Math.round((cat.total / cat.count) * 100) / 100 : 0;
    }

    report.models[suite.modelId] = {
      name: suite.modelName,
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
  }

  const timeStr = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
  const filePath = path.join(rawDir, `eval-${timeStr}.json`);
  fs.writeFileSync(filePath, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`  ✓ JSON 报告: ${filePath}`);
}
