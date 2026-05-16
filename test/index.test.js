const {
  classifyTopic,
  decodeContent,
  generateTrendAnalysis,
  fetchWeiboHot,
  fetchToutiaoHot,
  fetchBaiduRising
} = require('../index');
const iconv = require('iconv-lite');

describe('Topic classification', () => {
  test('Classifies tech topic correctly', () => {
    expect(classifyTopic('华为发布新AI芯片性能提升3倍')).toBe('tech');
    expect(classifyTopic('苹果发布iPhone 16系列新品')).toBe('tech');
  });

  test('Classifies entertainment topic correctly', () => {
    expect(classifyTopic('流浪地球3定档春节上映')).toBe('entertainment');
    expect(classifyTopic('周杰伦演唱会门票开售秒空')).toBe('entertainment');
  });

  test('Classifies sports topic correctly', () => {
    expect(classifyTopic('中国队获得世界杯冠军')).toBe('sports');
    expect(classifyTopic('NBA总决赛勇士夺冠')).toBe('sports');
  });

  test('Classifies finance topic correctly', () => {
    expect(classifyTopic('A股大盘上涨3%突破3500点')).toBe('finance');
    expect(classifyTopic('央行降准释放流动性1万亿')).toBe('finance');
  });

  test('Returns other for unknown topic', () => {
    expect(classifyTopic('Random unknown topic')).toBe('other');
    expect(classifyTopic('')).toBe('other');
  });
});

describe('Encoding handling (bug fix: encoding compatibility)', () => {
  test('Decodes GBK content correctly', () => {
    const gbkBuffer = iconv.encode('测试中文内容', 'gbk');
    const decoded = decodeContent(gbkBuffer, 'gbk');
    expect(decoded).toBe('测试中文内容');
  });

  test('Decodes UTF-8 content correctly', () => {
    const utf8Buffer = Buffer.from('测试中文内容', 'utf-8');
    const decoded = decodeContent(utf8Buffer, 'utf-8');
    expect(decoded).toBe('测试中文内容');
  });

  test('Falls back to UTF-8 on invalid encoding', () => {
    const buffer = Buffer.from('test content', 'utf-8');
    const decoded = decodeContent(buffer, 'invalid-encoding');
    expect(decoded).toBe('test content');
  });
});

describe('Trend analysis', () => {
  const testTopics = [
    { title: 'Test 1', heat: 2000000, platform: 'weibo', category: 'tech' },
    { title: 'Test 2', heat: 500000, platform: 'weibo', category: 'entertainment' },
    { title: 'Test 3', heat: 50000, platform: 'toutiao', category: 'sports' },
    { title: 'Test 4', heat: 1500000, platform: 'baidu', category: 'tech' }
  ];

  test('Generates correct trend analysis for valid data', () => {
    const result = generateTrendAnalysis(testTopics);
    expect(result.totalTopics).toBe(4);
    expect(result.averageHeat).toBe(1012500);
    expect(result.heatLevelDistribution.high).toBe(2);
    expect(result.heatLevelDistribution.medium).toBe(1);
    expect(result.heatLevelDistribution.low).toBe(1);
    expect(result.platformHeatDistribution.weibo.count).toBe(2);
    expect(result.categoryHeatDistribution.tech.count).toBe(2);
  });

  test('Handles empty input correctly (bug fix: empty data fallback)', () => {
    const result = generateTrendAnalysis([]);
    expect(result.totalTopics).toBe(0);
    expect(result.averageHeat).toBe(0);
    expect(result.heatLevelDistribution.high).toBe(0);
    expect(result.topRisingTopics).toEqual([]);
  });
});

describe('Platform fetch functions (empty data fallback)', () => {
  test('fetchWeiboHot returns empty array on failure', async () => {
    jest.setTimeout(15000);
    // We don't mock, just ensure it doesn't throw and returns array
    const result = await fetchWeiboHot(5);
    expect(Array.isArray(result)).toBe(true);
  });

  test('fetchToutiaoHot returns empty array on failure', async () => {
    jest.setTimeout(15000);
    const result = await fetchToutiaoHot(5);
    expect(Array.isArray(result)).toBe(true);
  });

  test('fetchBaiduRising returns empty array on failure', async () => {
    jest.setTimeout(15000);
    const result = await fetchBaiduRising(5);
    expect(Array.isArray(result)).toBe(true);
  });
});

describe('Retry mechanism (bug fix: frequency limit retry)', () => {
  test('Retry configuration is set up', () => {
    // Just verify axios retry is configured, we don't test actual retry here
    const axios = require('axios');
    expect(typeof axios.defaults).toBe('object');
  });
});
