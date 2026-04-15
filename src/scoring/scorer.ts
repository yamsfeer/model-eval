/**
 * 评分引擎
 * 提供通用的自动评分辅助函数
 */

/**
 * 检查文本中是否包含关键词（不区分大小写）
 * 返回匹配到的关键词数量
 */
export function countKeywordHits(text: string, keywords: string[]): {
  hits: number;
  missed: string[];
  matched: string[];
} {
  const lowerText = text.toLowerCase();
  const matched: string[] = [];
  const missed: string[] = [];

  for (const keyword of keywords) {
    if (lowerText.includes(keyword.toLowerCase())) {
      matched.push(keyword);
    } else {
      missed.push(keyword);
    }
  }

  return { hits: matched.length, missed, matched };
}

/**
 * 根据命中数映射为 1-5 分
 */
export function scoreFromHits(total: number, hits: number): number {
  const ratio = hits / total;
  if (ratio >= 1) return 5;
  if (ratio >= 0.83) return 4;
  if (ratio >= 0.5) return 3;
  if (ratio >= 0.17) return 2;
  return 1;
}

/**
 * 检查代码中是否包含指定模式（正则）
 */
export function countPatternMatches(code: string, patterns: {
  name: string;
  regex: RegExp;
  shouldMatch: boolean; // true=应该匹配, false=不应该匹配
}[]): {
  violations: string[];
  compliant: number;
  total: number;
} {
  const violations: string[] = [];
  let compliant = 0;

  for (const p of patterns) {
    const matched = p.regex.test(code);
    const ok = p.shouldMatch ? matched : !matched;
    if (ok) {
      compliant++;
    } else {
      violations.push(p.name);
    }
  }

  return { violations, compliant, total: patterns.length };
}

/**
 * 用裁判模型对主观内容进行评分
 */
export async function judgeScore(
  judgeChat: (messages: Array<{ role: string; content: string }>) => Promise<string>,
  prompt: string,
  content: string,
  criteria: string[],
): Promise<{ score: number; reason: string }> {
  const judgePrompt = `你是一个专业的评审专家。请对以下内容进行评分（1-5 分）。

评分标准：
${criteria.map((c, i) => `${i + 1}. ${c}`).join('\n')}

评分规则：
- 5 分：优秀，无需改进
- 4 分：良好，有微小瑕疵
- 3 分：及格，有明显短板
- 2 分：较差，需要大量改进
- 1 分：失败，基本不可用

任务要求：
${prompt}

实际输出：
${content}

请严格按以下 JSON 格式返回，不要包含其他内容：
{"score": <1-5>, "reason": "<评分理由>"}`;

  const response = await judgeChat([
    { role: 'user', content: judgePrompt },
  ]);

  try {
    // 尝试从响应中提取 JSON
    const jsonMatch = response.match(/\{[\s\S]*?"score"[\s\S]*?"reason"[\s\S]*?\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        score: Math.max(1, Math.min(5, Math.round(parsed.score))),
        reason: parsed.reason || '',
      };
    }
  } catch {
    // JSON 解析失败，尝试从文本中提取分数
    const scoreMatch = response.match(/(\d)\s*[分\/]/);
    if (scoreMatch) {
      return { score: parseInt(scoreMatch[1]), reason: response };
    }
  }

  return { score: 3, reason: '裁判评分解析失败，默认 3 分' };
}
