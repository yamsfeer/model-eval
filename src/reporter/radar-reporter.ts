/**
 * 雷达图生成器 - 输出 HTML 文件，用 Canvas 绘制多模型对比雷达图
 */

import * as fs from 'fs';
import * as path from 'path';
import { ModelTestSuite } from '../runner/runner';

const DIMENSIONS = [
  { id: 'context-decay', label: '上下文衰减' },
  { id: 'compression-recovery', label: '压缩恢复力' },
  { id: 'state-awareness', label: '状态感知' },
  { id: 'instruction-following', label: '指令遵循' },
  { id: 'self-correction', label: '自我纠错' },
  { id: 'strategy-adaptation', label: '策略适应' },
  { id: 'completion-tendency', label: '完成度' },
  { id: 'task-decomposition', label: '任务分解' },
  { id: 'summary-transfer', label: '摘要传递' },
  { id: 'parallel-conflict', label: '并行冲突' },
  { id: 'code-quality-consistency', label: '代码质量' },
  { id: 'hallucination', label: '诚实度' },
  { id: 'tool-efficiency', label: '工具效率' },
  { id: 'aesthetic', label: '审美' },
  { id: 'design-consistency', label: '设计一致' },
  { id: 'layout-ia', label: '布局架构' },
  { id: 'visual-detail', label: '视觉细节' },
  { id: 'design-system', label: '设计系统' },
  { id: 'design-iteration', label: '设计迭代' },
];

const COLORS = [
  { line: '#6366F1', fill: 'rgba(99, 102, 241, 0.15)' },
  { line: '#EC4899', fill: 'rgba(236, 72, 153, 0.15)' },
  { line: '#10B981', fill: 'rgba(16, 185, 129, 0.15)' },
  { line: '#F59E0B', fill: 'rgba(245, 158, 11, 0.15)' },
  { line: '#8B5CF6', fill: 'rgba(139, 92, 246, 0.15)' },
];

export function generateRadarChart(suites: ModelTestSuite[], outputDir: string): void {
  const chartsDir = path.join(outputDir, 'charts');
  fs.mkdirSync(chartsDir, { recursive: true });

  // 提取各模型的分数
  const modelData = suites.map(suite => {
    const scoreMap: Record<string, number> = {};
    for (const r of suite.results) {
      scoreMap[r.testId] = r.finalScore;
    }
    return {
      name: suite.modelName,
      scores: DIMENSIONS.map(d => scoreMap[d.id] || 0),
    };
  });

  const html = generateHtml(modelData);
  const filePath = path.join(chartsDir, 'radar.html');
  fs.writeFileSync(filePath, html, 'utf-8');

  // 同时保存一份带时间戳的历史副本
  const timeStr = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
  const historyPath = path.join(chartsDir, `radar-${timeStr}.html`);
  fs.writeFileSync(historyPath, html, 'utf-8');

  console.log(`  ✓ 雷达图: ${filePath}`);
}

