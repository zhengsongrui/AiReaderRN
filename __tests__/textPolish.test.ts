/**
 * 本机精校纯函数与分片单元测试
 *
 * 覆盖：
 * 1. 基础清理（BOM / 换行 / 空白 / 空行）。
 * 2. 安全全半角统一与误伤保护。
 * 3. 标题修复（行内标题、标题粘连正文、防误伤）。
 * 4. 句中换行合并（一句话内汉字之间的换行）。
 * 5. 段落修复（超长行分句分段、对话独立成段、无标点硬切）。
 * 6. 无标题自动分章。
 * 7. 编排统计、章节口径一致与二次精校幂等。
 * 8. 分片让出主线程、进度上报、取消与大文本线性耗时回归。
 */

import { buildChapterIndex } from '../src/services/common/parse/chapterIndexBuilder';
import { generateChapters } from '../src/services/shelf/polish/generateChapters';
import { joinSentenceLines } from '../src/services/shelf/polish/joinSentenceLines';
import { normalizeText } from '../src/services/shelf/polish/normalizeText';
import { normalizeWidth } from '../src/services/shelf/polish/normalizeWidth';
import { polishText } from '../src/services/shelf/polish/polishText';
import { repairHeadings } from '../src/services/shelf/polish/repairHeadings';
import { repairParagraphs } from '../src/services/shelf/polish/repairParagraphs';
import {
  POLISH_SLICE_LINES,
  PolishCancelledError,
} from '../src/services/shelf/polish/sliceRunner';

describe('normalizeText', () => {
  test('清理 BOM、零宽字符、CRLF、制表符、全角空格与多余空行', () => {
    const raw =
      '\uFEFF第一章\r\n\u3000\u3000正文\t\t内容\r\n\r\n\r\n下一段\u200B';
    expect(normalizeText(raw)).toBe('第一章\n正文 内容\n\n下一段');
  });

  test('空字符串与纯空白文本返回空串', () => {
    expect(normalizeText('')).toBe('');
    expect(normalizeText('\r\n\r\n')).toBe('');
  });
});

describe('normalizeWidth', () => {
  test('全角字母与数字转半角', () => {
    const result = normalizeWidth('ＡＢＣ１２３');
    expect(result.text).toBe('ABC123');
    expect(result.changes).toBe(6);
  });

  test('中文语境下的半角标点转全角', () => {
    const result = normalizeWidth('你好,世界!');
    expect(result.text).toBe('你好，世界！');
    expect(result.changes).toBe(2);
  });

  test('不转换引号与中文全角标点', () => {
    const result = normalizeWidth('他说"你好"，然后走了。');
    expect(result.text).toBe('他说"你好"，然后走了。');
    expect(result.changes).toBe(0);
  });

  test('保护小数、时间与网址中的半角标点', () => {
    const raw = '圆周率3.14，时间12:30，网址http://a.b/c';
    const result = normalizeWidth(raw);
    expect(result.text).toBe(raw);
    expect(result.changes).toBe(0);
  });

  test('中文语境下的省略写法统一为省略号，英文不动', () => {
    expect(normalizeWidth('等等...然后').text).toBe('等等……然后');
    expect(normalizeWidth('他说。。。').text).toBe('他说……');
    expect(normalizeWidth('wait...what').text).toBe('wait...what');
  });
});

