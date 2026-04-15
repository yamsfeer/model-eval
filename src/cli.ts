#!/usr/bin/env node
/**
 * CLI 入口 - 使用 commander 提供完整的命令行体验
 */

import * as fs from 'fs';
import * as path from 'path';
import { Command } from 'commander';
import open from 'open';
import { runSuite } from './runner/runner';
import { generateJsonReport } from './reporter/json-reporter';
import { generateMarkdownReport } from './reporter/markdown-reporter';
import { generateRadarChart } from './reporter/radar-reporter';
import { loadModelConfigs, generateConfigTemplate } from './config/loader';
import { getDefaultOutputDir, getDefaultConfigPath } from './config/paths';

// 加载评估维度（注册到 testRegistry）
import './dimensions/context/01-context-decay';
import './dimensions/context/02-compression-recovery';
import './dimensions/context/03-state-awareness';
import './dimensions/execution/04-instruction-following';
import './dimensions/execution/05-self-correction';
import './dimensions/execution/06-strategy-adaptation';
import './dimensions/execution/07-completion-tendency';
import './dimensions/collaboration/08-task-decomposition';
import './dimensions/collaboration/09-summary-transfer';
import './dimensions/collaboration/10-parallel-conflict';
import './dimensions/quality/11-code-quality-consistency';
import './dimensions/quality/12-hallucination';
import './dimensions/quality/13-tool-efficiency';
import './dimensions/design/14-aesthetic';
import './dimensions/design/15-design-consistency';
import './dimensions/design/16-layout-ia';
import './dimensions/design/17-visual-detail';
import './dimensions/design/18-design-system';
import './dimensions/design/19-design-iteration';
import { testRegistry } from './dimensions/registry';

// 加载 .env（向后兼容）
import 'dotenv/config';

const CATEGORY_LABELS: Record<string, string> = {
  context: '上下文类',
  execution: '执行类',
  collaboration: '协作类',
  quality: '质量类',
  design: '设计类',
};

const program = new Command();

program
  .name('model-eval')
  .description('AI 模型能力自动化评估框架 - 19 维度测试 + 雷达图对比')
  .version('1.0.0')
  .option('-m, --model <models>', '指定模型，多个用逗号分隔', '')
  .option('-t, --test <tests>', '指定评估维度 ID，多个用逗号分隔', '')
  .option('-c, --category <categories>', '指定类别: context,execution,collaboration,quality,design', '')
  .option('-a, --adapter <type>', '调用方式: api | cli | sdk', 'api')
  .option('-o, --output <dir>', '结果输出目录', '')
  .option('--config <path>', '指定配置文件路径', '')
  .option('--list-models', '列出所有可用模型')
  .option('--list-tests', '列出所有评估维度')
  .option('--init-config', '生成默认配置文件模板')
  .option('--open-chart', '打开雷达图 HTML')
  .addHelpText('after', `
示例:
  $ model-eval --model glm-5                              测试单个模型
  $ model-eval -m glm-5,claude-sonnet-4-6 -a api          对比多个模型
  $ model-eval -m glm-5 -c context,execution              只跑指定类别
  $ model-eval -m glm-5 -t context-decay,hallucination    只跑指定维度
  $ model-eval -m claude-sonnet-4-6 -a sdk                使用 SDK 模式测试 Claude
  $ model-eval --list-models                              查看可用模型
  $ model-eval --list-tests                               查看所有评估维度
  $ model-eval --init-config                              生成配置文件模板
  $ model-eval --open-chart                               打开最新雷达图
`);

program.parse();

const opts = program.opts();

// --init-config
if (opts.initConfig) {
  const configPath = opts.config || getDefaultConfigPath();
  generateConfigTemplate(configPath);
  console.log(`✅ 配置文件模板已生成: ${configPath}`);
  console.log('请编辑该文件，填入对应的 API Key 后再运行测试。');
  process.exit(0);
}

// --open-chart
if (opts.openChart) {
  const outputDir = getDefaultOutputDir(opts.output || undefined);
  const chartPath = path.join(outputDir, 'charts', 'radar.html');
  if (!fs.existsSync(chartPath)) {
    console.error(`❌ 未找到雷达图: ${chartPath}`);
    console.error('请先运行一次测试，或指定正确的输出目录: -o <dir>');
    process.exit(1);
  }
  console.log(`🌐 正在打开: ${chartPath}`);
  open(chartPath);
  process.exit(0);
}

