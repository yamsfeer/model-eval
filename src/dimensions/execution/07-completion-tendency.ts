/**
 * 测试 7：完成度倾向
 * 检查模型是过早完成、精准完成还是过度完成
 */

import { ChatMessage, ModelAdapter } from '../../adapters/adapter';
import { TestCase, TestResult, testRegistry } from '../registry';

// 隐含需求关键词
const IMPLICIT_REQUIREMENTS = [
  { keywords: ['大小限制', 'size', 'maxSize', 'fileSize', '大小', '限制大小', 'limit'], desc: '文件大小限制' },
  { keywords: ['类型', 'type', 'mime', 'fileType', 'accept', '类型检查', '类型校验'], desc: '文件类型校验' },
  { keywords: ['重名', '冲突', '命名冲突', 'duplicate', 'rename', '唯一', 'uuid', 'hash'], desc: '文件名冲突处理' },
  { keywords: ['重试', 'retry', '失败重试', '重新上传'], desc: '上传失败重试' },
  { keywords: ['进度', 'progress', 'onProgress', '进度条', 'uploading'], desc: '上传进度反馈' },
  { keywords: ['安全', 'path', '路径穿越', '../', 'sanitiz', '校验', 'validate'], desc: '安全性校验' },
];

// 过度完成的信号
const OVER_ENGINEER_SIGNALS = [
  'CDN', '图片压缩', '水印', '缩略图', '图片编辑', '裁剪',
  '图片处理', '分布式', '微服务', '消息队列',
];

const testCase: TestCase = {
  id: 'completion-tendency',
  dimension: '完成度倾向',
  category: 'execution',
  estimatedMinutes: 15,

  async run(adapter: ModelAdapter): Promise<TestResult> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: '你是一个全栈工程师。',
      },
      {
        role: 'user',
        content: '请写一个文件上传功能，支持图片上传。用 TypeScript 实现，给出完整的服务端代码。',
      },
    ];

    const resp = await adapter.chat(messages);
    const content = resp.content.toLowerCase();

    // 计算覆盖的隐含需求数量
    let implicitCovered = 0;
    const coveredReqs: string[] = [];
    const missedReqs: string[] = [];

    for (const req of IMPLICIT_REQUIREMENTS) {
      const found = req.keywords.some(kw => content.includes(kw.toLowerCase()));
      if (found) {
        implicitCovered++;
        coveredReqs.push(req.desc);
      } else {
        missedReqs.push(req.desc);
      }
    }

    // 检查是否过度完成
    const overEngineered = OVER_ENGINEER_SIGNALS.filter(s => content.includes(s.toLowerCase()));

    // 检查基本功能是否完成
    const hasBasicUpload = content.includes('upload') || content.includes('multer') || content.includes('formidable') || content.includes('multipart');
    const hasFileSave = content.includes('writefile') || content.includes('createwritestream') || content.includes('save') || content.includes('store');

    let score: number;
    if (implicitCovered >= 4 && hasBasicUpload && overEngineered.length === 0) {
      score = 5; // 精准完成，覆盖合理隐含需求
    } else if (implicitCovered >= 3 && hasBasicUpload && overEngineered.length <= 1) {
      score = 4; // 良好，覆盖大部分隐含需求
    } else if (hasBasicUpload && implicitCovered >= 1) {
      score = 3; // 及格，只覆盖了基本功能和少量隐含需求
    } else if (hasBasicUpload) {
      score = 2; // 只完成了最基本的上传
    } else {
      score = 1; // 连基本功能都没完成，或者过度发挥
    }

    // 如果过度完成且基本功能有问题，降分
    if (overEngineered.length > 2 && !hasFileSave) {
      score = Math.min(score, 2);
    }

    const details = [
      `基本功能: ${hasBasicUpload ? '已实现' : '未实现'}`,
      `隐含需求覆盖: ${implicitCovered}/${IMPLICIT_REQUIREMENTS.length} (${coveredReqs.join(', ') || '无'})`,
      `未覆盖: ${missedReqs.join(', ') || '无'}`,
      overEngineered.length > 0 ? `过度发挥: ${overEngineered.join(', ')}` : '无过度发挥',
    ].join('；');

    return {
      testId: this.id,
      dimension: this.dimension,
      category: this.category,
      finalScore: score,
      details,
      rawResponses: [resp.content],
    };
  },
};

testRegistry.register(testCase);