describe('repairHeadings', () => {
  test('正常章节标题行保持原样', () => {
    const raw = '第一章 开始\n正文一\n第二章 继续\n正文二';
    const result = repairHeadings(raw);
    expect(result.text).toBe(raw);
    expect(result.repairedHeadings).toBe(0);
  });

  test('行内粘连标题拆成独立行', () => {
    const result = repairHeadings('他走了。第二章 新的开始 清晨，阳光洒下。');
    expect(result.text).toBe('他走了。\n第二章 新的开始\n清晨，阳光洒下。');
    expect(result.repairedHeadings).toBe(1);
    // 拆出的标题能被阅读解析器识别
    const chapters = buildChapterIndex(result.text, '测试书');
    expect(chapters.map(chapter => chapter.title)).toEqual([
      '开篇',
      '第二章 新的开始',
    ]);
  });

  test('行尾短标题拆成独立行', () => {
    const result = repairHeadings('他走了。第二章 标题');
    expect(result.text).toBe('他走了。\n第二章 标题');
    expect(result.repairedHeadings).toBe(1);
  });

  test('标题行过长时拆出标题与正文', () => {
    const body = '正文内容'.repeat(20);
    const result = repairHeadings(`第一章 风起云涌 ${body}`);
    expect(result.text).toBe(`第一章 风起云涌\n${body}`);
    expect(result.repairedHeadings).toBe(1);
    expect(buildChapterIndex(result.text, '测试书')[0].title).toBe(
      '第一章 风起云涌',
    );
  });

  test('标题前缀直接粘连正文且过长时只保留前缀作标题', () => {
    const body = '长'.repeat(60);
    const result = repairHeadings(`第一章${body}`);
    expect(result.text).toBe(`第一章\n${body}`);
    expect(result.repairedHeadings).toBe(1);
  });

  test('叙述里的章节字样不误拆', () => {
    const cases = [
      '他说：第二章是重点。',
      '他总结道。第二章的内容很重要。',
      '他说。第一章 的内容很有意思。',
    ];
    for (const raw of cases) {
      const result = repairHeadings(raw);
      expect(result.text).toBe(raw);
      expect(result.repairedHeadings).toBe(0);
    }
  });
});

describe('joinSentenceLines', () => {
  test('一句话内汉字之间的换行被去掉', () => {
    const result = joinSentenceLines('他轻轻\n的拿开被子。');
    expect(result.text).toBe('他轻轻的拿开被子。');
    expect(result.joinedLines).toBe(1);
  });

  test('连续多处断句可合并为完整一句', () => {
    const result = joinSentenceLines('他轻轻\n的拿开\n被子。');
    expect(result.text).toBe('他轻轻的拿开被子。');
    expect(result.joinedLines).toBe(2);
  });

  test('上一行以标点结尾时不合并', () => {
    const raw = '他走了。\n她来了。';
    const result = joinSentenceLines(raw);
    expect(result.text).toBe(raw);
    expect(result.joinedLines).toBe(0);
  });

  test('空行两侧不合并', () => {
    const raw = '他走了\n\n她来了。';
    const result = joinSentenceLines(raw);
    expect(result.text).toBe(raw);
    expect(result.joinedLines).toBe(0);
  });

  test('标题行不参与合并（标题在前与标题在后都跳过）', () => {
    const headingFirst = '第一章 开始\n正文内容';
    const firstResult = joinSentenceLines(headingFirst);
    expect(firstResult.text).toBe(headingFirst);
    expect(firstResult.joinedLines).toBe(0);

    const headingLast = '正文内容\n第二章 继续';
    const lastResult = joinSentenceLines(headingLast);
    expect(lastResult.text).toBe(headingLast);
    expect(lastResult.joinedLines).toBe(0);
  });

  test('英数或引号边界不合并', () => {
    const cases = ['The end\n第二行', '他轻轻\nABC', '他轻轻\n“的拿开被子。”'];
    for (const raw of cases) {
      const result = joinSentenceLines(raw);
      expect(result.text).toBe(raw);
      expect(result.joinedLines).toBe(0);
    }
  });

  test('合并结果幂等：再执行一次不再有换行可去掉', () => {
    const first = joinSentenceLines('他轻轻\n的拿开被子。');
    const second = joinSentenceLines(first.text);
    expect(second.text).toBe(first.text);
    expect(second.joinedLines).toBe(0);
  });
});

