/**
 * 章节正文拆分的单元测试
 *
 * 只验证纯文本规则：换行分段、句末标点分句、引号边界与终止符连写。
 */

import {
  layoutChapter,
  splitParagraphs,
  splitSentences,
} from '../src/services/reader/chapterLayout';

describe('splitParagraphs', () => {
  test('只按换行符分段', () => {
    expect(splitParagraphs('第一段\n第二段')).toEqual(['第一段', '第二段']);
  });

  test('CRLF 同样识别为分段', () => {
    expect(splitParagraphs('第一段\r\n第二段')).toEqual(['第一段', '第二段']);
  });

  test('空行、空白行与全角缩进被清理', () => {
    expect(splitParagraphs('\u3000\u3000第一段  \n\n \t \n第二段\n')).toEqual([
      '第一段',
      '第二段',
    ]);
  });

  test('标点不作为分段标准', () => {
    // 整行没有换行符，即使有多个句末标点也只算一段
    expect(splitParagraphs('他说。走吧！真的吗？')).toEqual([
      '他说。走吧！真的吗？',
    ]);
  });

  test('空文本返回空数组', () => {
    expect(splitParagraphs('')).toEqual([]);
  });
});

describe('splitSentences', () => {
  test('句号后接引号时引号归属前句', () => {
    expect(splitSentences('“来了。”他说。')).toEqual(['“来了。”', '他说。']);
  });

  test('问号后接引号时断句', () => {
    expect(splitSentences('“真的吗？”他问。')).toEqual([
      '“真的吗？”',
      '他问。',
    ]);
  });

  test('单引号与句号组合时断句', () => {
    expect(splitSentences('‘走吧。’他说。')).toEqual(['‘走吧。’', '他说。']);
  });

  test('单独的收尾引号不断句', () => {
    expect(splitSentences('他说“好”然后走了。')).toEqual([
      '他说“好”然后走了。',
    ]);
  });

  test('连写终止符只断一次', () => {
    expect(splitSentences('真的吗？！')).toEqual(['真的吗？！']);
  });

  test('省略号连写后断句', () => {
    expect(splitSentences('等等……然后')).toEqual(['等等……', '然后']);
  });

  test('省略号后接引号时断句', () => {
    expect(splitSentences('“等等……”他说。')).toEqual(['“等等……”', '他说。']);
  });

  test('分号也作为断句符', () => {
    expect(splitSentences('甲；乙。')).toEqual(['甲；', '乙。']);
  });

  test('逗号不断句', () => {
    expect(splitSentences('甲，乙。')).toEqual(['甲，乙。']);
  });

  test('直角引号作为收尾符号跟随前句', () => {
    expect(splitSentences('「走。」')).toEqual(['「走。」']);
  });

  test('英文引号作为收尾符号跟随前句', () => {
    expect(splitSentences('"Run!" he said.')).toEqual(['"Run!"', ' he said.']);
  });

  test('双引号内的感叹号与问号不切句', () => {
    expect(splitSentences('“放肆！还不跪下！当面顶撞皇上可是死罪！”')).toEqual([
      '“放肆！还不跪下！当面顶撞皇上可是死罪！”',
    ]);
  });

  test('双引号内连续感叹号保持一句', () => {
    expect(splitSentences('“哗！哗！哗！”')).toEqual(['“哗！哗！哗！”']);
  });

  test('单引号内的标点不切句', () => {
    expect(splitSentences('‘真的吗？我不信！’')).toEqual([
      '‘真的吗？我不信！’',
    ]);
  });

  test('直角引号内的标点不切句', () => {
    expect(splitSentences('「放肆！还不跪下！」')).toEqual([
      '「放肆！还不跪下！」',
    ]);
    expect(splitSentences('『哗！哗！哗！』')).toEqual(['『哗！哗！哗！』']);
  });

  test('引号内的分号与省略号不切句', () => {
    expect(splitSentences('“甲；乙……丙！”')).toEqual(['“甲；乙……丙！”']);
  });

  test('引号前有叙述时整段话语不切句', () => {
    expect(splitSentences('他说：“你好。我来了。”')).toEqual([
      '他说：“你好。我来了。”',
    ]);
  });

  test('嵌套引号内的标点不切句', () => {
    expect(splitSentences('“她喊‘你好！’然后跑了。”')).toEqual([
      '“她喊‘你好！’然后跑了。”',
    ]);
    expect(splitSentences('“他喊「走！」然后离开。”')).toEqual([
      '“他喊「走！」然后离开。”',
    ]);
  });

  test('引号内容不以终止符收尾时闭合引号处不断句', () => {
    expect(splitSentences('“你好”他说。')).toEqual(['“你好”他说。']);
  });

  test('未闭合引号按引号内处理到段尾', () => {
    expect(splitSentences('“你好。我来了。')).toEqual(['“你好。我来了。']);
  });

  test('段末无标点的剩余文本不丢失', () => {
    expect(splitSentences('他说。然后')).toEqual(['他说。', '然后']);
  });

  test('没有终止符的整段就是一句', () => {
    expect(splitSentences('没有标点的一句话')).toEqual(['没有标点的一句话']);
  });

  test('空段落返回空数组', () => {
    expect(splitSentences('')).toEqual([]);
  });
});

describe('layoutChapter', () => {
  test('段落与句子按原文顺序拆分', () => {
    expect(layoutChapter('“来了。”他说。\n她点头；然后离开。')).toEqual([
      { sentences: ['“来了。”', '他说。'] },
      { sentences: ['她点头；', '然后离开。'] },
    ]);
  });

  test('多句同一段不会被拆成多段', () => {
    const paragraphs = layoutChapter('他说。走吧。');
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0].sentences).toEqual(['他说。', '走吧。']);
  });
});