function generateHtml(modelData: Array<{ name: string; scores: number[] }>): string {
  const dimLabels = JSON.stringify(DIMENSIONS.map(d => d.label));
  const modelsJson = JSON.stringify(modelData);
  const colorsJson = JSON.stringify(COLORS);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>模型能力雷达图对比</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0f172a;
      color: #e2e8f0;
      padding: 40px;
    }
    h1 {
      text-align: center;
      margin-bottom: 10px;
      font-size: 24px;
      color: #f8fafc;
    }
    .subtitle {
      text-align: center;
      color: #94a3b8;
      margin-bottom: 30px;
      font-size: 14px;
    }
    .chart-container {
      display: flex;
      justify-content: center;
      gap: 40px;
      flex-wrap: wrap;
    }
    .chart-wrapper {
      background: #1e293b;
      border-radius: 12px;
      padding: 20px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    }
    .chart-wrapper h2 {
      text-align: center;
      margin-bottom: 15px;
      font-size: 16px;
      color: #cbd5e1;
    }
    canvas {
      display: block;
    }
    .legend {
      display: flex;
      justify-content: center;
      gap: 20px;
      margin-top: 20px;
      flex-wrap: wrap;
    }
    .legend-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
    }
    .legend-color {
      width: 12px;
      height: 12px;
      border-radius: 50%;
    }
    .score-table {
      margin-top: 30px;
      background: #1e293b;
      border-radius: 12px;
      padding: 20px;
      overflow-x: auto;
    }
    .score-table table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    .score-table th, .score-table td {
      padding: 8px 12px;
      text-align: center;
      border-bottom: 1px solid #334155;
    }
    .score-table th {
      color: #94a3b8;
      font-weight: 500;
      position: sticky;
      top: 0;
      background: #1e293b;
    }
    .score-table td:first-child {
      text-align: left;
      color: #cbd5e1;
      font-weight: 500;
    }
    .score-high { color: #10b981; font-weight: 600; }
    .score-mid { color: #f59e0b; }
    .score-low { color: #ef4444; }
  </style>
</head>
<body>
  <h1>模型能力雷达图对比</h1>
  <p class="subtitle">19 维度评估 · 自动生成</p>

  <div class="chart-container">
    <div class="chart-wrapper">
      <h2>全维度对比</h2>
      <canvas id="radarFull" width="800" height="800"></canvas>
    </div>
  </div>

  <div class="legend" id="legend"></div>

  <div class="score-table">
    <table id="scoreTable"></table>
  </div>

  <script>
    const dimensions = ${dimLabels};
    const models = ${modelsJson};
    const colors = ${colorsJson};

    // 绘制雷达图
    function drawRadar(canvasId, dimIndices) {
      const canvas = document.getElementById(canvasId);
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.38;
      const dims = dimIndices || dimensions.map((_, i) => i);
      const n = dims.length;
      const angleStep = (2 * Math.PI) / n;

      ctx.clearRect(0, 0, w, h);

      // 绘制网格
      for (let level = 1; level <= 5; level++) {
        const r = (radius * level) / 5;
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const angle = -Math.PI / 2 + i * angleStep;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // 级别标签
        ctx.fillStyle = '#64748b';
        ctx.font = '11px sans-serif';
        ctx.fillText(level.toString(), cx + 4, cy - r + 14);
      }

      // 绘制轴线和标签
      for (let i = 0; i < n; i++) {
        const angle = -Math.PI / 2 + i * angleStep;
        const x = cx + radius * Math.cos(angle);
        const y = cy + radius * Math.sin(angle);

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
        ctx.stroke();

        // 标签
        const labelR = radius + 25;
        const lx = cx + labelR * Math.cos(angle);
        const ly = cy + labelR * Math.sin(angle);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(dimensions[dims[i]], lx, ly);
      }

      // 绘制各模型数据
      models.forEach((model, mi) => {
        const color = colors[mi % colors.length];
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const score = model.scores[dims[i]];
          const r = (radius * score) / 5;
          const angle = -Math.PI / 2 + i * angleStep;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = color.fill;
        ctx.fill();
        ctx.strokeStyle = color.line;
        ctx.lineWidth = 2;
        ctx.stroke();

        // 数据点
        for (let i = 0; i < n; i++) {
          const score = model.scores[dims[i]];
          const r = (radius * score) / 5;
          const angle = -Math.PI / 2 + i * angleStep;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, 2 * Math.PI);
          ctx.fillStyle = color.line;
          ctx.fill();
        }
      });
    }

    // 全维度雷达图
    drawRadar('radarFull');

    // 图例
    const legendDiv = document.getElementById('legend');
    models.forEach((model, mi) => {
      const color = colors[mi % colors.length];
      legendDiv.innerHTML += \`
        <div class="legend-item">
          <div class="legend-color" style="background: \${color.line}"></div>
          <span>\${model.name}</span>
        </div>
      \`;
    });

    // 评分表格
    const table = document.getElementById('scoreTable');
    let html = '<tr><th>维度</th>';
    models.forEach(m => html += '<th>' + m.name + '</th>');
    html += '</tr>';

    dimensions.forEach((dim, di) => {
      html += '<tr><td>' + dim + '</td>';
      models.forEach(m => {
        const s = m.scores[di];
        const cls = s >= 4 ? 'score-high' : s >= 3 ? 'score-mid' : 'score-low';
        html += '<td class="' + cls + '">' + s + '/5</td>';
      });
      html += '</tr>';
    });

    // 总分行
    html += '<tr style="font-weight:600; border-top: 2px solid #475569"><td>总分</td>';
    models.forEach(m => {
      const total = m.scores.reduce((a, b) => a + b, 0);
      const max = m.scores.length * 5;
      html += '<td>' + total + '/' + max + '</td>';
    });
    html += '</tr>';

    table.innerHTML = html;
  </script>
</body>
</html>`;
}
