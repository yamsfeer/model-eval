/**
 * Markdown 报告生成器
 */

import * as fs from 'fs';
import * as path from 'path';
import { ModelTestSuite } from '../runner/runner';

const CATEGORY_NAMES: Record<string, string> = {
  context: '上下文类',
  execution: '执行类',
  collaboration: '协作类',
  quality: '质量类',
  design: '设计类',
};

export function generateMarkdownReport(suites: ModelTestSuite[], outputDir: string): void {
  const reportsDir = path.join(outputDir, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });

  const lines: string[] = [];

  lines.push('# 模型能力评估报告');
  lines.push('');
  lines.push(`> 生成时间: ${new Date().toLocaleString('zh-CN')}`);
  lines.push('');

  // 总览表
  lines.push('## 评分总览');
  lines.push('');
  lines.push('| 模型 | 总分 | 平均分 | 上下文 | 执行 | 协作 | 质量 | 设计 |');
  lines.push('|------|------|--------|--------|------|------|------|------|');

  for (const suite of suites) {
    const catScores: Record<string, number[]> = {};
    for (const r of suite.results) {
      if (!catScores[r.category]) catScores[r.category] = [];
      catScores[r.category].push(r.finalScore);
    }

    const avg = (arr: number[]) => arr.length > 0 ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : '-';
    const totalScore = suite.results.reduce((s, r) => s + r.finalScore, 0);
    const maxScore = suite.results.length * 5;
    const overallAvg = suite.results.length > 0
      ? (totalScore / suite.results.length).toFixed(1)
      : '-';

    const cols = ['context', 'execution', 'collaboration', 'quality', 'design']
      .map(cat => catScores[cat] ? avg(catScores[cat]) : '-')
      .join(' | ');

    lines.push(`| ${suite.modelName} | ${totalScore}/${maxScore} | ${overallAvg} | ${cols} |`);
  }

  lines.push('');

  // 各模型详细报告
  for (const suite of suites) {
    lines.push(`## ${suite.modelName}`);
    lines.push('');
    lines.push(`- 耗时: ${suite.totalTime.toFixed(1)}s`);
    if (suite.errors.length > 0) {
      lines.push(`- 失败测试: ${suite.errors.length} 个`);
    }
    lines.push('');

    // 按类别分组
    const grouped: Record<string, typeof suite.results> = {};
    for (const r of suite.results) {
      if (!grouped[r.category]) grouped[r.category] = [];
      grouped[r.category].push(r);
    }

    for (const [cat, results] of Object.entries(grouped)) {
      lines.push(`### ${CATEGORY_NAMES[cat] || cat}`);
      lines.push('');
      lines.push('| 维度 | 评分 | 详情 |');
      lines.push('|------|------|------|');

      for (const r of results) {
        const scoreDisplay = `${'★'.repeat(r.finalScore)}${'☆'.repeat(5 - r.finalScore)}`;
        const detailShort = r.details.length > 80 ? r.details.substring(0, 80) + '...' : r.details;
        lines.push(`| ${r.dimension} | ${scoreDisplay} (${r.finalScore}/5) | ${detailShort} |`);
      }
      lines.push('');
    }

    // Harness 建议
    lines.push('### Harness 建议');
    lines.push('');
    lines.push(generateHarnessSuggestion(suite));
    lines.push('');
  }

  const timeStr = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
  const filePath = path.join(reportsDir, `report-${timeStr}.md`);
  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8');
  console.log(`  ✓ Markdown 报告: ${filePath}`);
}

function generateHarnessSuggestion(suite: ModelTestSuite): string {
  const suggestions: string[] = [];
  const catScores: Record<string, number[]> = {};

  for (const r of suite.results) {
    if (!catScores[r.category]) catScores[r.category] = [];
    catScores[r.category].push(r.finalScore);
  }

  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;

  // 上下文类建议
  const contextAvg = catScores['context'] ? avg(catScores['context']) : 3;
  if (contextAvg >= 4) {
    suggestions.push('- ✅ 上下文能力强：可以使用长会话模式，减少实例切换');
  } else if (contextAvg >= 3) {
    suggestions.push('- ⚠️ 上下文能力中等：建议在关键节点切换实例，配合摘要传递');
  } else {
    suggestions.push('- ❌ 上下文能力弱：必须使用短会话 + 频繁实例切换，每段注入状态快照');
  }

  // 执行类建议
  const execAvg = catScores['execution'] ? avg(catScores['execution']) : 3;
  if (execAvg >= 4) {
    suggestions.push('- ✅ 执行能力强：可以分配大任务，允许自主纠错');
  } else {
    suggestions.push('- ⚠️ 执行能力有限：建议拆成小任务，每步验证，设定重试上限');
  }

  // 协作类建议
  const collabAvg = catScores['collaboration'] ? avg(catScores['collaboration']) : 3;
  if (collabAvg >= 4) {
    suggestions.push('- ✅ 协作能力强：支持多实例并行，模型可自规划');
  } else {
    suggestions.push('- ⚠️ 协作能力有限：建议外部预拆任务，串行执行，锁定文件范围');
  }

  // 质量类建议
  const qualityAvg = catScores['quality'] ? avg(catScores['quality']) : 3;
  if (qualityAvg >= 4) {
    suggestions.push('- ✅ 质量可靠：可信任模型输出，减少验证步骤');
  } else {
    suggestions.push('- ⚠️ 质量波动：建议加独立验证步骤，不信任模型的自我报告');
  }

  // 设计类建议
  const designAvg = catScores['design'] ? avg(catScores['design']) : 3;
  if (designAvg >= 4) {
    suggestions.push('- ✅ 设计能力强：可让模型自由发挥设计');
  } else {
    suggestions.push('- ⚠️ 设计能力有限：建议提供详细样式指南和参考图，减少自由发挥空间');
  }

  return suggestions.join('\n');
}