describe('repairParagraphs', () => {
  test('正常短段保持原样', () => {
    const raw = '第一段。\n第二段。';
    const result = repairParagraphs(raw);
    expect(result.text).toBe(raw);
    expect(result.splitParagraphs).toBe(0);
  });

  test('超长行分句：对话独立成段、旁白按长度归并且不丢字', () => {
    const narration = '他沿着长街慢慢走着，心里想着白天发生的事情。'.repeat(6);
    const dialogue = '“你终于来了，我等你很久了。”';
    const narration2 = '他点了点头，随后转身看向远处的灯火。'.repeat(5);
    const line = narration + dialogue + narration2;

    const result = repairParagraphs(line);
    const lines = result.text.split('\n');

    expect(lines).toContain(dialogue);
    expect(lines.some(item => item.length > 200)).toBe(false);
    // 只增加换行，不丢任何字符
    expect(result.text.replace(/\n/g, '')).toBe(line);
    expect(result.splitParagraphs).toBe(lines.length - 1);
  });

  test('无标点超长串按最大长度硬切兜底', () => {
    const line = '字'.repeat(450);
    const result = repairParagraphs(line);
    const lines = result.text.split('\n');

    expect(lines.map(item => item.length)).toEqual([200, 200, 50]);
    expect(result.text.replace(/\n/g, '')).toBe(line);
    expect(result.splitParagraphs).toBe(2);
  });

  test('硬切不拆开代理对字符', () => {
    const line = '字'.repeat(199) + '😀' + '字'.repeat(50);
    const result = repairParagraphs(line);
    const lines = result.text.split('\n');

    for (const item of lines) {
      // 行尾不能是孤立高位代理
      expect(/[\uD800-\uDBFF]$/.test(item)).toBe(false);
    }
    expect(result.text.replace(/\n/g, '')).toBe(line);
  });
});

describe('generateChapters', () => {
  test('无标题长文本按约 3000 字插入章节标题', () => {
    const paragraph = '这是一段正文。'.repeat(10);
    const raw = Array(50)
      .fill(paragraph)
      .join('\n');

    const result = generateChapters(raw);
    expect(result.insertedChapters).toBe(2);
    expect(result.text.startsWith('第1章\n')).toBe(true);
    expect(result.text).toContain('\n第2章\n');

    const chapters = buildChapterIndex(result.text, '测试书');
    expect(chapters.map(chapter => chapter.title)).toEqual(['第1章', '第2章']);
  });

  test('不足阈值不插标题', () => {
    const raw = '这是一段短文本。';
    const result = generateChapters(raw);
    expect(result.text).toBe(raw);
    expect(result.insertedChapters).toBe(0);
  });

  test('已有章节标题时不触发自动分章', () => {
    const paragraph = '这是一段正文。'.repeat(10);
    const raw = `第一章 开始\n${Array(50).fill(paragraph).join('\n')}`;

    const result = generateChapters(raw);
    expect(result.text).toBe(raw);
    expect(result.insertedChapters).toBe(0);
  });
});