// --list-models
if (opts.listModels) {
  console.log('可用模型:\n');
  const configs = loadModelConfigs(opts.config || undefined);
  const adapterLabel: Record<string, string> = { api: 'API', cli: 'CLI', sdk: 'SDK' };

  for (const m of configs) {
    const adapters = ['api', 'cli', 'sdk']
      .filter(k => (m as any)[k])
      .map(k => adapterLabel[k])
      .join(' / ');
    console.log(`  ${m.id.padEnd(20)} ${m.name.padEnd(18)} ${m.provider.padEnd(10)} [${adapters}]`);
  }
  console.log('\n使用 -m <id> 指定模型，多个模型用逗号分隔');
  process.exit(0);
}

// --list-tests
if (opts.listTests) {
  console.log('评估维度:\n');
  const tests = testRegistry.getAll();
  let currentCat = '';

  for (const t of tests) {
    if (t.category !== currentCat) {
      currentCat = t.category;
      console.log(`\n  ${CATEGORY_LABELS[currentCat] || currentCat}:`);
    }
    console.log(`    ${t.id.padEnd(28)} ${t.dimension}`);
  }

  console.log('\n使用 -t <id> 指定维度，多个维度用逗号分隔');
  console.log('使用 -c <category> 按类别筛选');
  process.exit(0);
}

// 参数校验
const adapterType = opts.adapter as string;
if (!['api', 'cli', 'sdk'].includes(adapterType)) {
  console.error(`❌ 不支持的调用方式: ${adapterType}，可选值: api, cli, sdk`);
  process.exit(1);
}

const models = opts.model ? (opts.model as string).split(',').filter(Boolean) : undefined;
const tests = opts.test ? (opts.test as string).split(',').filter(Boolean) : undefined;
const categories = opts.category
  ? (opts.category as string).split(',').filter(Boolean) as Array<'context' | 'execution' | 'collaboration' | 'quality' | 'design'>
  : undefined;
const outputDir = getDefaultOutputDir(opts.output || undefined);

// 校验模型配置完整性
function validateModelConfigs(modelIds: string[] | undefined, adapterType: string): void {
  const allConfigs = loadModelConfigs(opts.config || undefined);
  const targets = modelIds
    ? allConfigs.filter(m => modelIds.includes(m.id))
    : allConfigs;

  const missing: string[] = [];
  for (const m of targets) {
    const cfg = (m as any)[adapterType];
    if (!cfg) {
      missing.push(`${m.id}: 未配置 ${adapterType} 适配器`);
      continue;
    }
    // API 适配器检查 apiKey
    if (adapterType === 'api' && !cfg.apiKey) {
      missing.push(`${m.id}: API Key 为空，请在配置文件或 .env 中填入`);
    }
  }

  if (missing.length > 0) {
    console.error('❌ 配置缺失:\n');
    for (const msg of missing) {
      console.error(`  - ${msg}`);
    }
    console.error('\n请执行 model-eval --init-config 生成配置文件模板');
    process.exit(1);
  }
}

async function main() {
  // 启动前校验配置
  validateModelConfigs(models, adapterType);

  console.log('🚀 模型能力自动化评估框架');
  console.log('━'.repeat(40));

  const suites = await runSuite({
    models,
    tests,
    categories,
    adapterType: adapterType as 'api' | 'cli' | 'sdk',
    concurrency: 1,
    outputDir,
    configPath: opts.config || undefined,
  });

  // 生成报告
  console.log('\n📄 生成报告...');
  generateJsonReport(suites, outputDir);
  generateMarkdownReport(suites, outputDir);
  generateRadarChart(suites, outputDir);

  console.log('\n✨ 评估完成！');
  console.log(`  - JSON 数据: ${path.join(outputDir, 'raw/')}`);
  console.log(`  - Markdown 报告: ${path.join(outputDir, 'reports/')}`);
  console.log(`  - 雷达图: ${path.join(outputDir, 'charts/radar.html')}`);
  console.log(`\n💡 提示: 运行 "model-eval --open-chart" 可直接打开雷达图`);
}

main().catch(err => {
  console.error('❌ 运行失败:', err);
  process.exit(1);
});