describe('polishText', () => {
  test('格式端正的书不做结构改动', async () => {
    const raw = '第一章 开始\n他走了。\n第二章 继续\n她来了。';
    const result = await polishText(raw, '测试书');

    expect(result.text).toBe(raw);
    expect(result.stats.chapterCount).toBe(2);
    expect(result.stats.insertedChapters).toBe(0);
    expect(result.stats.repairedHeadings).toBe(0);
    expect(result.stats.joinedLines).toBe(0);
    expect(result.stats.splitParagraphs).toBe(0);
    expect(result.stats.normalizedWidths).toBe(0);
    expect(result.stats.totalChars).toBe(raw.replace(/\n/g, '').length);
  });

  test('无标题无分段文本：清理、分段并自动分章', async () => {
    // 9 字 × 400 段 = 3600 字，超过 3000 字自动分章阈值
    const raw = `\uFEFF${'他走了,然后回头!'.repeat(400)}`;

    const result = await polishText(raw, '测试书');
    expect(result.stats.insertedChapters).toBeGreaterThan(0);
    expect(result.text.startsWith('第1章\n')).toBe(true);
    // 每条输出行都不超过单段上限
    for (const line of result.text.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(200);
    }
    // 章节数与阅读解析器一致
    expect(result.stats.chapterCount).toBe(
      buildChapterIndex(result.text, '测试书').length,
    );
    // 半角标点已按中文语境转换
    expect(result.text).not.toContain(',');
    expect(result.text).not.toContain('!');
  });

  test('二次精校幂等：文本不变且不再产生结构修复', async () => {
    const raw =
      '\uFEFF第一章 开始\r\n' +
      '他走了。'.repeat(50) +
      '\r\n\r\n\r\n' +
      '第二章 继续\r\n' +
      '这是正文。'.repeat(50);

    const first = await polishText(raw, '测试书');
    const second = await polishText(first.text, '测试书');

    expect(second.text).toBe(first.text);
    expect(second.stats.insertedChapters).toBe(0);
    expect(second.stats.repairedHeadings).toBe(0);
    expect(second.stats.splitParagraphs).toBe(0);
    expect(second.stats.normalizedWidths).toBe(0);
    expect(second.stats.chapterCount).toBe(first.stats.chapterCount);
  });

  test('句中换行在精校中被合并并计入统计，二次精校幂等', async () => {
    const raw = '第一章 开始\n他轻轻\n的拿开被子。';
    const first = await polishText(raw, '测试书');

    expect(first.text).toBe('第一章 开始\n他轻轻的拿开被子。');
    expect(first.stats.joinedLines).toBe(1);

    const second = await polishText(first.text, '测试书');
    expect(second.text).toBe(first.text);
    expect(second.stats.joinedLines).toBe(0);
  });

  test('可选项关闭时不合并句中换行', async () => {
    const raw = '第一章 开始\n他轻轻\n的拿开被子。';
    const result = await polishText(raw, '测试书', {
      mergeSentenceLines: false,
    });

    expect(result.text).toBe(raw);
    expect(result.stats.joinedLines).toBe(0);
  });

  test('自动分章结果二次精校仍幂等', async () => {
    // 14 字 × 5 × 50 段 = 3500 字，超过自动分章阈值
    const paragraph = '这是一段用于测试幂等的正文。'.repeat(5);
    const raw = Array(50)
      .fill(paragraph)
      .join('\n');

    const first = await polishText(raw, '测试书');
    const second = await polishText(first.text, '测试书');

    expect(first.stats.insertedChapters).toBeGreaterThan(0);
    expect(second.text).toBe(first.text);
    expect(second.stats.insertedChapters).toBe(0);
  });

  test('分片执行：超过一个分片时会让出主线程并上报进度', async () => {
    // 行数超过两倍分片阈值，确保分片让出确实发生
    const raw = Array(POLISH_SLICE_LINES * 2 + 10)
      .fill('他走了。')
      .join('\n');

    let yields = 0;
    const progresses: number[] = [];

    await polishText(raw, '测试书', undefined, {
      yieldToUI: async () => {
        yields += 1;
      },
      onProgress: value => progresses.push(value),
    });

    expect(yields).toBeGreaterThan(0);
    // 进度单调不减，且最终停在 1
    for (let index = 1; index < progresses.length; index += 1) {
      expect(progresses[index]).toBeGreaterThanOrEqual(progresses[index - 1]);
    }
    expect(progresses[progresses.length - 1]).toBe(1);
  });

  test('取消：分片边界抛出 PolishCancelledError', async () => {
    const raw = '第一章 开始\n他走了。';

    await expect(
      polishText(raw, '测试书', undefined, {
        isCancelled: () => true,
        yieldToUI: async () => {},
      }),
    ).rejects.toBeInstanceOf(PolishCancelledError);
  });

  test(
    '大文本线性耗时：2 万行在超时内完成，不因队列搬移退化',
    async () => {
      // 2 万行 × 22 字 ≈ 44 万字：线性实现只需几百毫秒，
      // 若标题修复的队列或句中合并的字符串拼接退化成 O(n²)，这里会明显超时
      const raw = Array(20000)
        .fill('他沿着长街慢慢走着，心里想着白天发生的事情。')
        .join('\n');

      const result = await polishText(raw, '测试书', undefined, {
        yieldToUI: async () => {},
      });

      expect(result.stats.totalChars).toBeGreaterThan(400000);
      expect(result.stats.chapterCount).toBeGreaterThan(0);
    },
    10000,
  );
});
